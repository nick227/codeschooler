import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

// Personalized post-interview feedback (docs/27 §7, A08). The review and the
// feedback come from the real server code with the scripted mock provider.
const repoRoot = fileURLToPath(new URL('../../../', import.meta.url))
const fixture = JSON.parse(execFileSync('pnpm', ['exec', 'tsx', 'scripts/e2e-interview-fixture.ts', 'assessment'], { cwd: repoRoot, encoding: 'utf8', input: '' }))
const user = { id: 'u1', email: 'candidate@example.test', displayName: 'Riley Candidate', createdAt: '2026-01-01T00:00:00.000Z' }

async function stub(page: Page, options: { available: boolean; consent?: boolean }) {
  const calls = { consent: 0, assess: 0 }
  let consent = options.consent ?? false
  let assessment: unknown = null
  const state = () => ({ available: options.available, consent, usedToday: assessment ? 1 : 0, dailyQuota: 2, usedThisMonth: assessment ? 1 : 0, monthlyQuota: 3, remaining: assessment ? 1 : 2, limitedBy: null, ineligible: null, includesResume: false, assessment })
  await page.route('**/auth/me', (route) => route.fulfill({ json: { data: user } }))
  await page.route('**/telemetry**', (route) => route.fulfill({ status: 204, body: '' }))
  await page.route('**/interview/sessions/s1/review', (route) => route.fulfill({ json: { data: fixture.review } }))
  await page.route('**/ai/consent/interview', (route) => { calls.consent += 1; consent = true; return route.fulfill({ json: { data: { enabled: true, features: [], consents: ['interview'] } } }) })
  await page.route('**/interview/sessions/s1/assessment', (route) => {
    if (route.request().method() === 'POST') { calls.assess += 1; assessment = fixture.assessment }
    return route.fulfill({ json: { data: state() } })
  })
  return calls
}

test.describe('Personalized interview feedback', () => {
  test('is hidden when AI is off, leaving the review unchanged', async ({ page }) => {
    await stub(page, { available: false })
    await page.goto('/interview/review/s1')
    await expect(page.getByRole('heading', { name: 'Questions' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Personalized feedback' })).toHaveCount(0)
  })

  test('asks for consent, makes one request, and shows grounded findings', async ({ page }) => {
    const calls = await stub(page, { available: true })
    await page.goto('/interview/review/s1')
    const button = page.getByRole('button', { name: 'Get personalized feedback' })
    await expect(button).toBeDisabled()
    await page.getByLabel(/Send my written answers and code \(never audio\)/).check()
    await button.click()
    await expect(page.getByText('What worked').first()).toBeVisible()
    expect(calls).toEqual({ consent: 1, assess: 1 })
    const feedback = page.locator('.interview-ai-feedback')
    await expect(feedback).toContainText('Practice feedback, not a hiring judgment')
    await expect(feedback).toContainText('Demo feedback from the scripted test provider')
    await expect(feedback.locator('blockquote').first()).toHaveText('I led the migration of our')
    await expect(feedback).not.toContainText(/score|hire\b/i)
    await page.screenshot({ path: 'test-results/assessment-review.png', fullPage: true })
  })

  test('skips the consent step once consent is given, and fits a phone screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const calls = await stub(page, { available: true, consent: true })
    await page.goto('/interview/review/s1')
    await expect(page.getByLabel(/Send my written answers/)).toHaveCount(0)
    await page.getByRole('button', { name: 'Get personalized feedback' }).click()
    await expect(page.getByText('What worked').first()).toBeVisible()
    expect(calls).toEqual({ consent: 0, assess: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
  })
})
