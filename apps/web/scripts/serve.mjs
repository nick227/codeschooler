import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { profileUsername, publicProfile, profileHtml, avatarFile } from './profile-preview.mjs'

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const port = Number(process.env.PORT || 4173)
const apiUrl = process.env.PROFILE_API_URL || process.env.VITE_API_URL
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.avif': 'image/avif', '.woff': 'font/woff', '.woff2': 'font/woff2' }

http.createServer(async (req, res) => {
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
    fs.createReadStream(file).pipe(res)
    return
  }
  let file = path.resolve(dist, `.${urlPath === '/' ? '/index.html' : urlPath}`)
  if (!file.startsWith(`${dist}${path.sep}`)) { res.writeHead(403).end(); return }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html')
  if (path.extname(file) === '.html') {
    const username = profileUsername(urlPath)
    const profile = await publicProfile(username, apiUrl)
    let origin
    try { origin = new URL(process.env.PUBLIC_WEB_URL || `${process.env.RAILWAY_PUBLIC_DOMAIN ? 'https' : 'http'}://${process.env.RAILWAY_PUBLIC_DOMAIN || req.headers.host || 'localhost'}`).origin } catch { origin = 'https://codeschooler.up.railway.app' }
    const html = profileHtml(fs.readFileSync(file, 'utf8'), profile, origin)
    res.writeHead(200, { 'Content-Type': mime['.html'], 'Cache-Control': 'private, no-store' }).end(html)
    return
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(file)] ?? 'application/octet-stream' })
  fs.createReadStream(file).pipe(res)
}).listen(port, '0.0.0.0', () => console.log(`web listening on 0.0.0.0:${port}`))
