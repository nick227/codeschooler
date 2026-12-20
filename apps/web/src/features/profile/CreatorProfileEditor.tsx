import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUpdateProfile, type components } from '@code-trainer/sdk'
import { AVATAR_PRESETS } from './avatars'

type Profile = components['schemas']['PublicProfile']
export const PROFILE_LINK_LABELS = { github: 'GitHub', youtube: 'YouTube', website: 'Website', x: 'X', support: 'Support / Patreon' } as const

export function CreatorProfileEditor({ profile, onClose }: { profile: Profile; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const update = useUpdateProfile()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    const node = dialog.current!
    const previous = document.activeElement as HTMLElement | null
    node.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { node.close(); document.body.style.overflow = overflow; previous?.focus() }
  }, [])

  async function save(form: HTMLFormElement) {
    const values = new FormData(form)
    setError(null)
    try {
      const saved = await update.mutateAsync({
        username: String(values.get('username')).trim(),
        displayName: String(values.get('displayName')).trim(),
        headline: String(values.get('headline')).trim() || null,
        bio: String(values.get('bio')).trim() || null,
        avatarKey: (values.get('avatarKey') || null) as components['schemas']['ProfileUpdateInput']['avatarKey'],
        skills: String(values.get('skills')).split(',').map((skill) => skill.trim()).filter(Boolean),
        links: Object.fromEntries(Object.keys(PROFILE_LINK_LABELS).map((key) => [key, String(values.get(key)).trim()])),
        isPublic: values.get('isPublic') === 'on',
        autoShareSolutions: values.get('autoShareSolutions') === 'on',
      })
      navigate(`/${saved.username}`, { replace: true })
      onClose()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Your profile could not be saved. Please try again.') }
  }

  return (
    <dialog ref={dialog} className="creator-editor" onCancel={(event) => { event.preventDefault(); if (!update.isPending) onClose() }} aria-labelledby="creator-editor-title">
      <form onSubmit={(event) => { event.preventDefault(); if (!update.isPending) void save(event.currentTarget) }}>
        <header><h2 id="creator-editor-title">Edit profile</h2><button type="button" onClick={onClose} disabled={update.isPending} aria-label="Close profile editor">×</button></header>
        <fieldset disabled={update.isPending}>
          <label>Display name<input name="displayName" defaultValue={profile.displayName} required maxLength={80} autoComplete="name" /></label>
          <label>Username<input name="username" defaultValue={profile.username} required minLength={2} maxLength={20} pattern="[A-Za-z0-9_-]+" autoComplete="username" /><small>Your profile address: /{profile.username}</small></label>
          <label>Headline<input name="headline" defaultValue={profile.headline ?? ''} maxLength={120} placeholder="What you build, explore, or teach" /></label>
          <label>About<textarea name="bio" defaultValue={profile.bio ?? ''} maxLength={1000} rows={4} /></label>
          <label>Skills<input name="skills" defaultValue={profile.skills.join(', ')} placeholder="TypeScript, React, System Design" /><small>Up to six skills, separated by commas. These describe your interests and expertise.</small></label>
          <label>Avatar<select name="avatarKey" defaultValue={profile.avatarKey ?? ''}><option value="">My initial</option>{AVATAR_PRESETS.map((avatar) => <option key={avatar.key} value={avatar.key}>{avatar.glyph} {avatar.key}</option>)}</select></label>
          <h3>Links</h3>
          {Object.entries(PROFILE_LINK_LABELS).map(([key, label]) => <label key={key}>{label}<input type="url" name={key} defaultValue={profile.links[key as keyof typeof PROFILE_LINK_LABELS] ?? ''} placeholder="https://" maxLength={2048} /></label>)}
          <h3>Sharing preferences</h3>
          <label className="creator-editor__check"><input name="isPublic" type="checkbox" defaultChecked={profile.isPublic} />Public profile</label>
          <label className="creator-editor__check"><input name="autoShareSolutions" type="checkbox" defaultChecked={profile.autoShareSolutions ?? true} />Automatically share verified Challenge and Project solutions when my profile is public</label>
        </fieldset>
        {error ? <p role="alert">{error}</p> : null}
        <footer><button type="button" className="secondary-button" disabled={update.isPending} onClick={onClose}>Cancel</button><button type="submit" className="primary-button" disabled={update.isPending}>{update.isPending ? 'Saving…' : 'Save changes'}</button></footer>
      </form>
    </dialog>
  )
}
