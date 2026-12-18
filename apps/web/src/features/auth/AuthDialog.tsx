import { FormEvent, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ApiError, useLogin, useRegister, useUsernameAvailability } from '@code-trainer/sdk'
import { USERNAME_MAX, USERNAME_RE, USERNAME_RULES } from '../profile/username'
import { localDraftRepository } from '../workspace/persistence/LocalDraftRepository'
import { syncLocalReading } from '../knowledge/readingProgress'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

async function mergeAnonymousProgress(): Promise<void> {
  // Knowledge reading positions travel separately: they are not evidence.
  await syncLocalReading()
  const payload = localDraftRepository.exportForMerge()
  if (!payload.drafts.length && !payload.evidence.length && !payload.telemetry.length) return
  const response = await fetch(`${API_URL}/progress/merge`, {
    method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
  })
  if (!response.ok) throw new Error('Your account is ready, but local progress could not be merged yet.')
  localDraftRepository.clearMergedAnonymousData()
}

export function AuthDialog({ open, onClose, initialMode = 'register' }: { open: boolean; onClose: () => void; initialMode?: 'login' | 'register' }) {
  const login = useLogin()
  const register = useRegister()
  const [mode, setMode] = useState<'login' | 'register'>(initialMode)
  const [mergeError, setMergeError] = useState('')
  const [username, setUsername] = useState('')
  const [debounced, setDebounced] = useState('')

  const candidate = username.trim().toLowerCase()
  const usernameValid = USERNAME_RE.test(candidate)
  useEffect(() => {
    if (mode !== 'register' || !usernameValid) return setDebounced('')
    const timer = setTimeout(() => setDebounced(candidate), 350)
    return () => clearTimeout(timer)
  }, [mode, usernameValid, candidate])
  const availability = useUsernameAvailability(debounced || undefined)
  const usernameTaken = debounced === candidate && availability.data?.available === false
  const usernameHint = usernameValid && usernameTaken ? 'That username is taken' : usernameValid && debounced === candidate && availability.data?.available ? 'Available' : USERNAME_RULES
  const usernameBad = Boolean(candidate) && (!usernameValid || usernameTaken)
  const emailTaken = register.error instanceof ApiError && register.error.status === 409

  if (!open) return null

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (mode === 'register' && (!usernameValid || usernameTaken)) return
    const values = new FormData(event.currentTarget)
    const email = String(values.get('email') ?? '')
    const password = String(values.get('password') ?? '')
    try {
      if (mode === 'register') {
        await register.mutateAsync({
          email,
          password,
          username: candidate,
        })
      }
      else await login.mutateAsync({ email, password })
      try { await mergeAnonymousProgress() } catch (error) { setMergeError(error instanceof Error ? error.message : 'Local progress will retry later.') }
      onClose()
    } catch { /* mutation error is rendered below */ }
  }

  return createPortal(
    <div className="auth-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="auth-close" aria-label="Close" onClick={onClose}>×</button>
        <h2 id="auth-title">{mode === 'register' ? 'Save your progress' : 'Welcome back'}</h2>
        <form onSubmit={(event) => void submit(event)}>
          {mode === 'register' && (
            <label>Username
              <input name="username" autoComplete="username" required maxLength={USERNAME_MAX} value={username} onChange={(e) => setUsername(e.target.value)} aria-describedby="username-hint" aria-invalid={usernameBad} />
              <small id="username-hint" role="status" className={usernameBad ? 'auth-error' : undefined}>{usernameHint}</small>
            </label>
          )}
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={8} required /></label>
          <button className="primary-button" disabled={login.isPending || register.isPending}>{mode === 'register' ? 'Create account' : 'Sign in'}</button>
        </form>
        {(login.isError || register.isError) && <p role="alert" className="auth-error">{emailTaken ? 'That email or username is already registered.' : <>We couldn’t sign you in. Check your details and try again.</>}</p>}
        {mergeError && <p role="status" className="auth-error">{mergeError}</p>}
        <button className="text-button" onClick={() => setMode(mode === 'register' ? 'login' : 'register')}>{mode === 'register' ? 'I already have an account' : 'Create a new account'}</button>
      </section>
    </div>,
    document.body,
  )
}
