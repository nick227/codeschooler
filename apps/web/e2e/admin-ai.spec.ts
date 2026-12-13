import { expect, test, type Page } from '@playwright/test'

// AI Usage administration (docs/28 §7). The report comes from the gateway
// ledger only; this checks presentation, filters and the access message.
const admin = { id: 'a1', email: 'admin@example.test', displayName: 'Ops Admin', createdAt: '2026-01-01T00:00:00.000Z', capabilities: ['content-studio', 'ai-usage', 'audit-log'] }

const totals = (overrides: Record<string, unknown> = {}) => ({
  requests: { total: 0, succeeded: 0, failed: 0, ambiguous: 0, inFlight: 0, unsettled: 0 },
  tokens: { input: 0, cachedInput: 0, output: 0 },
  costMicros: 0, inFlightReservedMicros: 0, cacheHits: 0, latency: { meanMs: 0, p95Ms: 0 },
  ...overrides,
})
const feature = (id: string, dailyQuota: number, monthlyQuota: number, usage: Record<string, unknown>) => ({
  feature: id, enabled: true, modelApproved: true, model: 'gpt-6-luna', price: { input: 0.1, cachedInput: 0.01, output: 0.5 },
  promptVersion: `${id}-1`, dailyQuota, monthlyQuota, maxOutputTokens: 3000, consent: ['interview'], ...totals(usage),
})

const report = {
  period: '2026-12',
  generatedAt: '2026-12-13T20:00:00.000Z',
  periods: ['2026-12', '2026-11'],
  config: { enabled: true, provider: 'openai', access: 'internal', internalAccounts: 1 },
  budget: { capMicros: 5_000_000, spentMicros: 34_000, reservedMicros: 0, remainingMicros: 4_966_000 },
  accounts: 1,
  features: [
    feature('interview-assessment', 2, 3, { requests: { total: 1, succeeded: 1, failed: 0, ambiguous: 0, inFlight: 0, unsettled: 0 }, tokens: { input: 1648, cachedInput: 0, output: 1117 }, costMicros: 720, cacheHits: 2, latency: { meanMs: 5804, p95Ms: 5804 } }),
    feature('resume-analysis', 1, 1, { requests: { total: 2, succeeded: 1, failed: 0, ambiguous: 1, inFlight: 0, unsettled: 0 }, tokens: { input: 923, cachedInput: 0, output: 2403 }, costMicros: 3840, cacheHits: 1, latency: { meanMs: 35522, p95Ms: 60000 } }),
    feature('consultation-summary', 1, 1, { requests: { total: 1, succeeded: 1, failed: 0, ambiguous: 0, inFlight: 0, unsettled: 0 }, tokens: { input: 848, cachedInput: 0, output: 490 }, costMicros: 330, cacheHits: 1, latency: { meanMs: 3952, p95Ms: 3952 } }),
  ],
  totals: totals({ requests: { total: 4, succeeded: 3, failed: 0, ambiguous: 1, inFlight: 0, unsettled: 0 }, tokens: { input: 3419, cachedInput: 0, output: 4010 }, costMicros: 4890, cacheHits: 4, latency: { meanMs: 13917, p95Ms: 60000 } }),
}

const entry = (id: string, status: string, overrides: Record<string, unknown> = {}) => ({
  id, account: '3f9a1c27b0', feature: 'resume-analysis', provider: 'openai', model: 'gpt-6-luna', promptVersion: 'resume-analysis-1', status, failure: null,
  reservedMicros: 2550, costMicros: 1290, inputTokens: 923, cachedInputTokens: 0, outputTokens: 2403, latencyMs: 11044,
  createdAt: '2026-12-13T19:40:00.000Z', settledAt: '2026-12-13T19:40:11.000Z', unsettled: false, ...overrides,
})
const ledger = [
  entry('r3', 'ambiguous', { failure: 'timeout', costMicros: 2550, latencyMs: 60000, createdAt: '2026-12-13T19:50:00.000Z' }),
  entry('r2', 'succeeded', { feature: 'interview-assessment', promptVersion: 'assessment-2', costMicros: 720, inputTokens: 1648, outputTokens: 1117, latencyMs: 5804, createdAt: '2026-12-13T19:45:00.000Z' }),
  entry('r1', 'succeeded'),
]

async function stub(page: Page, options: { forbidden?: boolean } = {}) {
  const ledgerQueries: URLSearchParams[] = []
  await page.route('**/auth/me', (route) => route.fulfill({ json: { data: admin } }))
  await page.route('**/telemetry**', (route) => route.fulfill({ status: 204, body: '' }))
  await page.route('**/admin/ai/usage**', (route) => (options.forbidden ? route.fulfill({ status: 403, json: { error: 'Administrator access required' } }) : route.fulfill({ json: { data: report } })))
  await page.route('**/admin/ai/ledger**', (route) => {
    const query = new URL(route.request().url()).searchParams
    ledgerQueries.push(query)
    const status = query.get('status')
    return route.fulfill({ json: { data: { period: '2026-12', entries: status ? ledger.filter((row) => row.status === status) : ledger, nextCursor: null } } })
  })
  return ledgerQueries
}

test.describe('AI Usage admin', () => {
  test('shows spend against the budget, per-feature usage and the ledger', async ({ page }) => {
    await stub(page)
    await page.goto('/admin/ai')
    await expect(page.getByRole('heading', { name: 'AI Usage', level: 1 })).toBeVisible()
    const stats = page.getByRole('region', { name: 'Monthly budget' })
    await expect(stats).toContainText('Monthly spend$0.0340')
    await expect(stats).toContainText('Budget$5.00')
    await expect(stats).toContainText('Budget consumed0.68%')
    await expect(page.getByText(/Access internal \(1 account\)/)).toBeVisible()

    const features = page.getByRole('region', { name: 'Features' })
    const resume = features.getByRole('row', { name: /Résumé analysis/ })
    await expect(resume).toContainText('Internal')
    await expect(resume).toContainText('1/day · 1/month')
    await expect(resume).toContainText('$0.0038')
    await expect(features.getByRole('row', { name: /Total/ })).toContainText('$0.0049')

    const ledgerRegion = page.getByRole('region', { name: 'Ledger' })
    await expect(ledgerRegion.getByRole('row')).toHaveCount(4)
    await expect(ledgerRegion).toContainText('timeout')
    await page.screenshot({ path: test.info().outputPath('admin-ai-desktop.png'), fullPage: true })
  })

  test('filters the ledger by status and feature on the server', async ({ page }) => {
    const queries = await stub(page)
    await page.goto('/admin/ai')
    const ledgerRegion = page.getByRole('region', { name: 'Ledger' })
    await ledgerRegion.getByRole('button', { name: 'Uncertain charge' }).click()
    await expect(ledgerRegion.getByRole('button', { name: 'Uncertain charge' })).toHaveAttribute('aria-pressed', 'true')
    await expect(ledgerRegion.getByRole('row')).toHaveCount(2)
    await expect(ledgerRegion.getByText('Uncertain', { exact: true })).toBeVisible()
    await ledgerRegion.getByLabel('Feature').selectOption('resume-analysis')
    await expect.poll(() => queries.at(-1)?.toString()).toContain('feature=resume-analysis')
    expect(queries.at(-1)?.get('status')).toBe('ambiguous')
  })

  test('explains that administrator access is required', async ({ page }) => {
    await stub(page, { forbidden: true })
    await page.goto('/admin/ai')
    await expect(page.getByRole('alert')).toHaveText('Administrator access is required to view AI usage.')
  })

  test('fits a phone screen: wide tables scroll inside their frame', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await stub(page)
    await page.goto('/admin/ai')
    await expect(page.getByRole('region', { name: 'Ledger' }).getByRole('row')).toHaveCount(4)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
    await page.screenshot({ path: test.info().outputPath('admin-ai-phone.png'), fullPage: true })
  })
})
