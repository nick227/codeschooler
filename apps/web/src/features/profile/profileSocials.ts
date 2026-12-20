import type { components } from '@code-trainer/sdk'

export const PROFILE_SOCIALS = {
  github: { label: 'GitHub', base: 'https://github.com/' },
  youtube: { label: 'YouTube', base: 'https://www.youtube.com/@' },
  patreon: { label: 'Patreon', base: 'https://www.patreon.com/' },
  buymeacoffee: { label: 'Buy Me a Coffee', base: 'https://buymeacoffee.com/' },
} as const
export type SocialKey = keyof typeof PROFILE_SOCIALS

/** Read existing canonical links without asking owners to paste URLs again. */
export function socialHandle(key: SocialKey, links: components['schemas']['ProfileLinks']): string {
  const raw = links[key] || ((key === 'patreon' || key === 'buymeacoffee') ? links.support : undefined)
  if (!raw) return ''
  try {
    const url = new URL(raw)
    const base = new URL(PROFILE_SOCIALS[key].base)
    if (url.hostname.replace(/^www\./, '') !== base.hostname.replace(/^www\./, '')) return ''
    const path = decodeURIComponent(url.pathname.replace(/\/$/, '').slice(1))
    if (key === 'youtube' && !path.startsWith('@')) return ''
    const handle = path.replace(/^@/, '')
    return /^[\p{L}\p{N}_-][\p{L}\p{N}_.-]*$/u.test(handle) ? handle : ''
  } catch { return '' }
}
