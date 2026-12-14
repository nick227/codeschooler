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
    await page.goto(`/projects/v2/${fixture.project.id}/workspace`)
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
    await expect(page.getByRole('combobox', { name: 'Choose milestone' }).locator('option').first()).toContainText('✓')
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
    await consoleBody.focus()
    await expect(consoleBody).toBeFocused()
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
    await expect(page.getByRole('button', { name: 'Close files', exact: true })).toBeVisible()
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

  test('project introduction page shows working preview, architecture, and enters workspace', async ({ page }) => {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport)
      await page.goto(`/projects/v2/${fixture.project.id}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('region', { name: 'What you will build' })).toBeVisible()
      await expect(page.getByRole('region', { name: 'Application files' })).toBeVisible()
      await expect(page.getByRole('link', { name: /Start project/ })).toBeInViewport({ ratio: 1 })
      await expect(page.frameLocator('.project-intro-preview .project-preview__frame').locator('#tip-form')).toBeVisible()
      const overflow = await page.locator('.project-intro-page').evaluate((el) => el.scrollWidth > el.clientWidth)
      expect(overflow).toBe(false)
    }
    await page.getByRole('link', { name: /Start project/ }).click()
    await expect(page.locator('.project-guide')).toBeVisible()
    await page.getByRole('tab', { name: 'Code', exact: true }).click()
    await expect(page.locator('.cm-content')).toBeVisible()
    await page.getByRole('link', { name: '← Overview' }).click()
    await expect(page.getByRole('region', { name: 'Working application preview' })).toBeVisible()
  })

  test('solution comparison shows compact diff hunks without modifying draft and symbol links jump to editor', async ({ page }) => {
    await page.route('**/assistant/hint', async (route) => {
      await route.fulfill({
        json: {
          data: {
            level: 4,
            message: 'Worked solution\n\n```js /js/calc.js\nexport function calculateTotal(bill, tipRate) {\n  return bill + bill * tipRate;\n}\n```',
          },
        },
      })
    })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.locator('.project-inline-file', { hasText: /calculateTotal/ }).first().click()
    await expect(page.locator('.cm-content')).toBeFocused()
    await page.getByRole('tab', { name: 'Solution', exact: true }).click()
    await page.getByRole('button', { name: 'Compare with my draft' }).click()
    await expect(page.locator('.project-solution-diff')).toBeVisible()
    await expect(page.locator('.project-solution-diff__line.is-add').first()).toBeVisible()
  })
})

test('file actions are reachable by keyboard without taking space from file names', async ({ page }) => {
  await stubApi(page)
  await page.goto(`/projects/v2/${fixture.project.id}/workspace`)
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
  await page.goto(`/projects/v2/${fixture.project.id}/workspace`)
  await page.getByRole('tab', { name: 'Guide', exact: true }).click()
  await page.locator('.project-inline-file').first().click()
  await expect(page.locator('.cm-content')).toBeVisible()
  await expect(page.locator('.cm-content')).toBeFocused()
  await page.getByRole('tab', { name: 'Guide', exact: true }).click()
  await page.getByRole('tab', { name: 'Hints', exact: true }).click()
  expect(requests).toBe(0)
  await page.getByRole('button', { name: 'Show first hint' }).click()
  await expect(page.locator('.project-hint')).toHaveCount(1)
  for (let count = 2; count <= 3; count++) {
    await page.getByRole('button', { name: 'Next hint', exact: true }).click()
    await expect(page.locator('.project-hint')).toHaveCount(count)
  }
  await page.getByRole('tab', { name: 'Solution', exact: true }).click()
  await expect(page.locator('.project-hint__solution')).toContainText('Example solution and explanation.')
  expect(requests).toBe(4)
  await page.locator('.project-hint__solution').focus()
  await expect(page.locator('.project-hint__solution')).toBeFocused()
})

test('failed checks surface over a stable layout and preview reports unrun edits', async ({ page }) => {
  await stubApi(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/projects/v2/${fixture.project.id}/workspace`)
  await page.getByRole('checkbox', { name: 'Auto-refresh' }).uncheck()
  const editor = page.locator('.is-editor')
  const before = await editor.boundingBox()
  await page.getByRole('tab', { name: 'Hints', exact: true }).click()
  await page.getByRole('button', { name: 'Submit', exact: true }).click()
  await expect(page.locator('.project-checks li.is-failed').first()).toBeVisible()
  expect(await editor.boundingBox()).toEqual(before)
  await page.locator('#project-output-results').focus()
  await expect(page.locator('#project-output-results')).toBeFocused()
  await expect(page.getByRole('tab', { name: 'Hints', exact: true })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('button', { name: 'Close output' }).click()
  await expect(page.getByRole('button', { name: /Results · \d+ failed/ })).toBeVisible()
  await replaceEditor(page, 'export function calculateTotal() { return 42; }')
  await expect(page.locator('.project-preview__status')).toHaveText('Changes not run')
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(page.locator('.project-preview__status')).toHaveText('Up to date')
})

test('visual controls preserve editor selection, undo, draft and preview without requests', async ({ page }) => {
  await stubApi(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/projects/v2/${fixture.project.id}/workspace`)
  await expect(page.locator('.project-preview__status')).toHaveText('Up to date')
  await page.getByRole('checkbox', { name: 'Auto-refresh' }).uncheck()
  const original = await page.locator('.cm-content').innerText()
  await page.locator('.cm-content').click()
  await page.keyboard.press('ControlOrMeta+Home')
  await page.keyboard.insertText('// keep my edit\n')
  await page.keyboard.press('ArrowLeft')
  const selection = await page.locator('.cm-content').evaluate(() => ({ text: window.getSelection()?.anchorNode?.textContent, offset: window.getSelection()?.anchorOffset }))
  const draft = await page.evaluate((key) => localStorage.getItem(key), `code-trainer:project-draft:v1:${fixture.project.id}`)
  await page.frameLocator('.project-preview__frame').locator('#bill').fill('73')
  await page.locator('.cm-content').evaluate((element) => { element.dataset.identity = 'original-editor' })
  await page.locator('.project-preview__frame').evaluate((element) => { element.dataset.identity = 'original-preview' })
  const requests: string[] = []
  page.on('request', (request) => { if (/\/(auth|projects|challenges|project-drafts|assistant|attempts|progress|telemetry)(\/|\?|$)/.test(request.url())) requests.push(request.url()) })
  await page.getByRole('separator', { name: 'Resize guide', exact: true }).focus()
  await page.keyboard.press('ArrowRight')
  await page.getByRole('separator', { name: 'Resize preview', exact: true }).focus()
  await page.keyboard.press('ArrowLeft')
  await page.getByRole('tab', { name: 'Hints', exact: true }).click()
  await page.getByRole('tab', { name: 'Instructions', exact: true }).click()
  await page.getByRole('combobox', { name: 'Preview', exact: true }).selectOption('hidden')
  await expect(page.locator('.is-preview')).toBeHidden()
  await page.getByRole('combobox', { name: 'Preview', exact: true }).selectOption('full')
  await expect(page.locator('.project-workspace-page')).toHaveClass(/preview-full/)
  await page.getByRole('combobox', { name: 'Preview', exact: true }).selectOption('docked')
  await page.getByRole('button', { name: 'Help', exact: true }).click()
  await expect(page.locator('#project-workspace-help')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /^Console \(/ }).click()
  await page.getByRole('separator', { name: 'Resize output', exact: true }).focus()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /^Console \(/ })).toBeFocused()
  await page.getByRole('button', { name: 'Files', exact: true }).click()
  await page.getByRole('separator', { name: 'Resize files', exact: true }).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Files', exact: true })).toBeFocused()
  await expect(page.locator('.cm-content')).toHaveAttribute('data-identity', 'original-editor')
  await expect(page.locator('.project-preview__frame')).toHaveAttribute('data-identity', 'original-preview')
  await expect(page.frameLocator('.project-preview__frame').locator('#bill')).toHaveValue('73')
  expect(await page.evaluate((key) => localStorage.getItem(key), `code-trainer:project-draft:v1:${fixture.project.id}`)).toBe(draft)
  expect(requests).toEqual([])
  await page.locator('.cm-content').focus()
  expect(await page.locator('.cm-content').evaluate(() => ({ text: window.getSelection()?.anchorNode?.textContent, offset: window.getSelection()?.anchorOffset }))).toEqual(selection)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.locator('.cm-content')).toHaveText(original, { useInnerText: true })
})

test('outer width, saved sizes, panel preferences and keyboard navigation remain usable', async ({ page }) => {
  await stubApi(page)
  await page.addInitScript(() => {
    localStorage.setItem('code-trainer:pane:project-guide', '400')
    localStorage.setItem('code-trainer:pane:project-preview', '800')
    localStorage.setItem('code-trainer:projects-ux:v1', '{broken json')
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/projects/v2/${fixture.project.id}/workspace`)
  await expect(page.locator('.project-workspace-page')).toHaveAttribute('data-layout', 'split')
  await page.evaluate(() => { document.documentElement.style.setProperty('--screen-width', '60%') })
  expect(await page.evaluate(() => localStorage.getItem('code-trainer:pane:project-preview'))).toBe('800')
  await page.getByRole('tab', { name: 'Code', exact: true }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Preview', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.project-preview__frame')).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await page.getByRole('button', { name: 'Files', exact: true }).click()
  await page.getByRole('button', { name: 'New folder', exact: true }).click()
  await page.getByLabel('New path').fill('/helpers')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('.project-tree__name', { hasText: 'helpers' })).toBeVisible()
})

for (const width of [390, 720, 1024, 1280, 1440, 1920]) {
  test(`primary actions and file management fit at ${width}px`, async ({ page }) => {
    await stubApi(page)
    await page.setViewportSize({ width, height: width === 720 ? 450 : 844 })
    await page.goto(`/projects/v2/${fixture.project.id}/workspace`)
    for (const name of ['Run', 'Submit', 'Next milestone']) {
      const action = page.getByRole('button', { name, exact: true })
      await expect(action).toBeInViewport({ ratio: 1 })
    }
    if (width < 700) await page.getByRole('tab', { name: 'Code', exact: true }).click()
    await page.getByRole('button', { name: 'Files', exact: true }).click()
    await expect(page.getByRole('button', { name: 'New file', exact: true })).toBeVisible()
    const overflow = await page.locator('.project-workspace-page').evaluate((element) => element.scrollWidth > element.clientWidth || element.getBoundingClientRect().right > window.innerWidth)
    expect(overflow).toBe(false)
  })
}

test('account drafts retain their tabs and visual controls do not sync or submit', async ({ page }) => {
  await stubApi(page)
  const appFixture = fixture as unknown as { project: { id: string; revision: number; application: { files: Array<{ path: string; content: string }> } } }
  const snapshot = {
    schemaVersion: 1, projectId: fixture.project.id, contentRevision: appFixture.project.revision,
    files: appFixture.project.application.files, openPaths: ['/index.html'], activePath: '/index.html', updatedAt: '2026-12-13T12:00:00.000Z',
  }
  let draftWrites = 0
  let attempts = 0
  await page.route('**/auth/me', (route) => route.fulfill({ json: { data: { id: 'ux-learner', email: 'ux@example.test', displayName: 'Learner', role: 'learner' } } }))
  await page.route('**/progress', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/project-drafts/*', (route) => {
    if (route.request().method() === 'PUT') draftWrites++
    return route.fulfill({ json: { data: { snapshot, version: 3, updatedAt: snapshot.updatedAt } } })
  })
  await page.route('**/attempts', (route) => { attempts++; return route.fulfill({ status: 500, json: {} }) })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/projects/v2/${fixture.project.id}?milestone=4`)
  await expect(page.getByText('Saved to your account', { exact: true })).toBeVisible()
  await expect(page.locator('.project-editor-tab.is-active')).toHaveText('index.html')
  await expect(page.locator('.project-editor-tab')).toHaveCount(1)
  await page.getByRole('combobox', { name: 'Preview', exact: true }).selectOption('hidden')
  await page.getByRole('combobox', { name: 'Preview', exact: true }).selectOption('docked')
  await page.getByRole('button', { name: 'Files', exact: true }).click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /^Console \(/ }).click()
  await page.keyboard.press('Escape')
  // Exceed the existing 3-second draft debounce to catch accidental recorded snapshots.
  await page.waitForTimeout(3200)
  expect(draftWrites).toBe(0)
  expect(attempts).toBe(0)
  await page.reload()
  await expect(page.locator('.project-editor-tab.is-active')).toHaveText('index.html')
})
