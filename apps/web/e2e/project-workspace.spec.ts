import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url))
const fixture = JSON.parse(execFileSync('pnpm', ['exec', 'tsx', 'scripts/e2e-project-fixture.ts', 'js-project-tip-calculator'], { cwd: repoRoot, encoding: 'utf8' })) as {
  project: {
    id: string
    references: Array<{ title: string; summary: string; relevance?: string }>
    solutionGuide: string[]
    solutionFileGuides: Array<{ path: string; summary: string }>
    milestones: Array<{ challengeId: string; title: string; hints: Array<{ level: number; message: string }> }>
  }
  challenges: Record<string, unknown>
  solutionFiles: Array<{ path: string; content: string }>
  finalFiles: Array<{ path: string; content: string }>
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

async function applyGuidedSolution(page: Page) {
  for (const file of fixture.finalFiles) {
    const step = page.locator('.project-solution-file').filter({ hasText: file.path })
    await step.locator('details > summary').click()
    await step.getByRole('button', { name: `Open ${file.path} in editor` }).click()
    await replaceEditor(page, file.content)
  }
}

test.describe('Projects V2 workspace', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => { window.open = () => null })
    await stubApi(page)
    await page.goto(`/projects/v2/${fixture.project.id}/workspace`)
    await expect(page.locator('.cm-content')).toBeVisible()
  })

  test('runs the multi-file app in an opaque preview and checks the whole project incrementally', async ({ page }) => {
    await page.getByRole('button', { name: 'Open Browser', exact: true }).click()
    const preview = page.frameLocator('.project-preview__frame')
    await expect(preview.locator('#tip-form')).toBeVisible()
    await expect(page.locator('.project-preview__frame')).toHaveAttribute('sandbox', 'allow-scripts allow-forms')

    await page.getByRole('button', { name: 'Submit', exact: true }).click()
    await expect(page.locator('.project-checks li.is-failed').first()).toBeVisible()
    await page.getByRole('button', { name: 'Close output' }).click()

    // Out-of-order implementation: implement tipBreakdown (and calculateTotal) while splitTotal remains stubbed.
    await replaceEditor(page, [
      'export function calculateTotal(bill, tipRate) { return bill + bill * tipRate; }',
      'export function validateTipInputs(bill, tipRate) { if (!Number.isFinite(bill) || bill < 0) return { ok: false, error: "invalid-bill" }; if (!Number.isFinite(tipRate) || tipRate < 0 || tipRate > 1) return { ok: false, error: "invalid-rate" }; return { ok: true }; }',
      'export function tipBreakdown(bill, tipRate) { const tip = bill * tipRate; return { tip, total: calculateTotal(bill, tipRate) }; }',
      'export function validatePeople() { return { ok: false, error: "invalid-people" }; }',
      'export function splitTotal() { return 0; }',
    ].join('\n'))
    await page.getByRole('button', { name: 'Submit', exact: true }).click()
    await expect(page.locator('.project-checks li.is-passed').first()).toBeVisible()
    await expect(page.locator('.project-checks li.is-failed').first()).toBeVisible()
    await expect(page.locator('.project-feedback')).toContainText('passing')
    await page.getByRole('button', { name: 'Close output' }).click()

    // Follow the per-file solution steps and verify the completed application.
    await page.getByRole('tab', { name: 'Solution', exact: true }).click()
    await applyGuidedSolution(page)
    await page.getByRole('button', { name: 'Submit', exact: true }).click()
    await expect(page.locator('.project-feedback.is-complete')).toBeVisible()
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

  test('manages files inline and keeps drafts across reloads', async ({ page }) => {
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

    await page.getByRole('tab', { name: 'Solution', exact: true }).click()
    await expect(page.locator('.project-solution-file')).toHaveCount(fixture.project.solutionFileGuides.length)
    await expect(page.getByRole('button', { name: 'Load solution', exact: true })).toHaveCount(0)
  })

  test('shows module syntax diagnostics with file and line', async ({ page }) => {
    await replaceEditor(page, 'export function calculateTotal(bill, tipRate) {\n  return bill +;\n}\n')
    await expect(page.locator('.project-diagnostic')).toContainText('/js/calc.js:2:')
  })

  test('project introduction page shows concise overview and enters workspace', async ({ page }) => {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport)
      await page.goto(`/projects/v2/${fixture.project.id}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('region', { name: 'What you will learn' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Start Project' })).toBeInViewport({ ratio: 1 })
      await expect(page.locator('.project-preview__frame')).toHaveCount(0)
      const overflow = await page.locator('.project-intro-page').evaluate((el) => el.scrollWidth > el.clientWidth)
      expect(overflow).toBe(false)
    }
    await page.getByRole('link', { name: 'Start Project' }).click()
    await expect(page.locator('.project-guide')).toBeVisible()
    await page.getByRole('tab', { name: 'Code', exact: true }).click()
    await expect(page.locator('.cm-content')).toBeVisible()
  })

  test('guide tabs show project references, all milestone hints, and the worked walkthrough', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.locator('.project-inline-file', { hasText: /calculateTotal/ }).first().click()
    await expect(page.locator('.cm-content')).toBeFocused()

    await expect(page.getByRole('tablist', { name: 'Project guide sections' }).getByRole('tab')).toHaveText(['Problem', 'Hints', 'Solution', 'Community'])
    await page.getByRole('tab', { name: 'Hints', exact: true }).click()
    await expect(page.locator('.project-reference-list .reference-item')).toHaveCount(fixture.project.references.length)
    await expect(page.locator('.project-reference-list')).toContainText(fixture.project.references[0]!.title)
    await page.locator('.project-reference-list .project-inline-file').first().click()
    await expect(page.locator('.cm-content')).toBeFocused()

    const referenceBox = await page.locator('.project-reference-list').boundingBox()
    const hintsBox = await page.locator('.project-hints').boundingBox()
    expect(hintsBox!.y).toBeGreaterThan(referenceBox!.y + referenceBox!.height)
    await expect(page.locator('.project-hint-group')).toHaveCount(fixture.project.milestones.length)
    await expect(page.locator('.project-hint')).toHaveCount(fixture.project.milestones.reduce((count, item) => count + item.hints.length, 0))

    await page.getByRole('tab', { name: 'Solution', exact: true }).click()
    await expect(page.locator('.project-solution-overview')).toContainText('The solution validates the bill, tip rate, and group size')
    await expect(page.locator('.project-solution-file')).toHaveCount(fixture.finalFiles.length)
    await expect(page.locator('.project-solution-file__summary')).toHaveCount(fixture.project.solutionFileGuides.length)
    await expect(page.getByRole('button', { name: 'Load solution', exact: true })).toHaveCount(0)

    for (const file of fixture.finalFiles) {
      const step = page.locator('.project-solution-file').filter({
        has: page.locator('details > summary', { hasText: file.path }),
      })
      await step.locator('details > summary').click()
      await step.getByRole('button', { name: `Open ${file.path} in editor` }).click()
      await expect(page.locator('.project-editor-path')).toHaveText(file.path)
      await replaceEditor(page, file.content)
    }
  })

  test('project guide tabs follow the shared keyboard pattern', async ({ page }) => {
    const problemTab = page.getByRole('tab', { name: 'Problem', exact: true })
    await problemTab.focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('tab', { name: 'Hints', exact: true })).toHaveAttribute('aria-selected', 'true')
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

test('instruction links and all project hints remain usable on phone', async ({ page }) => {
  await stubApi(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/projects/v2/${fixture.project.id}/workspace`)
  await page.getByRole('tab', { name: 'Guide', exact: true }).click()
  await page.locator('.project-inline-file').first().click()
  await expect(page.locator('.cm-content')).toBeVisible()
  await expect(page.locator('.cm-content')).toBeFocused()
  await page.getByRole('tab', { name: 'Guide', exact: true }).click()
  await page.getByRole('tab', { name: 'Hints', exact: true }).click()
  await expect(page.locator('.project-hint-group')).toHaveCount(fixture.project.milestones.length)
  await expect(page.locator('.project-hint')).toHaveCount(fixture.project.milestones.reduce((count, item) => count + item.hints.length, 0))
})

test('failed checks surface over a stable layout and preview auto-updates on edits', async ({ page }) => {
  await page.addInitScript(() => { window.open = () => null })
  await stubApi(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/projects/v2/${fixture.project.id}/workspace`)
  const editor = page.locator('.is-editor')
  const before = await editor.boundingBox()
  await page.getByRole('button', { name: 'Submit', exact: true }).click()
  await expect(page.locator('.project-checks li.is-failed').first()).toBeVisible()
  expect(await editor.boundingBox()).toEqual(before)
  await page.locator('#project-output-results').focus()
  await expect(page.locator('#project-output-results')).toBeFocused()
  await page.getByRole('button', { name: 'Close output' }).click()
  await expect(page.getByRole('button', { name: /Results · \d+ failed/ })).toBeVisible()
  await page.getByRole('button', { name: 'Open Browser', exact: true }).click()
  await replaceEditor(page, 'export function calculateTotal() { return 42; }')
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(page.locator('.project-preview__status')).toHaveText('Up to date')
})

test('visual controls preserve editor selection, undo, draft and preview without requests', async ({ page }) => {
  await page.addInitScript(() => { window.open = () => null })
  await stubApi(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/projects/v2/${fixture.project.id}/workspace`)
  await page.getByRole('button', { name: 'Open Browser', exact: true }).click()
  await expect(page.locator('.project-preview__status')).toHaveText('Up to date')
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
    localStorage.setItem('code-trainer:projects-ux:v2', '{broken json')
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/projects/v2/${fixture.project.id}/workspace`)
  await expect(page.locator('.project-workspace-page')).toHaveAttribute('data-layout', 'wide')
  await page.evaluate(() => { document.documentElement.style.setProperty('--screen-width', '60%') })
  expect(await page.evaluate(() => localStorage.getItem('code-trainer:pane:project-preview'))).toBe('800')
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
    for (const name of ['Run', 'Submit']) {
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
  await page.addInitScript(() => { window.open = () => null })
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
  await expect(page.locator('.project-editor-tab.is-active')).toHaveText('index.html')
  await expect(page.locator('.project-editor-tab')).toHaveCount(1)
  await page.getByRole('button', { name: 'Open Browser', exact: true }).click()
  await page.getByRole('button', { name: 'Hide Browser', exact: true }).click()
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
