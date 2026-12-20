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

const IMAGE_PATH = /\.(?:png|jpe?g|gif|webp|avif)$/i
const URL_PATTERN = /https?:\/\/[^\s<>"']+/g
export const MAX_POST_MEDIA = 4

export type DetectedMedia =
  | { type: 'youtube'; url: string; videoId: string }
  | { type: 'image'; url: string }

/** Client mirror of the server's image rule: https, no credentials, image extension. */
export function normalizeImageUrl(input: string): string | null {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || url.username || url.password || !IMAGE_PATH.test(url.pathname)) return null
  return url.toString()
}

/** Every URL in the text, without trailing sentence punctuation. */
export function findUrls(text: string): string[] {
  return (text.match(URL_PATTERN) ?? []).map((url) => url.replace(/[.,!?;:)\]]+$/, ''))
}

/** YouTube and image links in the order they were typed, de-duplicated, at most MAX_POST_MEDIA. */
export function detectMedia(text: string): DetectedMedia[] {
  const found: DetectedMedia[] = []
  const seen = new Set<string>()
  for (const url of findUrls(text)) {
    const videoId = parseYouTubeVideoId(url)
    const item: DetectedMedia | null = videoId
      ? { type: 'youtube', url, videoId }
      : normalizeImageUrl(url) ? { type: 'image', url } : null
    const key = item?.type === 'youtube' ? `yt:${item.videoId}` : item?.url
    if (!item || !key || seen.has(key)) continue
    seen.add(key)
    found.push(item)
    if (found.length === MAX_POST_MEDIA) break
  }
  return found
}

/** The post text as it ships: media links become the preview, so they leave the text. */
export function stripMediaUrls(text: string, media: DetectedMedia[]): string {
  const urls = new Set(media.map((item) => item.url))
  return text
    .replace(URL_PATTERN, (match) => {
      const clean = match.replace(/[.,!?;:)\]]+$/, '')
      return urls.has(clean) ? match.slice(clean.length) : match
    })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Breaks never open the river: the first comes after this many real entries. */
export const BREAK_AFTER_FIRST = 3
/** Real entries between two breaks. */
export const BREAK_INTERVAL = 5
/** At most this many breaks, however long the river gets. */
export const MAX_BREAKS = 3

/**
 * How many real entries precede each break. A break needs at least one real entry after it,
 * so a short river shows fewer breaks, or none.
 */
export function breakPositions(entryCount: number, breakCount: number): number[] {
  const positions: number[] = []
  for (let index = 0; index < Math.min(breakCount, MAX_BREAKS); index += 1) {
    const position = BREAK_AFTER_FIRST + index * BREAK_INTERVAL
    if (position >= entryCount) break
    positions.push(position)
  }
  return positions
}

/** Languages offered for code in posts; the first five are highlighted, the rest shown as plain monospace. */
export const CODE_LANGUAGES = ['js', 'ts', 'tsx', 'jsx', 'json', 'py', 'sql', 'html', 'css', 'sh'] as const
export const HIGHLIGHTED_LANGUAGES: ReadonlySet<string> = new Set(['js', 'ts', 'tsx', 'jsx', 'json'])

export type PostSegment = { type: 'text'; text: string } | { type: 'code'; language: string; source: string }

const FENCE = /```([a-z0-9+#-]*)[ \t]*\n([\s\S]*?)\n?```/g

/** Splits post text into prose and fenced code blocks, in order. */
export function parsePostSegments(text: string): PostSegment[] {
  const segments: PostSegment[] = []
  let last = 0
  for (const match of text.matchAll(FENCE)) {
    const before = text.slice(last, match.index).replace(/^\n+|\n+$/g, '')
    if (before) segments.push({ type: 'text', text: before })
    segments.push({ type: 'code', language: match[1] || 'js', source: match[2] ?? '' })
    last = (match.index ?? 0) + match[0].length
  }
  const after = text.slice(last).replace(/^\n+|\n+$/g, '')
  if (after) segments.push({ type: 'text', text: after })
  return segments
}

/** The composer edits one code block beside the prose; this splits a draft into the two. */
export function splitDraftCode(draft: string): { text: string; code: { language: string; source: string } | null } {
  const match = /\n*```([a-z0-9+#-]*)[ \t]*\n([\s\S]*?)\n?```\s*$/.exec(draft)
  if (!match) return { text: draft, code: null }
  return { text: draft.slice(0, match.index), code: { language: match[1] || 'js', source: match[2] ?? '' } }
}

export function joinDraftCode(text: string, code: { language: string; source: string } | null): string {
  if (!code) return text
  const prose = text.replace(/\s+$/, '')
  return `${prose}${prose ? '\n\n' : ''}\`\`\`${code.language}\n${code.source}\n\`\`\``
}

/**
 * Display order with variety: when the next entry would make a third in a row from the same author
 * (or a third activity rollup), the nearest different entry within a few places moves up instead.
 * `before` is what is already on screen: it counts toward the run but is never moved.
 * Only the display changes; paging still follows the server's order.
 */
export function diversifyRiver<T extends RiverItem>(items: T[], before: T[] = [], maxRun = 2, lookahead = 4): T[] {
  const pool = [...items]
  const out: T[] = []
  while (pool.length > 0) {
    let pick = 0
    const tail = [...before, ...out].slice(-maxRun)
    const runKey = tail.length === maxRun && tail.every((item) => riverVoice(item) === riverVoice(tail[0]!)) ? riverVoice(tail[0]!) : null
    if (runKey !== null && riverVoice(pool[0]!) === runKey) {
      const alternative = pool.slice(1, lookahead + 1).findIndex((item) => riverVoice(item) !== runKey)
      if (alternative !== -1) pick = alternative + 1
    }
    out.push(pool.splice(pick, 1)[0]!)
  }
  return out
}

type RiverItem = { id: string; kind: string; author: { username: string | null } | null }

function riverVoice(item: RiverItem) {
  return item.kind === 'ACTIVITY' || !item.author?.username ? 'activity' : `@${item.author.username}`
}

/**
 * The river as shown, page by page: each page is arranged after everything before it, so loading
 * more never moves a card already on screen, and an entry that reappears on a later page (a rollup
 * that rose while paging) is dropped.
 */
export function arrangeRiver<T extends RiverItem>(pages: T[][]): T[] {
  const shown: T[] = []
  const seen = new Set<string>()
  for (const page of pages) {
    const fresh = page.filter((item) => !seen.has(item.id) && Boolean(seen.add(item.id)))
    shown.push(...diversifyRiver(fresh, shown))
  }
  return shown
}

const DAY = 24 * 60 * 60 * 1000
/** No new river activity for this long counts as a quiet period. */
export const QUIET_AFTER_MS = DAY
/** A post must be at least this old to be rediscovered. */
export const REDISCOVER_MIN_AGE_MS = 3 * DAY

/** True when the newest river entry is older than the quiet threshold. */
export function isQuietRiver(newestActivityAt: string | undefined, now = Date.now()) {
  return Boolean(newestActivityAt) && now - Date.parse(newestActivityAt!) > QUIET_AFTER_MS
}

/** The best-received older post that is not already in the river: liked or discussed, and not recent. */
export function pickRediscovery<T extends { id: string; createdAt: string; likeCount: number; commentCount: number }>(
  candidates: T[],
  shownIds: Set<string>,
  now = Date.now(),
): T | null {
  return candidates.find((entry) => !shownIds.has(entry.id)
    && entry.likeCount + entry.commentCount > 0
    && now - Date.parse(entry.createdAt) >= REDISCOVER_MIN_AGE_MS) ?? null
}
