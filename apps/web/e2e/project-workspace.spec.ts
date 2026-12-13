import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url))
const fixture = JSON.parse(execFileSync('pnpm', ['exec', 'tsx', 'scripts/e2e-project-fixture.ts', 'js-project-tip-calculator'], { cwd: repoRoot, encoding: 'utf8' })) as {
  project: { id: string; milestones: Array<{ challengeId: string }> }
  challenges: Record<string, unknown>
  solutionFiles: Array<{ path: string; content: string }>
}

async function stubApi(page: Page) {
  await page.route('**/auth/me', (route) => route.fulfill({ status: 401, body: '{}' }))
  await page.route('**/telemetry**', (route) => route.fulfill({ status: 204, body: '' }))
  await page.route(`**/projects/${fixture.project.id}`, (route) => route.fulfill({ json: { data: fixture.project } }))
  await page.route('**/challenges/*', (route) => {
    const id = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop() ?? '')
    const challenge = fixture.challenges[id]
    return challenge ? route.fulfill({ json: { data: challenge } }) : route.fulfill({ status: 404, json: { error: 'missing' } })
  })
}

async function replaceEditor(page: Page, content: string) {
  await page.locator('.cm-content').click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(content)
}

test.describe('Projects V2 workspace', () => {
  test.beforeEach(async ({ page }) => {
    await stubApi(page)
    await page.goto(`/projects/v2/${fixture.project.id}`)
    await expect(page.locator('.cm-content')).toBeVisible()
  })

  test('runs the multi-file app in an opaque preview and checks the whole project', async ({ page }) => {
    const preview = page.frameLocator('.project-preview__frame')
    await expect(preview.locator('#tip-form')).toBeVisible()
    await expect(page.locator('.project-preview__frame')).toHaveAttribute('sandbox', 'allow-scripts allow-forms')

    await page.getByRole('button', { name: 'Submit', exact: true }).click()
    await expect(page.locator('.project-checks li.is-failed').first()).toBeVisible()

    await page.getByRole('button', { name: 'Close output' }).click()
    const solution = fixture.solutionFiles.find((file) => file.path === '/js/calc.js')!
    await replaceEditor(page, solution.content)
    await page.getByRole('button', { name: 'Submit', exact: true }).click()
    await expect(page.locator('.project-feedback.is-complete')).toBeVisible()
    await expect(page.locator('.project-step.is-done')).toHaveCount(1)
    await page.getByRole('button', { name: 'Next milestone' }).click()
    await expect(page.locator('.project-guide__title').first()).toHaveText('Validate the Inputs')
  })

  test('learner code cannot reach the application shell and console output is relayed', async ({ page }) => {
    await page.getByRole('button', { name: 'Files', exact: true }).click()
    await page.locator('.project-tree__open', { hasText: 'main.js' }).click()
    await page.getByRole('button', { name: 'Close files', exact: true }).click()
    await replaceEditor(page, [
      "console.log('hello from the app');",
      'try { console.log(String(parent.document.cookie)); } catch (error) { console.warn("blocked:" + error.name); }',
      'try { localStorage.setItem("k", "v"); console.log("storage shim " + localStorage.getItem("k")); } catch (error) { console.warn("storage " + error.name); }',
    ].join('\n'))
    await page.getByRole('button', { name: 'Run', exact: true }).click()
    await page.getByRole('button', { name: /^Console \(/ }).click()
    const consoleBody = page.locator('.project-console__body')
    await expect(consoleBody).toContainText('hello from the app')
    await expect(consoleBody).toContainText('blocked:SecurityError')
    await expect(consoleBody).toContainText('storage shim v')
  })

  test('manages files inline and keeps drafts across reloads with reset and restore', async ({ page }) => {
    await page.getByRole('button', { name: 'Files', exact: true }).click()
    await page.getByRole('button', { name: 'New file', exact: true }).click()
    await page.getByLabel('New path').fill('/js/helpers.js')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.locator('.project-editor-tab.is-active')).toContainText('helpers.js')

    // Row actions appear on hover or keyboard focus, like a desktop file tree.
    await page.locator('.project-tree__row', { hasText: 'helpers.js' }).hover()
    await page.getByRole('button', { name: 'Rename /js/helpers.js' }).click()
    await page.getByLabel('Rename /js/helpers.js').fill('/js/util.js')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.locator('.project-tree__name', { hasText: 'util.js' })).toBeVisible()

    await page.getByRole('button', { name: 'New file', exact: true }).click()
    await page.getByLabel('New path').fill('/__checks__/evil.js')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.locator('.project-tree__error')).toContainText('reserved')
    await page.getByRole('button', { name: 'Cancel' }).click()

    await page.reload()
    await page.getByRole('button', { name: 'Files', exact: true }).click()
    await expect(page.locator('.project-tree__name', { hasText: 'util.js' })).toBeVisible()

    await page.getByRole('button', { name: 'Reset project' }).click()
    await page.getByRole('alertdialog', { name: 'Reset project?' }).getByRole('button', { name: 'Reset' }).click()
    await expect(page.locator('.project-tree__name', { hasText: 'util.js' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Restore previous' }).click()
    await expect(page.locator('.project-tree__name', { hasText: 'util.js' })).toBeVisible()
  })

  test('shows module syntax diagnostics with file and line', async ({ page }) => {
    await replaceEditor(page, 'export function calculateTotal(bill, tipRate) {\n  return bill +;\n}\n')
    await expect(page.locator('.project-diagnostic')).toContainText('/js/calc.js:2:')
  })
})

test('file actions are reachable by keyboard without taking space from file names', async ({ page }) => {
  await stubApi(page)
  await page.goto(`/projects/v2/${fixture.project.id}`)
  await page.getByRole('button', { name: 'Files', exact: true }).click()
  const row = page.locator('.project-tree__row', { hasText: 'calc.js' })
  const name = row.locator('.project-tree__name')
  expect(await name.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  const rename = page.getByRole('button', { name: 'Rename /js/calc.js' })
  const actions = row.locator('.project-tree__actions')
  await expect(actions).toHaveCSS('opacity', '0')
  await rename.focus()
  await expect(actions).toHaveCSS('opacity', '1')
})

test('fresh deep links open milestone files, while returning drafts keep learner tabs', async ({ page }) => {
  await stubApi(page)
  await page.goto(`/projects/v2/${fixture.project.id}?milestone=4`)
  await expect(page.locator('.project-editor-tab.is-active')).toContainText('receipt.js')
  await expect(page.locator('.project-editor-tab')).toHaveCount(2)
  await page.getByRole('button', { name: 'Files', exact: true }).click()
  await page.locator('.project-tree__open', { hasText: 'index.html' }).click()
  await page.reload()
  await expect(page.locator('.project-editor-tab.is-active')).toContainText('index.html')
  await expect(page.locator('.project-editor-tab')).toHaveCount(3)
})

test('instruction links open files on phone and hints require explicit requests', async ({ page }) => {
  await stubApi(page)
  let requests = 0
  await page.route('**/assistant/hint', async (route) => {
    requests++
    const body = route.request().postDataJSON() as { previousHintLevel: number; userRequestedReveal: boolean }
    const level = body.previousHintLevel + 1
    if (level === 4) expect(body.userRequestedReveal).toBe(true)
    await route.fulfill({ json: { data: { level, message: level === 4 ? 'Worked solution\n\nExample solution and explanation.' : `Hint ${level}: inspect \`js/calc.js\`.` } } })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/projects/v2/${fixture.project.id}`)
  await page.getByRole('tab', { name: 'Guide', exact: true }).click()
  await page.locator('.project-inline-file').first().click()
  await expect(page.locator('.cm-content')).toBeVisible()
  await expect(page.locator('.cm-content')).toBeFocused()
  await page.getByRole('tab', { name: 'Guide', exact: true }).click()
  await page.getByRole('tab', { name: 'Hints & solution' }).click()
  expect(requests).toBe(0)
  await page.getByRole('button', { name: 'Show first hint' }).click()
  await expect(page.locator('.project-hint')).toHaveCount(1)
  for (let count = 2; count <= 3; count++) {
    await page.getByRole('button', { name: 'Next hint', exact: true }).click()
    await expect(page.locator('.project-hint')).toHaveCount(count)
  }
  await page.getByRole('button', { name: 'Show worked solution' }).click()
  expect(requests).toBe(3)
  await page.getByRole('button', { name: 'Show it', exact: true }).click()
  await expect(page.locator('.project-hint__solution')).toContainText('Example solution and explanation.')
  expect(requests).toBe(4)
})

test('failed checks surface over a stable layout and preview reports unrun edits', async ({ page }) => {
  await stubApi(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/projects/v2/${fixture.project.id}`)
  await page.getByRole('checkbox', { name: 'Auto-refresh' }).uncheck()
  const editor = page.locator('.is-editor')
  const before = await editor.boundingBox()
  await page.getByRole('tab', { name: 'Hints & solution' }).click()
  await page.getByRole('button', { name: 'Submit', exact: true }).click()
  await expect(page.locator('.project-checks li.is-failed').first()).toBeVisible()
  expect(await editor.boundingBox()).toEqual(before)
  await expect(page.getByRole('tab', { name: 'Hints & solution' })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('button', { name: 'Close output' }).click()
  await expect(page.getByRole('button', { name: /Results · \d+ failed/ })).toBeVisible()
  await replaceEditor(page, 'export function calculateTotal() { return 42; }')
  await expect(page.locator('.project-preview__status')).toHaveText('Changes not run')
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(page.locator('.project-preview__status')).toHaveText('Up to date')
})
