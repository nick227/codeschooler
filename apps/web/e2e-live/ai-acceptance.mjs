/* global process, console, Buffer */
// Live acceptance (A10): real web app + real server + database, mock AI provider.
// Usage: node e2e-live/ai-acceptance.mjs <chromium|firefox> <outDir>
import { chromium, firefox } from '@playwright/test'

const [browserName = 'chromium', out = 'test-results'] = process.argv.slice(2)
const WEB = process.env.WEB ?? 'http://localhost:5183'
const API = process.env.API ?? 'http://localhost:3011'
const resume = `Riley Example\nriley@example.com\nFull Stack Developer, Example Health (2021 - present)\nBuilt a patient booking app in TypeScript and React used by 40 clinics.\nResponsible for the Node.js API and PostgreSQL database.`

const browser = await (browserName === 'firefox' ? firefox : chromium).launch()
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
const page = await context.newPage()
const step = (label) => console.log(`ok  ${browserName}: ${label}`)
try {
  const email = `live-${browserName}-${Date.now()}@test.local`
  const registered = await context.request.post(`${API}/auth/register`, { data: { email, password: 'live-password-1', displayName: 'Live Candidate', username: `live-${Date.now().toString(36)}` } })
  if (!registered.ok()) throw new Error(`register ${registered.status()}`)
  await context.request.put(`${API}/resume`, { data: { filename: 'riley-cv.txt', contentType: 'text/plain', data: Buffer.from(resume).toString('base64') } })

  await page.goto(`${WEB}/interview`)
  await page.getByText('riley-cv.txt').waitFor()
  await page.getByRole('link', { name: 'Résumé consultation' }).click()
  await page.getByLabel(/Send this text to our AI provider/).check()
  await page.getByRole('button', { name: 'Analyse my résumé' }).click()
  await page.getByRole('heading', { name: 'Findings' }).waitFor()
  step('consent and one analysis from the consultation page')
  await page.screenshot({ path: `${out}/live-${browserName}-findings.png`, fullPage: true })

  await page.goto(`${WEB}/interview/setup/interview-full-stack-javascript`)
  await page.getByLabel(/Personalize this interview using my résumé/).check()
  await page.screenshot({ path: `${out}/live-${browserName}-setup.png`, fullPage: true })
  await page.getByRole('button', { name: 'Start interview' }).click()
  await page.waitForURL(/\/interview\/room\//)
  await page.getByRole('button', { name: 'Start interview' }).click()
  await page.locator('.interview-transcript').getByText(/I've read your résumé/).first().waitFor()
  step('personalized interview opens with the résumé line')
  await page.screenshot({ path: `${out}/live-${browserName}-room.png` })
  const progress = await page.locator('.interview-room__progress').textContent()
  await page.getByRole('heading', { name: /Walk me through the most significant project/ }).waitFor()
  if (!/Question 1 of/.test(progress ?? '')) throw new Error(`progress shows ${progress}`)
  step(`${progress}: the résumé question comes first`)
  await page.getByLabel('Your answer').fill('I owned the booking API, added an idempotency key and tests, and double bookings stopped.')
  await page.getByRole('button', { name: 'Submit', exact: true }).click()
  await page.getByRole('button', { name: 'Next' }).waitFor()
  step('résumé question answered and recorded')

  await context.request.delete(`${API}/resume`)
  console.log(`EMAIL ${email}`)
} catch (error) {
  await page.screenshot({ path: `${out}/live-${browserName}-failure.png` }).catch(() => {})
  console.log(`FAILED ${browserName}: ${error.message}`)
  process.exitCode = 1
} finally {
  await browser.close()
}
