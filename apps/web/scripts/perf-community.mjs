// Measures /community in a real browser: requests, bytes, time to first card, scroll, tab return, idle.
// Usage: pnpm --filter web perf:community [webBase] [apiHost] [--signin]
//   defaults: http://localhost:5173 localhost:3001
//   --signin registers a throwaway @perf.test account; local API only (never production).
//   Remove those accounts afterwards with: pnpm --filter server perf:queries --clean
// The browser clock is faked, so "2 min" and "30 min" run in seconds.
/* global document, Event */
import { chromium } from '@playwright/test'

const args = process.argv.slice(2)
const signin = args.includes('--signin')
const [web = 'http://localhost:5173', apiHost = 'localhost:3001'] = args.filter((arg) => !arg.startsWith('--'))
if (signin && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(apiHost)) {
  console.error('--signin creates accounts; it only runs against a local API.')
  process.exit(1)
}

const kb = (bytes) => `${(bytes / 1024).toFixed(0)} KB`
const browser = await chromium.launch()
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
const requests = []
page.on('requestfinished', async (request) => {
  const sizes = await request.sizes().catch(() => null)
  requests.push({ url: request.url(), bytes: sizes ? sizes.responseBodySize + sizes.responseHeadersSize : 0 })
})
function report(label, extra = '') {
  const api = requests.filter((request) => request.url.includes(apiHost))
  console.log(`${label}${extra}\n    ${requests.length} requests (${api.length} API), ${kb(requests.reduce((sum, request) => sum + request.bytes, 0))} over the wire`)
  if (api.length) console.log(`    API: ${api.map((request) => request.url.replace(/^https?:\/\/[^/]+/, '')).join(', ')}`)
  requests.length = 0
}
async function heap() {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const { metrics } = await cdp.send('Performance.getMetrics')
  return metrics.find((metric) => metric.name === 'JSHeapUsedSize').value
}

await page.clock.install()
if (signin) {
  const suffix = Math.random().toString(36).slice(2, 8)
  await page.request.post(`http://${apiHost}/auth/register`, {
    data: { email: `perf-${suffix}@perf.test`, password: 'long-enough-password', displayName: 'Perf', username: `perf-${suffix}` },
  })
}

const started = Date.now()
await page.goto(`${web}/community`)
await page.locator('.river-feed > article').first().waitFor({ timeout: 30_000 })
const firstCard = Date.now() - started
await page.waitForLoadState('networkidle')
report(`First visit${signin ? ' (signed in)' : ''}`, `: first card ${firstCard} ms`)

await page.reload()
await page.locator('.river-feed > article').first().waitFor()
await page.waitForLoadState('networkidle')
report('Repeat visit (reload)')

const heapBefore = await heap()
for (let step = 0; step < 12; step++) {
  await page.mouse.wheel(0, 3000)
  await page.clock.runFor(300)
  await page.waitForTimeout(400)
}
const cards = await page.locator('.river-feed > article').count()
report('Infinite scroll (12 wheel steps)', `: ${cards} cards, JS heap ${kb(heapBefore)} -> ${kb(await heap())}`)

await page.clock.fastForward('02:00')
await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true })))
await page.waitForTimeout(1500)
report('Returning to the tab after 2 min')

for (let minute = 0; minute < 30; minute++) {
  await page.clock.fastForward('01:00')
  await page.waitForTimeout(60)
}
await page.waitForTimeout(1000)
report('Idle 30 min, tab visible')
await browser.close()
