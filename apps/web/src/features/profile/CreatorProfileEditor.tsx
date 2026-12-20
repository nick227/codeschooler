import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUpdateProfile, type components } from '@code-trainer/sdk'
import { AVATAR_PRESETS } from './avatars'
import { PROFILE_SOCIALS, socialHandle, type SocialKey } from './profileSocials'

type Profile = components['schemas']['PublicProfile']

/** Header-local editing; no dialog, scroll lock or second identity field. */
export function CreatorProfileEditor({ profile, onClose }: { profile: Profile; onClose: () => void }) {
  const update = useUpdateProfile()
  const navigate = useNavigate()
  const [name, setName] = useState(profile.username)
  const [error, setError] = useState<string | null>(null)
  const submitting = useRef(false)

  async function save(form: HTMLFormElement) {
    if (submitting.current) return
    submitting.current = true
    const values = new FormData(form)
    setError(null)
    try {
      const saved = await update.mutateAsync({
        username: name.trim(),
        bio: String(values.get('bio')).trim() || null,
        avatarKey: (values.get('avatarKey') || null) as components['schemas']['ProfileUpdateInput']['avatarKey'],
        socialHandles: Object.fromEntries(Object.keys(PROFILE_SOCIALS).map((key) => [key, String(values.get(key)).trim()])),
      })
      navigate(`/${saved.username}`, { replace: true })
      onClose()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save profile. Please try again.') }
    finally { submitting.current = false }
  }

  return <form className="profile-inline-editor" aria-label="Edit profile" onSubmit={(event) => { event.preventDefault(); void save(event.currentTarget) }}>
    <fieldset disabled={update.isPending}>
      <div className="profile-inline-fields">
        <label>Name<input aria-label="Name" aria-describedby="profile-name-url" name="username" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={20} pattern="[A-Za-z0-9_-]+" autoComplete="username" autoFocus /><small id="profile-name-url">Profile URL: /{name.trim().toLowerCase()}</small></label>
        <label>Avatar<select name="avatarKey" defaultValue={profile.avatarKey ?? ''}><option value="">My initial</option>{AVATAR_PRESETS.map((avatar) => <option key={avatar.key} value={avatar.key}>{avatar.glyph} {avatar.key}</option>)}</select></label>
      </div>
      <label>About<textarea name="bio" defaultValue={profile.bio ?? ''} maxLength={1000} rows={3} /></label>
      <div className="profile-inline-fields">{Object.entries(PROFILE_SOCIALS).map(([key, { label }]) => <label key={key}>{label}<input name={key} defaultValue={socialHandle(key as SocialKey, profile.links)} placeholder="Username" maxLength={64} autoCapitalize="none" spellCheck={false} /></label>)}</div>
    </fieldset>
    {error ? <p role="alert">{error}</p> : null}
    <div className="profile-inline-actions"><button type="button" className="secondary-button" disabled={update.isPending} onClick={onClose}>Cancel</button><button type="submit" className="primary-button" disabled={update.isPending}>{update.isPending ? 'Saving…' : 'Save'}</button></div>
  </form>
}
