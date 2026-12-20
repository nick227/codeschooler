import { expect, test, type Page } from '@playwright/test'

/**
 * Line numbers must sit on the same row as the code they number. CodeMirror
 * offsets gutter markers by the content padding itself, so the gutter must not
 * add its own top padding.
 */
async function rowOffsets(page: Page) {
  return page.evaluate(() => {
    const lines = [...document.querySelectorAll<HTMLElement>('.cm-content .cm-line')]
    const numbers = [...document.querySelectorAll<HTMLElement>('.cm-lineNumbers .cm-gutterElement')]
      .filter((element) => /^\d+$/.test(element.textContent ?? '') && element.offsetHeight > 0)
    return lines.slice(0, 3).map((line, index) => {
      const number = numbers.find((element) => element.textContent === String(index + 1))
      return number ? Math.abs(number.getBoundingClientRect().top - line.getBoundingClientRect().top) : Infinity
    })
  })
}

test('editor line numbers line up with their code', async ({ page }) => {
  const challenge = {
    id: 'align', revision: 1, title: 'Alignment', language: 'javascript', instruction: 'Check the gutter.',
    starterCode: 'const a = 1\nconst b = 2\nconst c = 3\n', guidance: 'independent', skills: [], references: [],
    checks: [{ type: 'variableEquals', name: 'a', value: 1 }], hints: [], reward: { xp: 0 }, requiresRun: false,
    runtime: { environment: 'worker', timeoutMs: 2000, maxOutputBytes: 16384, capabilities: { network: false, storage: false, timers: false, dom: false } },
  }
  await page.route('**/auth/me', (route) => route.fulfill({ status: 401, json: {} }))
  await page.route('**/telemetry/**', (route) => route.fulfill({ status: 204 }))
  await page.route('**/sections/editor', (route) => route.fulfill({ json: { data: { id: 'editor', title: 'Editor', lessons: [{ challenges: [challenge] }] } } }))
  await page.route('**/challenges/*', (route) => route.fulfill({ json: { data: challenge } }))
  await page.goto('/learn/javascript-fundamentals/editor/align')
  await expect(page.locator('.cm-content')).toContainText('const c = 3')
  const offsets = await rowOffsets(page)
  for (const offset of offsets) expect(offset).toBeLessThanOrEqual(2)
})
