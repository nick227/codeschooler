import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUpdateProfile, type components } from '@code-trainer/sdk'
import { Avatar } from './ProfileEditors'
import { AVATAR_PRESETS } from './avatars'
import { PROFILE_SOCIALS, socialHandle, type SocialKey } from './profileSocials'

type Profile = components['schemas']['PublicProfile']

/** Keep DOM editing out of React's render cycle so typing never resets the caret. */
function EditableText({ value, label, multiline = false, maxLength, onSave }: {
  value: string; label: string; multiline?: boolean; maxLength: number; onSave: (value: string) => Promise<string>
}) {
  const element = useRef<HTMLSpanElement>(null)
  const accepted = useRef(value)
  const dirty = useRef(false)
  const busy = useRef(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const errorId = useId()
  useEffect(() => {
    accepted.current = value
    if (element.current && !dirty.current && document.activeElement !== element.current) element.current.textContent = value
  }, [value])

  async function save() {
    const node = element.current
    if (!node || busy.current) return
    const next = node.innerText.replace(/\r\n/g, '\n').trim()
    if (next === accepted.current) { dirty.current = false; return }
    if (next.length > maxLength || (!multiline && !/^[A-Za-z0-9_-]{2,20}$/.test(next))) {
      setError(multiline ? `Use at most ${maxLength} characters.` : 'Use 2–20 letters, numbers, underscores or hyphens.')
      return
    }
    busy.current = true
    setSaving(true)
    setError(null)
    try {
      const saved = await onSave(next)
      accepted.current = saved
      dirty.current = false
      node.textContent = saved
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save. Try again.') }
    finally { busy.current = false; setSaving(false) }
  }

  return <>
    <span ref={element} className={`profile-editable${multiline ? ' profile-editable--bio' : ''}`} role="textbox" aria-label={label}
      aria-multiline={multiline} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} aria-busy={saving}
      contentEditable={saving ? false : 'plaintext-only'} suppressContentEditableWarning tabIndex={0}
      data-placeholder={multiline ? 'Add About' : undefined} spellCheck={multiline}
      onInput={() => { dirty.current = true; setError(null) }} onBlur={() => void save()}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return
        if (event.key === 'Escape') {
          event.preventDefault(); event.currentTarget.textContent = accepted.current; dirty.current = false; setError(null); event.currentTarget.blur()
        } else if (event.key === 'Enter' && (!multiline || event.ctrlKey || event.metaKey)) {
          event.preventDefault(); event.currentTarget.blur()
        }
      }}
      onPaste={(event) => {
        event.preventDefault()
        const text = event.clipboardData.getData('text/plain').replace(multiline ? /\r\n/g : /[\r\n]+/g, multiline ? '\n' : '')
        const selection = window.getSelection()
        if (!selection?.rangeCount) return
        const range = selection.getRangeAt(0)
        if (!event.currentTarget.contains(range.commonAncestorContainer)) return
        range.deleteContents()
        const node = document.createTextNode(text)
        range.insertNode(node); range.setStartAfter(node); range.collapse(true)
        selection.removeAllRanges(); selection.addRange(range)
        dirty.current = true; setError(null)
      }} />
    {saving ? <span className="profile-save-status" role="status">Saving…</span> : null}
    {error ? <span id={errorId} className="profile-field-error" role="alert">{error} <button type="button" onClick={() => void save()}>Retry</button></span> : null}
  </>
}

export function ProfileName({ profile }: { profile: Profile }) {
  const update = useUpdateProfile()
  const navigate = useNavigate()
  return <h1>{profile.isOwner ? <EditableText value={profile.username} label="Name" maxLength={20} onSave={async username => {
    const saved = await update.mutateAsync({ username })
    if (saved.username !== profile.username) navigate(`/${saved.username}`, { replace: true })
    return saved.username
  }} /> : profile.username}</h1>
}

export function ProfileBio({ profile }: { profile: Profile }) {
  const update = useUpdateProfile()
  if (!profile.isOwner && !profile.bio) return null
  return <div className="profile-header-bio">{profile.isOwner
    ? <EditableText value={profile.bio ?? ''} label="About" multiline maxLength={1000} onSave={async bio => { await update.mutateAsync({ bio: bio || null }); return bio }} />
    : profile.bio}</div>
}

export function ProfileAvatar({ profile }: { profile: Profile }) {
  const update = useUpdateProfile()
  return <div className="creator-avatar">
    <Avatar avatarKey={profile.avatarKey} name={profile.username} large />
    {profile.isOwner ? <select className="profile-avatar-select" aria-label="Avatar" value={profile.avatarKey ?? ''} disabled={update.isPending}
      onChange={event => void update.mutateAsync({ avatarKey: (event.target.value || null) as components['schemas']['ProfileUpdateInput']['avatarKey'] }).catch(() => {})}>
      <option value="">My initial</option>{AVATAR_PRESETS.map(avatar => <option key={avatar.key} value={avatar.key}>{avatar.glyph} {avatar.key}</option>)}
    </select> : null}
    {update.isError ? <span role="alert" className="profile-field-error">Could not save avatar.</span> : null}
  </div>
}

export function ProfileLinks({ profile }: { profile: Profile }) {
  const update = useUpdateProfile()
  const [editing, setEditing] = useState<SocialKey | null>(null)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [savedHandles, setSavedHandles] = useState<Partial<Record<SocialKey, string>>>({})
  const handles = Object.fromEntries(Object.keys(PROFILE_SOCIALS).map(key => [key, socialHandle(key as SocialKey, profile.links)])) as Record<SocialKey, string>
  Object.assign(handles, savedHandles)
  const chips = useRef<Partial<Record<SocialKey, HTMLButtonElement | null>>>({})
  function close() { const key = editing; setEditing(null); setError(null); requestAnimationFrame(() => { if (key) chips.current[key]?.focus() }) }
  async function save(remove = false) {
    if (!editing || update.isPending) return
    const value = remove ? '' : draft.trim().replace(/^@/, '')
    try {
      await update.mutateAsync({ socialHandles: { ...handles, [editing]: value } })
      setSavedHandles(current => ({ ...current, [editing]: value }))
      close()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save link.') }
  }
  return <>
    <ul className="creator-links">{(Object.entries(PROFILE_SOCIALS) as [SocialKey, typeof PROFILE_SOCIALS[SocialKey]][]).map(([key, { label, base }]) => {
      const handle = handles[key]
      return profile.isOwner ? <li key={key}><button ref={node => { chips.current[key] = node }} type="button" disabled={update.isPending}
        aria-expanded={editing === key} onClick={() => { setEditing(key); setDraft(handle); setError(null) }}>{handle ? label : `Add ${label}`}</button></li>
        : handle ? <li key={key}><a href={base + encodeURIComponent(handle)} target="_blank" rel="noopener noreferrer">{label} ↗</a></li> : null
    })}</ul>
    {editing ? <form className="profile-link-editor" aria-label={`${PROFILE_SOCIALS[editing].label} account`} onSubmit={event => { event.preventDefault(); void save() }}>
      <input key={editing} autoFocus aria-label={`${PROFILE_SOCIALS[editing].label} username`} value={draft} onChange={event => setDraft(event.target.value)}
        placeholder="Username" maxLength={64} autoCapitalize="none" spellCheck={false} disabled={update.isPending}
        onKeyDown={event => { if (event.key === 'Escape' && !update.isPending) { event.preventDefault(); close() } }} />
      <button type="submit" disabled={update.isPending}>Save</button>
      {handles[editing] ? <><a href={PROFILE_SOCIALS[editing].base + encodeURIComponent(handles[editing])} target="_blank" rel="noopener noreferrer">Open ↗</a><button type="button" disabled={update.isPending} onClick={() => void save(true)}>Remove</button></> : null}
      <button type="button" disabled={update.isPending} onClick={close}>Cancel</button>
      {error ? <p role="alert">{error}</p> : null}
    </form> : null}
  </>
}
