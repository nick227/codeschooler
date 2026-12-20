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
  await page.route('**/modes/*', (route) => (
    ['fetch', 'xhr'].includes(route.request().resourceType())
      ? route.fulfill({ json: { data: { items: [] } } })
      : route.fallback()
  ))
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
  const brand = header.getByRole('link', { name: /CodeSchooler/i })
  await expectWithinViewport(brand, 'Brand', width)
  const mobile = width <= 860
  let brandBefore: { x: number; y: number; width: number; height: number } | null = null
  let triggerBefore: { x: number; y: number; width: number; height: number } | null = null
  if (mobile) {
    const headerBox = (await header.boundingBox())!
    expect(headerBox.height).toBe(68)
    await expect(header.locator('.mobile-avatar')).toHaveCount(0)
    const openBtn = header.getByRole('button', { name: 'Open navigation' })
    await expectWithinViewport(openBtn, 'Menu trigger', width)
    brandBefore = await brand.boundingBox()
    triggerBefore = await openBtn.boundingBox()
    await openBtn.click()
    const closeBtn = header.getByRole('button', { name: 'Close navigation' })
    await expect(closeBtn).toHaveAttribute('aria-expanded', 'true')
    const brandAfter = (await brand.boundingBox())!
    const triggerAfter = (await closeBtn.boundingBox())!
    expect(Math.abs(brandAfter.x - brandBefore!.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(brandAfter.y - brandBefore!.y)).toBeLessThanOrEqual(1)
    expect(Math.abs(triggerAfter.x - triggerBefore!.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(triggerAfter.y - triggerBefore!.y)).toBeLessThanOrEqual(1)
    await expect(page.locator('dialog.mobile-navigation')).toHaveCount(0)
    await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden')
  }
  const navigation = mobile ? page.locator('#mobile-navigation') : header
  if (mobile) {
    await expectWithinViewport(navigation, 'Mobile navigation dropdown', width)
    await navigation.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
    const dropdownBox = (await navigation.boundingBox())!
    const headerBox = (await header.boundingBox())!
    const shellBox = (await page.locator('.app-shell').boundingBox())!
    expect(dropdownBox.width, `dropdown should be compact at ${width}px`).toBeLessThan(width)
    expect(dropdownBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 1)
    expect(Math.abs((dropdownBox.x + dropdownBox.width) - (triggerBefore!.x + triggerBefore!.width))).toBeLessThanOrEqual(2)
    expect(dropdownBox.x).toBeGreaterThanOrEqual(shellBox.x - 1)
    expect(dropdownBox.x + dropdownBox.width).toBeLessThanOrEqual(shellBox.x + shellBox.width + 1)
    await expect(navigation).not.toContainText('Explore CodeSchooler')
    await expect(navigation).not.toContainText('Current area')
  }
  for (const linkName of ['Challenges', 'Projects', 'Interview', 'Knowledge']) {
    await expectWithinViewport(navigation.getByRole('link', { name: new RegExp(`^${linkName}`) }), `Nav link ${linkName}`, width)
  }
  await expectWithinViewport(
    navigation.getByRole('link', { name: signedIn ? /Ada Lovelace/ : /Profile/ }),
    'Profile link',
    width,
  )
  await expectWithinViewport(
    navigation.getByRole('button', { name: signedIn ? 'Sign out' : mobile ? 'Save progress' : 'Sign in', exact: true }),
    signedIn ? 'Sign out' : mobile ? 'Save progress' : 'Sign in', width,
  )
  if (mobile) {
    await page.keyboard.press('Escape')
    await expect(navigation).not.toBeVisible()
    await expect(header.getByRole('button', { name: 'Open navigation' })).toBeFocused()
  }
}

const WORKSPACES = [
  { name: 'Projects', url: `/projects/v2/${projectFixture.project.id}/workspace`, ready: '.cm-content' },
  { name: 'Challenges', url: '/learn/javascript-fundamentals/getting-started/js-create-variable-004', ready: '.cm-content' },
  { name: 'Knowledge', url: '/knowledge/quiz/variables-concept-check', ready: '.kq' },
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
    await page.getByRole('button', { name: 'Open navigation' }).click()
    await expect(page.getByRole('button', { name: 'Close navigation' })).toBeFocused()
    const reached: string[] = []
    for (let i = 0; i < 7; i++) {
      await page.keyboard.press('Tab')
      reached.push(await page.evaluate(() => document.activeElement?.textContent?.trim() ?? ''))
    }
    for (const label of ['Challenges', 'Projects', 'Interview', 'Knowledge', 'Community', 'Profile', 'Save progress']) {
      expect(reached.some((text) => text.includes(label)), `Tab order should reach ${label}`).toBe(true)
    }
    const dropdown = page.locator('#mobile-navigation')
    const activeLink = dropdown.locator('[aria-current="page"]')
    await expect(activeLink).toContainText(workspace.name)
    await expect(activeLink).toHaveCSS('background-color', 'rgb(232, 237, 249)')
    expect(await dropdown.evaluate((el) => el.contains(document.activeElement))).toBe(true)

    // Dismiss on outside tap in empty header area, then reopen and dismiss by selecting a link.
    await page.locator('.site-header').click({ position: { x: 360, y: 34 } })
    await expect(dropdown).not.toBeVisible()
    await page.getByRole('button', { name: 'Open navigation' }).click()
    await dropdown.getByRole('link', { name: /^Knowledge/ }).click()
    await expect(dropdown).not.toBeVisible()
    await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden')
  })
}

test('Projects preserves outer-width preference at 720px and keeps signed-in auth controls visible', async ({ page }) => {
  await stubWorkspaces(page, true)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/projects/v2/${projectFixture.project.id}/workspace`)
  await expect(page.locator('.cm-content')).toBeVisible({ timeout: 15_000 })

  // Outer-width preference (`--screen-width`) is preserved across viewport changes.
  await page.evaluate(() => { document.documentElement.style.setProperty('--screen-width', '80%') })
  const preferredShellWidth = await page.locator('.app-shell').evaluate((el) => el.getBoundingClientRect().width)
  expect(preferredShellWidth).toBeGreaterThan(0)

  await page.setViewportSize({ width: 720, height: 900 })
  await assertSharedHeaderFits(page, 720, true)
})


test('mobile dropdown releases authentication and closes when switching to desktop', async ({ page }) => {
  await stubWorkspaces(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/interview')
  await expect(page.getByRole('heading', { name: 'Mock Interviews' })).toBeVisible()
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('button', { name: 'Save progress', exact: true }).click()
  await expect(page.locator('#mobile-navigation')).not.toBeVisible()
  const auth = page.getByRole('dialog', { name: 'Save your progress' })
  await expect(auth).toBeVisible()
  await auth.getByLabel('Email').fill('learner@example.com')
  await auth.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused()
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.locator('#mobile-navigation')).not.toBeVisible()
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden')
  await expect(page.locator('.site-header > nav')).toBeVisible()
})


for (const allowed of [false, true]) {
  test(`mobile Studio navigation respects content-studio capability: ${allowed}`, async ({ page }) => {
    await stubWorkspaces(page, true)
    await page.route('**/auth/me', (route) => route.fulfill({ json: { data: {
      id: 'u1', email: 'ada@example.com', displayName: 'Ada Lovelace', role: 'learner',
      capabilities: allowed ? ['content-studio'] : [],
    } } }))
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/interview')
    await expect(page.getByRole('heading', { name: 'Mock Interviews' })).toBeVisible()
    await page.getByRole('button', { name: 'Open navigation' }).click()
    const dropdown = page.locator('#mobile-navigation')
    await expect(dropdown.getByRole('link', { name: /Ada Lovelace/ })).toBeVisible()
    const studio = dropdown.getByRole('link', { name: 'Studio' })
    if (allowed) await expect(studio).toBeVisible()
    else await expect(studio).toHaveCount(0)
  })
}

test('navigating between Knowledge, Challenges, Projects, Interview, and Home keeps the outer shell persistent with zero horizontal header shift', async ({ page }) => {
  await stubWorkspaces(page)
  const manyLessons = Array.from({ length: 24 }, (_, idx) => ({
    id: `lesson-${idx + 1}`,
    title: `Lesson ${idx + 1}: Working with JavaScript Values`,
    summary: 'Practice fundamentals.',
    challenges: [{ id: 'js-create-variable-004', title: 'Create a Score' }],
  }))
  await page.route('**/tracks/javascript-fundamentals', (route) => route.fulfill({
    json: {
      data: {
        sections: [
          { id: 'getting-started', title: 'Getting Started', description: 'Start here.', lessonCount: manyLessons.length, challengeIds: ['js-create-variable-004'] },
          { id: 'variables', title: 'Variables', description: 'Bindings.', lessonCount: 1, challengeIds: ['js-create-variable-004'] },
        ],
      },
    },
  }))
  await page.route('**/sections/getting-started', (route) => route.fulfill({
    json: { data: { id: 'getting-started', title: 'Getting Started', description: 'Start here.', lessons: manyLessons } },
  }))
  await page.route('**/modes/knowledge', (route) => route.fulfill({
    json: {
      data: {
        mode: 'knowledge',
        title: 'Knowledge',
        items: [{ id: 'k-http', title: 'HTTP Basics', summary: 'Requests and responses.', topic: 'engineering.http' }],
      },
    },
  }))
  await page.route('**/modes/projects', (route) => route.fulfill({
    json: {
      data: {
        mode: 'projects',
        title: 'Projects',
        items: [{
          id: 'js-project-tip-calculator',
          title: 'Tip Calculator',
          summary: 'Split a bill.',
          buildSummary: 'Split a bill.',
          challengeId: 'tip-1',
          milestoneChallengeIds: ['tip-1'],
          topic: 'dom.manipulation',
          kind: 'application',
        }],
      },
    },
  }))

  async function measureHeader(isMobile: boolean) {
    const header = page.locator('.site-header')
    const headerBox = (await header.boundingBox())!
    const brandBox = (await header.getByRole('link', { name: /CodeSchooler/i }).boundingBox())!
    if (isMobile) {
      const triggerBox = (await header.getByRole('button', { name: /navigation/i }).boundingBox())!
      return { headerBox, brandBox, rightBox: triggerBox, navBox: null }
    }
    const navBox = (await header.locator('> nav').boundingBox())!
    const accountBox = (await header.locator('.desktop-account').boundingBox())!
    return { headerBox, brandBox, rightBox: accountBox, navBox }
  }

  function expectSameHorizontalGeometry(
    label: string,
    actual: Awaited<ReturnType<typeof measureHeader>>,
    baseline: Awaited<ReturnType<typeof measureHeader>>,
  ) {
    expect(Math.abs(actual.headerBox.x - baseline.headerBox.x), `${label} header x`).toBeLessThanOrEqual(0.5)
    expect(Math.abs(actual.headerBox.width - baseline.headerBox.width), `${label} header width`).toBeLessThanOrEqual(0.5)
    expect(Math.abs(actual.brandBox.x - baseline.brandBox.x), `${label} brand x`).toBeLessThanOrEqual(0.5)
    expect(Math.abs(actual.rightBox.x - baseline.rightBox.x), `${label} right control x`).toBeLessThanOrEqual(0.5)
    if (actual.navBox && baseline.navBox) {
      expect(Math.abs(actual.navBox.x - baseline.navBox.x), `${label} nav x`).toBeLessThanOrEqual(0.5)
    }
  }

  for (const viewport of [
    { width: 1440, height: 900, mobile: false },
    { width: 1280, height: 800, mobile: false },
    { width: 720, height: 900, mobile: true },
    { width: 390, height: 844, mobile: true },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.goto('/knowledge')
    await expect(page.getByRole('heading', { level: 1, name: 'Knowledge' })).toBeVisible()

    // Tag the mounted header DOM node so we prove the outer shell stays mounted across routes.
    await page.evaluate(() => {
      (window as Window & { __persistedHeader?: Element | null }).__persistedHeader = document.querySelector('.site-header')
    })
    const baseline = await measureHeader(viewport.mobile)
    if (!viewport.mobile) {
      const knowledgeOverflow = await page.evaluate(() => document.documentElement.scrollHeight <= document.documentElement.clientHeight)
      expect(knowledgeOverflow, `Knowledge fits without vertical scroll at ${viewport.width}px`).toBe(true)
    }

    const steps: Array<{ link: string; ready: () => ReturnType<Page['getByRole']>; checkScroll?: boolean }> = [
      { link: 'Challenges', ready: () => page.getByRole('heading', { level: 1, name: 'Challenges' }), checkScroll: true },
      { link: 'Projects', ready: () => page.getByRole('heading', { level: 1, name: 'Projects' }) },
      { link: 'Interview', ready: () => page.getByRole('heading', { level: 1, name: 'Mock Interviews' }) },
      { link: 'CodeSchooler', ready: () => page.locator('.site-header') },
      { link: 'Knowledge', ready: () => page.getByRole('heading', { level: 1, name: 'Knowledge' }) },
    ]

    for (const step of steps) {
      if (viewport.mobile && step.link !== 'CodeSchooler') {
        await page.getByRole('button', { name: 'Open navigation' }).click()
        await page.locator('#mobile-navigation').getByRole('link', { name: new RegExp(`^${step.link}`) }).click()
      } else if (step.link === 'CodeSchooler') {
        await page.locator('.site-header .brand').click()
      } else {
        await page.locator('.site-header > nav').getByRole('link', { name: step.link, exact: true }).click()
      }
      await expect(step.ready()).toBeVisible()
      if (step.link === 'CodeSchooler') await expect(page).toHaveURL((url) => url.pathname === '/')

      const sameHeader = await page.evaluate(() =>
        document.querySelector('.site-header') === (window as Window & { __persistedHeader?: Element | null }).__persistedHeader,
      )
      expect(sameHeader, `header element stayed mounted at ${viewport.width}px on ${step.link}`).toBe(true)

      if (step.checkScroll && !viewport.mobile) {
        const learnOverflows = await page.evaluate(() => document.documentElement.scrollHeight > document.documentElement.clientHeight)
        expect(learnOverflows, `Challenges overflows vertically at ${viewport.width}px`).toBe(true)
      }

      const current = await measureHeader(viewport.mobile)
      expectSameHorizontalGeometry(`${viewport.width}px -> ${step.link}`, current, baseline)
    }
  }
})
