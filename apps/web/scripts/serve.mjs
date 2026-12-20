import http from 'node:http'
import { setTimeout } from 'node:timers'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { profileUsername, publicProfile, profileHtml, avatarFile } from './profile-preview.mjs'

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const port = Number(process.env.PORT || 4173)
const apiUrl = process.env.PROFILE_API_URL || process.env.VITE_API_URL
const index = path.join(dist, 'index.html')

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

/** Hashed build output never changes under the same name; everything else is revalidated. */
function cacheControl(urlPath) {
  return urlPath.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'
}

function resolveFile(urlPath) {
  const file = path.resolve(dist, `.${urlPath === '/' ? '/index.html' : urlPath}`)
  if (!file.startsWith(`${dist}${path.sep}`)) return { status: 403 }
  if (fs.existsSync(file) && fs.statSync(file).isFile()) return { file }
  // A missing hashed asset is a real 404 (an old tab after a deploy); routes fall back to the app.
  if (urlPath.startsWith('/assets/') || path.extname(urlPath)) return { status: 404 }
  return { file: index, isFallback: true }
}

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  let urlPath
  try { urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]) } catch { res.writeHead(400).end(); return }
  const preview = /^\/profile-preview\/([a-z0-9_-]{2,20})\.png$/i.exec(urlPath)
  if (preview) {
    const profile = await publicProfile(preview[1].toLowerCase(), apiUrl)
    res.setHeader('Cache-Control', 'private, no-store')
    if (!profile) { res.writeHead(404).end(); return }
    const file = avatarFile(profile, dist)
    if (!fs.existsSync(file)) { res.writeHead(404).end(); return }
    res.writeHead(200, { 'Content-Type': 'image/png' })
    if (req.method === 'HEAD') { res.end(); return }
    fs.createReadStream(file).pipe(res)
    return
  }
  const { file, status, isFallback } = resolveFile(urlPath)
  if (!file) {
    res.writeHead(status, { 'Cache-Control': 'no-cache' }).end()
    return
  }

  const username = path.extname(file) === '.html' ? profileUsername(urlPath) : null
  if (username) {
    const profile = await publicProfile(username, apiUrl)
    let origin
    try { origin = new URL(process.env.PUBLIC_WEB_URL || `${process.env.RAILWAY_PUBLIC_DOMAIN ? 'https' : 'http'}://${process.env.RAILWAY_PUBLIC_DOMAIN || req.headers.host || 'localhost'}`).origin } catch { origin = 'https://codeschooler.up.railway.app' }
    const html = profileHtml(fs.readFileSync(file, 'utf8'), profile, origin)
    res.writeHead(200, { 'Content-Type': mime['.html'], 'Cache-Control': 'private, no-store' })
    res.end(req.method === 'HEAD' ? undefined : html)
    return
  }

  const accept = String(req.headers['accept-encoding'] ?? '')
  const variants = [['br', '.br'], ['gzip', '.gz']]
  let served = file
  let encoding
  for (const [name, suffix] of variants) {
    if (accept.includes(name) && fs.existsSync(file + suffix)) {
      served = file + suffix
      encoding = name
      break
    }
  }

  const stat = fs.statSync(served)
  const etag = `"${stat.size.toString(36)}-${Math.floor(stat.mtimeMs).toString(36)}${encoding ? `-${encoding}` : ''}"`
  const headers = {
    'Content-Type': mime[path.extname(file)] ?? 'application/octet-stream',
    'Cache-Control': cacheControl(isFallback ? '/' : urlPath),
    'Vary': 'Accept-Encoding',
    ETag: etag,
    ...(encoding ? { 'Content-Encoding': encoding } : {}),
  }
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, headers).end()
    return
  }
  res.writeHead(200, { ...headers, 'Content-Length': stat.size })
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  fs.createReadStream(served).pipe(res)
}).listen(port, '0.0.0.0', () => {
  console.log(`web listening on 0.0.0.0:${port}`)
})

// Railway starts this file with `node` directly (PID 1), which ignores SIGTERM unless it is handled.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => {
    setTimeout(() => process.exit(0), 5_000).unref()
    server.close(() => process.exit(0))
    server.closeIdleConnections()
  })
}
