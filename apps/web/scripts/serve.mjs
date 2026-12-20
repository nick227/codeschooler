import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const port = Number(process.env.PORT || 4173)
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
  const file = path.normalize(path.join(dist, urlPath === '/' ? 'index.html' : urlPath))
  if (!file.startsWith(dist)) return { status: 403 }
  if (fs.existsSync(file) && fs.statSync(file).isFile()) return { file }
  // A missing hashed asset is a real 404 (an old tab after a deploy); routes fall back to the app.
  if (urlPath.startsWith('/assets/') || path.extname(urlPath)) return { status: 404 }
  return { file: index, isFallback: true }
}

http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/')
  const { file, status, isFallback } = resolveFile(urlPath)
  if (!file) {
    res.writeHead(status, { 'Cache-Control': 'no-cache' }).end()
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
