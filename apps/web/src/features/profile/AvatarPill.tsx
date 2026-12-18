import { avatarFor } from './avatars'

/** Small round avatar for header and navigation: the chosen preset, else the name's initial. */
export function AvatarPill({ avatarKey, name, size }: { avatarKey?: string | null; name: string; size?: number }) {
  const preset = avatarFor(avatarKey)
  const style = {
    ...(preset ? { background: `linear-gradient(135deg, ${preset.from}, ${preset.to})`, fontSize: Math.round((size ?? 26) * 0.55) } : {}),
    ...(size ? { width: size, height: size } : {}),
  }
  return (
    <span className="profile-avatar-pill" style={style} aria-hidden="true">
      {preset ? preset.glyph : name.charAt(0).toUpperCase()}
    </span>
  )
}
