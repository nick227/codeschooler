import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expect, test, type Locator, type Page } from '@playwright/test'

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url))
const projectFixture = JSON.parse(
  execFileSync('pnpm', ['exec', 'tsx', 'scripts/e2e-project-fixture.ts', 'js-project-tip-calculator'], { cwd: repoRoot, encoding: 'utf8' }),
) as {
  project: { id: string }
  challenges: Record<string, unknown>
}
const interviewFixture = JSON.parse(
  execFileSync('pnpm', ['exec', 'tsx', 'scripts/e2e-interview-fixture.ts', 'fixture', 'interview-frontend-javascript', 'mid', 'short', 'mock'], { cwd: repoRoot, encoding: 'utf8' }),
) as {
  catalog: unknown
  script: unknown
}

async function stubWorkspaces(page: Page, signedIn = false) {
  await page.route('**/auth/me', (route) => (
    signedIn
      ? route.fulfill({ json: { data: { id: 'u1', email: 'ada@example.com', displayName: 'Ada Lovelace', role: 'learner' } } })
      : route.fulfill({ status: 401, json: { error: 'Unauthorized' } })
  ))
  await page.route('**/telemetry**', (route) => (
    ['fetch', 'xhr'].includes(route.request().resourceType())
      ? route.fulfill({ status: 204, body: '' })
      : route.fallback()
  ))
  await page.route('**/modes/*', (route) => route.fulfill({ json: { data: { items: [] } } }))
  await page.route(`**/projects/${projectFixture.project.id}`, (route) => route.fulfill({ json: { data: projectFixture.project } }))
  await page.route('**/challenges/*', (route) => {
    const id = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop() ?? '')
    if (id === 'js-create-variable-004') {
      return route.fulfill({
        json: {
          data: {
            id: 'js-create-variable-004',
            revision: 1,
            language: 'javascript',
            title: 'Create a Score',
            instruction: 'Create a variable named score and give it the value 10.',
            starterCode: 'const score = 0',
            skills: ['javascript.variables'],
            references: [],
            guidance: 'guided',
            requiresRun: false,
            checks: [{ type: 'variableExists', name: 'score' }, { type: 'variableEquals', name: 'score', value: 10 }],
            reward: { xp: 20 },
            runtime: { environment: 'worker', timeoutMs: 2000, maxOutputBytes: 16384, capabilities: { network: false, storage: false, timers: false, dom: false } },
          },
        },
      })
    }
    const ch = projectFixture.challenges[id]
    return ch ? route.fulfill({ json: { data: ch } }) : route.fulfill({ status: 404, json: { error: 'missing' } })
  })
  await page.route('**/sections/getting-started', (route) => route.fulfill({
    json: {
      data: {
        id: 'getting-started',
        title: 'Getting Started',
        description: 'Start here.',
        lessons: [{ id: 'variables', title: 'Variables', summary: 'Store a value.', challenges: [{ id: 'js-create-variable-004', title: 'Create a Score' }] }],
      },
    },
  }))
  await page.route('**/quiz-sets/variables-concept-check', (route) => route.fulfill({
    json: {
      data: {
        id: 'variables-concept-check',
        revision: 1,
        title: 'Variables Concept Check',
        description: 'Check your understanding.',
        purpose: 'concept-check',
        questions: [{
          id: 'q1',
          revision: 1,
          type: 'multiple-choice',
          prompt: 'What value is stored?',
          skills: ['javascript.variables'],
          options: [{ id: 'eight', label: '8' }, { id: 'six', label: '6' }],
        }],
      },
    },
  }))
  await page.route('**/interview/catalog', (route) => route.fulfill({ json: { data: interviewFixture.catalog } }))
  await page.route('**/interview/plans', (route) => route.fulfill({ status: 201, json: { data: interviewFixture.script } }))
}

async function expectWithinViewport(locator: Locator, label: string, width: number) {
  await expect(locator, `${label} should be visible`).toBeVisible()
  const box = await locator.boundingBox()
  expect(box, `${label} bounding box`).not.toBeNull()
  expect(box!.width, `${label} width`).toBeGreaterThan(0)
  expect(box!.x, `${label} left bound at ${width}px`).toBeGreaterThanOrEqual(-1)
  expect(box!.x + box!.width, `${label} right bound at ${width}px`).toBeLessThanOrEqual(width + 1)
}

async function assertSharedHeaderFits(page: Page, width: number, signedIn = false) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  expect(overflow.scrollWidth, `no horizontal page overflow at ${width}px`).toBeLessThanOrEqual(overflow.clientWidth)

  const header = page.locator('.site-header')
  await expectWithinViewport(header.getByRole('link', { name: /Code Trainer/i }), 'Brand', width)
  for (const linkName of ['Learn', 'Projects', 'Interview', 'Knowledge']) {
    await expectWithinViewport(header.getByRole('link', { name: linkName, exact: true }), `Nav link ${linkName}`, width)
  }
  await expectWithinViewport(header.getByRole('link', { name: /Profile|Ada Lovelace/ }), 'Profile link', width)
  await expectWithinViewport(
    header.getByRole('button', { name: signedIn ? 'Sign out' : 'Save progress', exact: true }),
    signedIn ? 'Sign out' : 'Save progress',
    width,
  )
}

const WORKSPACES = [
  { name: 'Projects', url: `/projects/v2/${projectFixture.project.id}`, ready: '.cm-content' },
  { name: 'Learn', url: '/learn/javascript-fundamentals/getting-started/js-create-variable-004', ready: '.cm-content' },
  { name: 'Knowledge', url: '/knowledge/quiz/variables-concept-check', ready: 'button:has-text("Check answers")' },
  { name: 'Interview', url: '/interview', ready: '.interview-catalog, .catalog-layout' },
]

for (const workspace of WORKSPACES) {
  test(`${workspace.name} header navigation and auth actions fit at 720px, 390px and 320px without overflow`, async ({ page }) => {
    await stubWorkspaces(page)
    for (const viewport of [{ width: 720, height: 900 }, { width: 390, height: 844 }, { width: 320, height: 640 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(viewport)
      if (viewport.width === 720) {
        await page.goto(workspace.url)
        await expect(page.locator(workspace.ready).first()).toBeVisible({ timeout: 15_000 })
      }
      await assertSharedHeaderFits(page, viewport.width)
    }

    await page.setViewportSize({ width: 720, height: 900 })
    const brand = page.locator('.site-header .brand')
    await brand.focus()
    const reached: string[] = []
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab')
      reached.push(await page.evaluate(() => document.activeElement?.textContent?.trim() ?? ''))
    }
    for (const label of ['Learn', 'Projects', 'Interview', 'Knowledge', 'Save progress']) {
      expect(reached.some((text) => text.includes(label)), `Tab order should reach ${label}`).toBe(true)
    }
  })
}

test('Projects preserves outer-width preference at 720px and keeps signed-in auth controls visible', async ({ page }) => {
  await stubWorkspaces(page, true)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/projects/v2/${projectFixture.project.id}`)
  await expect(page.locator('.cm-content')).toBeVisible({ timeout: 15_000 })

  // Outer-width preference (`--screen-width`) stays distinct from the expanded workspace modal.
  await page.evaluate(() => { document.documentElement.style.setProperty('--screen-width', '80%') })
  const preferredShellWidth = await page.locator('.app-shell').evaluate((el) => el.getBoundingClientRect().width)

  await page.getByRole('button', { name: 'Expand workspace', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Exit expanded workspace', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  expect(await page.locator('.app-shell').evaluate((el) => el.getBoundingClientRect().width)).toBe(preferredShellWidth)

  await page.setViewportSize({ width: 720, height: 900 })
  await assertSharedHeaderFits(page, 720, true)
})
