import { expect, test, type Page } from '@playwright/test'
import { REACT_PARITY_CASES, reactParityChallenge } from '../../../packages/language-react/src/parityCorpus'
import { TYPESCRIPT_PARITY_CASES, typeScriptParityChallenge } from '../../../packages/language-typescript/src/parityCorpus'

/**
 * Real-browser half of the React parity set (docs/40). Each case runs through
 * the workspace's Submit path: the compiler Worker checks the TSX, the DOM
 * sandbox loads React after the deterministic clock, and the renders helper
 * must report the same results and messages as Node and the server's QuickJS
 * (apps/server/src/services/react-parity.test.ts).
 */
function summary(statuses: Array<'passed' | 'failed'>): string {
  const passed = statuses.filter((status) => status === 'passed').length
  const failed = statuses.length - passed
  return failed === 0 ? `${passed} of ${statuses.length} ${statuses.length === 1 ? 'test' : 'tests'} passed` : `${passed} passed · ${failed} failed`
}

async function open(page: Page, challenge: { id: string }) {
  await page.route('**/auth/me', (route) => route.fulfill({ status: 401, json: {} }))
  await page.route('**/telemetry/**', (route) => route.fulfill({ status: 204 }))
  await page.route('**/sections/parity', (route) => route.fulfill({ json: { data: { id: 'parity', title: 'Parity', lessons: [{ challenges: [challenge] }] } } }))
  await page.route('**/challenges/*', (route) => route.fulfill({ json: { data: challenge } }))
  await page.goto(`/learn/javascript-fundamentals/parity/${challenge.id}`)
}

for (const parityCase of REACT_PARITY_CASES) {
  test(`React parity: ${parityCase.id}`, async ({ page }) => {
    const challenge = { ...reactParityChallenge(parityCase), references: [] }
    await open(page, challenge)
    await expect(page.locator('.file-tab')).toContainText('App.tsx')
    await page.getByRole('button', { name: 'Submit', exact: true }).click()
    const diagnostics = page.locator('.diagnostics-dock')
    await expect(diagnostics).toContainText(summary(parityCase.expectedStatuses), { timeout: 30000 })
    for (const detail of parityCase.expectedDetails) if (detail) await expect(diagnostics).toContainText(detail)
    await expect(page.locator('.cm-lintRange-error')).toHaveCount(parityCase.expectedCodes.length, { timeout: 10000 })
  })
}

test('challenges without React never download it', async ({ page }) => {
  const wellTyped = TYPESCRIPT_PARITY_CASES.find((entry) => entry.id === 'well-typed')!
  const challenge = { ...typeScriptParityChallenge(wellTyped), references: [] }
  const reactRequests: string[] = []
  page.on('request', (request) => {
    // The React builds, React's types and the renders helper. The compiler
    // Worker always loads the small list of React module names.
    if (/react\.production|react-dom\.production|@types\/react|language-react\/src\/(harness|bootstrap|browser\/(sources|typeSources))/.test(request.url())) reactRequests.push(request.url())
  })
  await open(page, challenge)
  await page.getByRole('button', { name: 'Submit', exact: true }).click()
  await expect(page.locator('.diagnostics-dock')).toContainText(summary(wellTyped.expectedStatuses), { timeout: 20000 })
  expect(reactRequests).toEqual([])
})
