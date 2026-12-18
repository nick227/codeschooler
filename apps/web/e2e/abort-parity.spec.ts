import { expect, test } from '@playwright/test'
import { abortParityCases, abortParityChecks, abortParitySource } from '../../../packages/language-javascript/src/abortParityCorpus'

/**
 * Real-browser half of the AbortController parity suite (docs/35, MR 2).
 * The corpus runs through the actual workspace Submit path, in the Worker and
 * in the DOM sandbox, and every case must pass. The QuickJS half lives in
 * apps/server/src/services/abort-parity.test.ts and checks the same corpus.
 */
for (const environment of ['worker', 'dom'] as const) {
  test(`AbortController parity corpus passes in the browser ${environment}`, async ({ page }) => {
    const source = abortParitySource(environment)
    const total = abortParityCases(environment).length
    const challenge = {
      id: 'abort-parity', revision: 1, title: 'Abort parity', language: 'javascript', instruction: 'Run the parity corpus.',
      starterCode: source, guidance: 'independent', skills: [], references: [], checks: abortParityChecks(environment), reward: { xp: 0 }, requiresRun: false,
      runtime: { environment, timeoutMs: 4000, maxOutputBytes: 32768, capabilities: { network: false, storage: false, timers: false, dom: environment === 'dom' } },
    }
    await page.route('**/auth/me', (route) => route.fulfill({ status: 401, json: {} }))
    await page.route('**/telemetry/**', (route) => route.fulfill({ status: 204 }))
    await page.route('**/sections/parity', (route) => route.fulfill({ json: { data: { id: 'parity', title: 'Parity', lessons: [{ challenges: [challenge] }] } } }))
    await page.route('**/challenges/*', (route) => route.fulfill({ json: { data: challenge } }))
    await page.goto('/learn/javascript-fundamentals/parity/abort-parity')
    await expect(page.locator('.cm-content')).toContainText('parity_abortBasics')
    await page.getByRole('button', { name: 'Submit', exact: true }).click()
    const diagnostics = page.locator('.diagnostics-dock')
    await expect(diagnostics).toContainText(`${total} of ${total} tests passed`, { timeout: 15000 })
    await expect(diagnostics).not.toContainText('failed')
  })
}
