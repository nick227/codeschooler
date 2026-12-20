/* global fetch, AbortSignal */
import path from 'node:path'

const PRESETS = new Set(['spark', 'rocket', 'owl', 'fox', 'cat', 'robot', 'wave', 'leaf', 'bolt', 'star', 'moon', 'gem'])
const RESERVED = new Set(['profile', 'progress', 'learn', 'projects', 'project', 'interview', 'knowledge', 'admin', 'api', 'auth', 'login', 'logout', 'register', 'signup', 'settings', 'me', 'users', 'user', 'u', 'home', 'about', 'help', 'support', 'tracks', 'modes', 'assets', 'static', 'public', 'workspace', 'resume', 'community', 'null', 'undefined'])
export const profileUsername = (pathname) => {
  const username = /^\/([a-z0-9_-]{2,20})\/?$/i.exec(pathname)?.[1]?.toLowerCase()
  return username && !RESERVED.has(username) ? username : null
}
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

/** Always anonymous and uncached: a signed-in owner's private page gets no personal metadata. */
export async function publicProfile(username, apiUrl, fetcher = fetch) {
  if (!apiUrl || !username) return null
  try {
    const response = await fetcher(`${apiUrl.replace(/\/$/, '')}/users/${encodeURIComponent(username)}`, { signal: AbortSignal.timeout(3000), headers: { 'Cache-Control': 'no-cache' } })
    if (!response.ok) return null
    const profile = (await response.json()).data
    return profile?.isPublic === true && profile.username === username ? profile : null
  } catch { return null }
}

export function profileHtml(html, profile, origin) {
  // Generic metadata remains for private, missing, suspended or unavailable profiles.
  if (!profile) return html
  const title = `${profile.displayName} (@${profile.username}) · CodeSchooler`
  const description = (profile.headline || profile.bio || 'CodeSchooler profile').slice(0, 240)
  const url = `${origin}/${encodeURIComponent(profile.username)}`
  const image = `${origin}/profile-preview/${encodeURIComponent(profile.username)}.png`
  const tags = [
    ['og:type', 'profile'], ['og:title', title], ['og:description', description], ['og:url', url],
    ['og:image', image], ['og:image:type', 'image/png'], ['og:image:width', '256'], ['og:image:height', '256'], ['og:image:alt', `${profile.displayName} avatar`],
  ].map(([property, content]) => `<meta property="${property}" content="${escape(content)}" />`).join('\n')
  return html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escape(title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${escape(description)}" />`)
    .replace('</head>', `${tags}\n<meta name="twitter:card" content="summary" />\n<link rel="canonical" href="${escape(url)}" />\n</head>`)
}

export function avatarFile(profile, dist) {
  if (PRESETS.has(profile.avatarKey)) return path.join(dist, 'profile-avatars', `${profile.avatarKey}.png`)
  const initial = profile.username[0].toUpperCase()
  return path.join(dist, 'profile-avatars', `${/^[A-Z0-9]$/.test(initial) ? initial : 'default'}.png`)
}
