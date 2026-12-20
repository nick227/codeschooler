const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/

/** Client mirror of the server's parser: the 11-character id from a youtube.com or youtu.be URL. */
export function parseYouTubeVideoId(input: string): string | null {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, '')
  let id: string | null = null
  if (host === 'youtu.be') id = url.pathname.split('/')[1] ?? null
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v')
    else id = /^\/(?:embed|shorts|live|v)\/([^/]+)/.exec(url.pathname)?.[1] ?? null
  }
  return id && YOUTUBE_ID.test(id) ? id : null
}

export type CurriculumLinkInput = { kind: 'challenge' | 'project' | 'knowledge'; id: string }

/** Reads a pasted Learn, Projects or Knowledge URL (or path) into a curriculum reference. */
export function parseCurriculumLink(input: string): CurriculumLinkInput | null {
  const value = input.trim()
  if (!value) return null
  let path: string
  try {
    path = new URL(value, 'https://local.invalid').pathname
  } catch {
    return null
  }
  const parts = path.split('/').filter(Boolean)
  if (parts[0] === 'learn' && parts.length >= 4 && parts[3] !== 'complete') return { kind: 'challenge', id: parts[3]! }
  if (parts[0] === 'projects' && parts[1] === 'v2' && parts[2]) return { kind: 'project', id: parts[2] }
  if (parts[0] === 'knowledge' && parts[1] === 'lessons' && parts[2]) return { kind: 'knowledge', id: parts[2] }
  return null
}

/** 2m, 3h, 4d, then a short date. */
export function relativeTime(iso: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (seconds < 60) return 'now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}d`
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function compactCount(value: number): string {
  return value >= 1000
    ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
    : String(value)
}
