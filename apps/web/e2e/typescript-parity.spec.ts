import { expect, test } from '@playwright/test'
import { TYPESCRIPT_PARITY_CASES, typeScriptParityChallenge } from '../../../packages/language-typescript/src/parityCorpus'

/**
 * Real-browser half of the TypeScript parity suite (docs/39). Each case runs
 * through the workspace's Submit path: the compiler Worker type-checks and
 * emits, the Worker or DOM sandbox runs the emitted JavaScript, and Judgment
 * must report the same results as Node and the server's QuickJS
 * (apps/server/src/services/typescript-parity.test.ts).
 */
function summary(statuses: Array<'passed' | 'failed'>): string {
  const passed = statuses.filter((status) => status === 'passed').length
  const failed = statuses.length - passed
  return failed === 0 ? `${passed} of ${statuses.length} tests passed` : `${passed} passed · ${failed} failed`
}

for (const parityCase of TYPESCRIPT_PARITY_CASES) {
  test(`TypeScript parity: ${parityCase.id}`, async ({ page }) => {
    const challenge = { ...typeScriptParityChallenge(parityCase), references: [] }
    await page.route('**/auth/me', (route) => route.fulfill({ status: 401, json: {} }))
    await page.route('**/telemetry/**', (route) => route.fulfill({ status: 204 }))
    await page.route('**/sections/parity', (route) => route.fulfill({ json: { data: { id: 'parity', title: 'Parity', lessons: [{ challenges: [challenge] }] } } }))
    await page.route('**/challenges/*', (route) => route.fulfill({ json: { data: challenge } }))
    await page.goto(`/learn/javascript-fundamentals/parity/${challenge.id}`)
    await expect(page.locator('.file-tab')).toContainText('main.ts')
    await expect(page.getByRole('textbox', { name: 'TypeScript code editor' })).toBeVisible()
    await page.getByRole('button', { name: 'Submit', exact: true }).click()
    const diagnostics = page.locator('.diagnostics-dock')
    await expect(diagnostics).toContainText(summary(parityCase.expectedStatuses), { timeout: 20000 })
    // Type errors in the learner's code are underlined in the editor.
    await expect(page.locator('.cm-lintRange-error')).toHaveCount(parityCase.expectedCodes.length, { timeout: 10000 })
  })
}

test('JavaScript challenges never load the TypeScript compiler', async ({ page }) => {
  const challenge = {
    ...typeScriptParityChallenge(TYPESCRIPT_PARITY_CASES[1]!),
    id: 'js-only',
    language: 'javascript',
    starterCode: "function label(count) { return count + ' items' }",
    checks: [{ type: 'functionReturns', name: 'label', args: [3], value: '3 items' }],
    references: [],
  }
  const compilerRequests: string[] = []
  page.on('request', (request) => {
    if (/language-typescript|typescript\/lib|deps\/typescript/.test(request.url())) compilerRequests.push(request.url())
  })
  await page.route('**/auth/me', (route) => route.fulfill({ status: 401, json: {} }))
  await page.route('**/telemetry/**', (route) => route.fulfill({ status: 204 }))
  await page.route('**/sections/parity', (route) => route.fulfill({ json: { data: { id: 'parity', title: 'Parity', lessons: [{ challenges: [challenge] }] } } }))
  await page.route('**/challenges/*', (route) => route.fulfill({ json: { data: challenge } }))
  await page.goto('/learn/javascript-fundamentals/parity/js-only')
  await expect(page.locator('.file-tab')).toContainText('main.js')
  await page.getByRole('button', { name: 'Submit', exact: true }).click()
  await expect(page.locator('.diagnostics-dock')).toContainText('1 of 1 test passed', { timeout: 15000 })
  expect(compilerRequests).toEqual([])
})
