import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

// Résumé Consultant (docs/27 §6, A06). The API is stubbed with data built by
// the real analysis contract, mock provider and agenda builder.
const repoRoot = fileURLToPath(new URL('../../../', import.meta.url))
const fixture = JSON.parse(execFileSync('pnpm', ['exec', 'tsx', 'scripts/e2e-interview-fixture.ts', 'consultation'], { cwd: repoRoot, encoding: 'utf8', input: '' }))
const user = { id: 'u1', email: 'candidate@example.test', displayName: 'Riley Candidate', createdAt: '2026-01-01T00:00:00.000Z' }
const resume = { filename: 'riley-cv.pdf', kind: 'pdf', sizeBytes: 40000, pages: 1, characters: 900, version: 1, uploadedAt: '2026-12-13T10:00:00.000Z' }

type Calls = { consent: number; analyze: number; start: number; saves: Array<Record<string, unknown>>; summary: number; edits: Array<Record<string, unknown>> }

async function stub(page: Page, options: { available: boolean }): Promise<Calls> {
  const calls: Calls = { consent: 0, analyze: 0, start: 0, saves: [], summary: 0, edits: [] }
  let consent = false
  let analysis: Record<string, unknown> | null = null
  let consultation: Record<string, unknown> | null = null
  const overview = () => ({ resume, preview: fixture.preview, ai: { available: options.available, consent, usedToday: analysis ? 1 : 0, dailyQuota: 1, usedThisMonth: analysis ? 1 : 0, monthlyQuota: 1, remaining: analysis ? 0 : 1, limitedBy: analysis ? 'month' : null }, analysis, consultation })
  await page.route('**/auth/me', (route) => route.fulfill({ json: { data: user } }))
  await page.route('**/telemetry**', (route) => route.fulfill({ status: 204, body: '' }))
  await page.route('**/ai/consent/resume', (route) => { calls.consent += 1; consent = true; return route.fulfill({ json: { data: { enabled: true, features: [], consents: ['resume'] } } }) })
  await page.route('**/resume/analysis', (route) => {
    calls.analyze += 1
    analysis = { createdAt: '2026-12-13T10:05:00.000Z', demo: true, ...fixture.analysis }
    return route.fulfill({ json: { data: overview() } })
  })
  await page.route('**/resume/findings/*', (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>
    calls.edits.push(body)
    const id = route.request().url().split('/').pop()
    const findings = (analysis!.findings as Array<Record<string, unknown>>).map((finding) => (finding.id === id ? { ...finding, ...(body.dismissed !== undefined ? { dismissed: body.dismissed } : {}), ...(body.correction ? { correction: body.correction, source: 'clarification' } : {}) } : finding))
    analysis = { ...analysis, findings }
    return route.fulfill({ json: { data: overview() } })
  })
  await page.route('**/resume/consultation/summary', (route) => {
    calls.summary += 1
    consultation = { ...consultation, summary: { highlights: ['Lead with the booking app.'], clarifications: ['Add the number of clinics you onboarded.'], nextSteps: [{ subjectId: 'testing', title: 'Testing', reason: 'Practise this before your next interview.' }] } }
    return route.fulfill({ json: { data: overview() } })
  })
  await page.route('**/resume/consultation', (route) => {
    const method = route.request().method()
    if (method === 'GET') return route.fulfill({ json: { data: overview() } })
    if (method === 'POST') {
      calls.start += 1
      const personalized = Boolean(analysis)
      consultation = { status: 'active', personalized, consultant: fixture.content.consultant, intro: personalized ? fixture.content.intro : fixture.content.generalIntro, outro: fixture.content.outro, acknowledgements: fixture.content.acknowledgements, steps: personalized ? fixture.personalizedSteps : fixture.generalSteps, transcript: [], answers: {}, currentIndex: 0, summary: null }
      return route.fulfill({ json: { data: overview() } })
    }
    const body = route.request().postDataJSON() as Record<string, unknown>
    calls.saves.push(body)
    consultation = { ...consultation, transcript: body.transcript, answers: body.answers, currentIndex: body.currentIndex, ...(body.completed ? { status: 'completed' } : {}) }
    return route.fulfill({ status: 204, body: '' })
  })
  return calls
}

test.describe('Résumé consultation', () => {
  test('runs a general consultation with no AI when analysis is unavailable', async ({ page }) => {
    const calls = await stub(page, { available: false })
    await page.goto('/interview/resume')
    await expect(page.getByText("Personalized résumé analysis isn't available right now")).toBeVisible()
    await page.getByRole('button', { name: 'Start consultation' }).click()
    await expect(page.getByRole('heading', { name: 'Résumé consultation' })).toBeVisible()
    await page.getByRole('button', { name: 'Start consultation' }).click()
    await expect(page.locator('.interview-transcript')).toContainText("I haven't analysed your résumé")
    await expect(page.locator('.interview-room__progress')).toHaveText('Topic 1 of 7 · Professional experience')
    expect(calls.analyze + calls.consent + calls.summary).toBe(0)
  })

  test('previews, asks for consent, analyses once, then walks a personalized consultation', async ({ page }) => {
    const calls = await stub(page, { available: true })
    await page.goto('/interview/resume')
    await page.getByText(/See exactly what will be sent/).click()
    await expect(page.locator('.resume-consult__preview pre')).toContainText('[name]')
    await expect(page.locator('.resume-consult__preview pre')).not.toContainText('riley@example.com')
    await expect(page.getByText(/we removed your name, 1 email/)).toBeVisible()
    const analyse = page.getByRole('button', { name: 'Analyse my résumé' })
    await expect(analyse).toBeDisabled()
    await page.getByLabel(/Send this text to our AI provider/).check()
    await analyse.click()
    await expect(page.getByRole('heading', { name: 'Findings' })).toBeVisible()
    expect(calls).toMatchObject({ consent: 1, analyze: 1 })
    await expect(page.getByText('Demo analysis from the scripted test provider')).toBeVisible()
    await expect(page.locator('.resume-finding').first()).toContainText('Documented')
    await expect(page.getByText('Directions to explore')).toBeVisible()

    const first = page.locator('.resume-finding').first()
    await first.getByRole('button', { name: 'Correct' }).click()
    await first.getByLabel('Correction').fill('I led the booking app.')
    await first.getByRole('button', { name: 'Save' }).click()
    await expect(first).toContainText('Your correction')
    await page.locator('.resume-finding').nth(1).getByRole('button', { name: 'Dismiss' }).click()
    await expect(page.locator('.resume-finding').nth(1)).toHaveClass(/is-dismissed/)
    await page.screenshot({ path: 'test-results/consultation-findings.png', fullPage: true })

    await page.getByRole('button', { name: 'Start consultation' }).click()
    await page.getByRole('button', { name: 'Start consultation' }).click()
    await expect(page.locator('.consultation-observation')).toBeVisible()
    await expect(page.locator('.interview-tile--interviewer')).toContainText('Morgan Lee')
    await page.getByLabel('Your answer').fill('The booking app: I owned the API and onboarding for 40 clinics.')
    await page.screenshot({ path: 'test-results/consultation-room.png' })
    await page.getByRole('button', { name: 'Submit', exact: true }).click()
    await expect(page.getByLabel('Guidance')).toContainText('Lead each role with what you owned')
    expect(calls.saves.at(-1)!.answers).toMatchObject({ experience: 'The booking app: I owned the API and onboarding for 40 clinics.' })
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.locator('.interview-room__progress')).toContainText('Topic 2 of 7')
    await page.getByRole('button', { name: 'Skip' }).click()
    await expect(page.getByText('You skipped this topic.')).toBeVisible()

    await page.getByRole('button', { name: 'End consultation' }).click()
    await page.getByRole('button', { name: 'End consultation' }).last().click()
    await expect(page.getByRole('heading', { name: 'Consultation complete' })).toBeVisible()
    expect(calls.saves.at(-1)!.completed).toBe(true)
    await expect(page.locator('.consultation-recap > li')).toHaveCount(7)
    await page.getByRole('button', { name: 'Get a personalized summary' }).click()
    await expect(page.getByText('Lead with the booking app.')).toBeVisible()
    expect(calls).toMatchObject({ analyze: 1, summary: 1 })
  })

  test('offers a résumé-informed interview once an analysis exists, without any AI request', async ({ page }) => {
    const { catalog } = JSON.parse(execFileSync('pnpm', ['exec', 'tsx', 'scripts/e2e-interview-fixture.ts', 'fixture', 'interview-frontend-javascript', 'mid', 'short', 'mock'], { cwd: repoRoot, encoding: 'utf8', input: '' }))
    const calls = await stub(page, { available: true })
    await page.route('**/interview/catalog', (route) => route.fulfill({ json: { data: catalog } }))
    let sent: Record<string, unknown> | undefined
    await page.route('**/interview/sessions', (route) => { sent = route.request().postDataJSON(); return route.fulfill({ status: 503, json: { error: 'stop here' } }) })
    await page.goto('/interview/setup/interview-frontend-javascript')
    await expect(page.getByLabel(/Personalize this interview using my résumé/)).toHaveCount(0)

    await page.goto('/interview/resume')
    await page.getByLabel(/Send this text to our AI provider/).check()
    await page.getByRole('button', { name: 'Analyse my résumé' }).click()
    await expect(page.getByRole('heading', { name: 'Findings' })).toBeVisible()
    await page.goto('/interview/setup/interview-frontend-javascript')
    await page.getByLabel(/Personalize this interview using my résumé/).check()
    await page.getByRole('button', { name: 'Start interview' }).click()
    await expect.poll(() => sent).toMatchObject({ blueprintId: 'interview-frontend-javascript', personalize: true })
    expect(calls.analyze).toBe(1)
  })

  test('fits a phone screen without sideways scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await stub(page, { available: true })
    await page.goto('/interview/resume')
    await page.getByLabel(/Send this text to our AI provider/).check()
    await page.getByRole('button', { name: 'Analyse my résumé' }).click()
    await expect(page.getByRole('heading', { name: 'Findings' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
    await page.getByRole('button', { name: 'Start consultation' }).click()
    await page.getByRole('button', { name: 'Start consultation' }).click()
    await expect(page.locator('.consultation-step')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
    await page.screenshot({ path: 'test-results/consultation-mobile.png', fullPage: true })
  })
})
