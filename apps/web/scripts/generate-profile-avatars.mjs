// Regenerate static social-preview avatars after changing profile avatar presets.
import { chromium } from '@playwright/test'
import { readFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
const output = fileURLToPath(new URL('../public/profile-avatars/', import.meta.url))
mkdirSync(output, { recursive: true })
const source = readFileSync(new URL('../src/features/profile/avatars.ts', import.meta.url), 'utf8')
const presets = [...source.matchAll(/key: '([^']+)', glyph: '([^']+)', from: '([^']+)'/g)].map(([, key, glyph, color]) => ({ key, glyph, color }))
const initials = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].map((glyph) => ({ key: glyph, glyph, color: '#334155' }))
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 256, height: 256 }, deviceScaleFactor: 1 })
for (const { key, glyph, color } of [...presets, ...initials, { key: 'default', glyph: '?', color: '#334155' }]) {
  await page.setContent(`<body style="margin:0;background:${color};color:white;display:grid;place-items:center;width:256px;height:256px;font:600 130px Arial,sans-serif">${glyph}</body>`)
  await page.screenshot({ path: `${output}/${key}.png` })
}
await browser.close()
console.log('Generated profile preview avatars')
