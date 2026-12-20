import { AVATAR_PRESETS, avatarFor } from './avatars'

/** Stable per-name colours so people without a preset are still told apart at a glance. */
export function avatarColorsFor(name: string): { from: string; to: string } {
  let hash = 0
  for (const char of name.toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) | 0
  const preset = AVATAR_PRESETS[Math.abs(hash) % AVATAR_PRESETS.length]!
  return { from: preset.from, to: preset.to }
}

/** Small round avatar: the chosen preset, else the name's initial on colours derived from the name. */
export function AvatarPill({ avatarKey, name, size }: { avatarKey?: string | null; name: string; size?: number }) {
  const preset = avatarFor(avatarKey)
  const colors = preset ?? avatarColorsFor(name)
  const style = {
    background: `linear-gradient(135deg, ${colors.from}, ${colors.to})`,
    ...(preset ? { fontSize: Math.round((size ?? 26) * 0.55) } : size ? { fontSize: Math.max(10, Math.round(size * 0.42)) } : {}),
    ...(size ? { width: size, height: size } : {}),
  }
  return (
    <span className="profile-avatar-pill" style={style} aria-hidden="true">
      {preset ? preset.glyph : name.replace(/^@/, '').charAt(0).toUpperCase()}
    </span>
  )
}
