import { useEffect, useState } from 'react'
import { useUsernameAvailability } from '@code-trainer/sdk'
import { AVATAR_PRESETS, avatarFor, type AvatarKey } from './avatars'
import { avatarColorsFor } from './AvatarPill'
import { USERNAME_RE, USERNAME_RULES } from './username'


export function Avatar({ avatarKey, name, large }: { avatarKey: string | null; name: string; large?: boolean }) {
  const preset = avatarFor(avatarKey)
  const colors = preset ?? avatarColorsFor(name)
  const style = { background: `linear-gradient(135deg, ${colors.from}, ${colors.to})` }
  return (
    <div className={large ? 'profile-avatar-large' : 'profile-avatar-small'} style={style} aria-hidden="true">
      {preset ? preset.glyph : name.charAt(0).toUpperCase()}
    </div>
  )
}

export function AvatarPicker({ value, onPick, onClose, pending }: { value: string | null; onPick: (key: AvatarKey | null) => void; onClose: () => void; pending: boolean }) {
  return (
    <div className="avatar-picker" role="dialog" aria-label="Choose an avatar">
      <div className="avatar-picker-grid">
        {AVATAR_PRESETS.map((preset) => (
          <button
            key={preset.key}
            type="button"
            className={`avatar-option${preset.key === value ? ' is-selected' : ''}`}
            style={{ background: `linear-gradient(135deg, ${preset.from}, ${preset.to})` }}
            aria-label={preset.key}
            aria-pressed={preset.key === value}
            disabled={pending}
            onClick={() => onPick(preset.key)}
          >
            {preset.glyph}
          </button>
        ))}
      </div>
      <div className="avatar-picker-actions">
        <button type="button" className="link-button" disabled={pending} onClick={() => onPick(null)}>Use my initial</button>
        <button type="button" className="link-button" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}

/** Click-to-edit text. With `kind="username"` it normalizes input and checks availability as you type. */
export function InlineText({
  value, label, prefix, kind = 'text', maxLength, onSave, children,
}: {
  value: string
  label: string
  prefix?: string
  kind?: 'text' | 'username'
  maxLength: number
  onSave: (next: string) => Promise<unknown>
  children: React.ReactNode
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [debounced, setDebounced] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const normalized = kind === 'username' ? draft.trim().toLowerCase() : draft.trim()
  const valid = kind === 'username' ? USERNAME_RE.test(normalized) : normalized.length >= 1
  const changed = normalized !== value

  useEffect(() => {
    if (!editing || kind !== 'username' || !valid || !changed) return setDebounced('')
    const timer = setTimeout(() => setDebounced(normalized), 350)
    return () => clearTimeout(timer)
  }, [editing, kind, valid, changed, normalized])

  const availability = useUsernameAvailability(debounced || undefined)
  const taken = kind === 'username' && debounced === normalized && availability.data?.available === false

  function open() { setDraft(value); setError(null); setEditing(true) }

  async function save() {
    if (!valid || taken) return
    if (!changed) return setEditing(false)
    setSaving(true)
    try { await onSave(normalized); setEditing(false) } catch (e) { setError(e instanceof Error ? e.message : 'Could not save') } finally { setSaving(false) }
  }

  if (!editing) {
    return (
      <span className="inline-edit">
        {children}
        <button type="button" className="inline-edit-trigger" aria-label={`Edit ${label}`} title={`Edit ${label}`} onClick={open}>✎</button>
      </span>
    )
  }

  let hint = ''
  if (kind === 'username') {
    if (!valid) hint = USERNAME_RULES
    else if (taken) hint = 'That username is taken'
    else if (changed && debounced === normalized && availability.data?.available) hint = 'Available'
  }

  return (
    <span className="inline-edit is-editing">
      <span className="inline-edit-field">
        {prefix ? <span className="inline-edit-prefix">{prefix}</span> : null}
        <input
          autoFocus
          aria-label={label}
          value={draft}
          maxLength={maxLength}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void save(); if (e.key === 'Escape') setEditing(false) }}
        />
      </span>
      <button type="button" className="primary-button" disabled={saving || !valid || taken} onClick={() => void save()}>Save</button>
      <button type="button" className="link-button" onClick={() => setEditing(false)}>Cancel</button>
      {(error ?? hint) ? <span className={`inline-edit-hint${error || taken || !valid ? ' is-error' : ''}`} role="status">{error ?? hint}</span> : null}
    </span>
  )
}
