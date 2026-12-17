import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCurrentUser } from '@code-trainer/sdk'
import { AuthDialog } from '../auth/AuthDialog'
import { playLearningSound } from '../audio/learningSounds'

export function ModuleCompleteScreen({
  pillarLabel,
  title,
  message = 'Nice work — this module is complete.',
  continueTo,
  continueLabel = 'Continue to next',
  retryTo,
  retryLabel = 'Try it again',
  returnTo,
  returnLabel = 'Return to catalog',
  onRetry,
}: {
  pillarLabel: string
  title: string
  message?: string
  continueTo?: string
  continueLabel?: string
  retryTo?: string
  retryLabel?: string
  returnTo: string
  returnLabel?: string
  onRetry?: () => void
}) {
  const currentUser = useCurrentUser()
  const [authOpen, setAuthOpen] = useState(false)
  const isGuest = !currentUser.data

  return (
    <section className="module-complete" aria-live="polite">
      <span className="completion-seal" aria-hidden="true">✓</span>
      <p className="eyebrow">{pillarLabel}</p>
      <h1>{title}</h1>
      <p className="module-complete-copy">{message}</p>

      <div className="completion-actions">
        {continueTo ? (
          <Link className="primary-button" to={continueTo} onClick={() => { if (continueTo.startsWith('/learn/')) playLearningSound('next') }}>{continueLabel}</Link>
        ) : null}
        {onRetry ? (
          <button type="button" className="secondary-button" onClick={onRetry}>{retryLabel}</button>
        ) : retryTo ? (
          <Link className="secondary-button" to={retryTo}>{retryLabel}</Link>
        ) : null}
      </div>
      <Link className="text-button" to={returnTo}>{returnLabel}</Link>

      {isGuest ? (
        <div className="module-complete-save">
          <p>Create an account to keep this progress across devices.</p>
          <button type="button" className="quiet-button" onClick={() => setAuthOpen(true)}>Save progress</button>
        </div>
      ) : null}

      <AuthDialog open={authOpen} onClose={() => setAuthOpen(false)} />
    </section>
  )
}
