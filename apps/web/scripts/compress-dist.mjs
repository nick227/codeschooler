// Writes .br and .gz copies of compressible files in dist/ at build time,
// so the web server never spends CPU compressing at request time.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt', '.map'])
const MIN_BYTES = 1024

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })
}

let raw = 0
let brotli = 0
for (const file of walk(dist)) {
  if (!COMPRESSIBLE.has(path.extname(file))) continue
  const data = fs.readFileSync(file)
  if (data.length < MIN_BYTES) continue
  const br = zlib.brotliCompressSync(data, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: data.length > 512 * 1024 ? 9 : 11,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: data.length,
    },
  })
  fs.writeFileSync(`${file}.br`, br)
  fs.writeFileSync(`${file}.gz`, zlib.gzipSync(data, { level: 9 }))
  raw += data.length
  brotli += br.length
}
console.log(`compressed dist: ${(raw / 1024).toFixed(0)} KB -> ${(brotli / 1024).toFixed(0)} KB brotli`)
