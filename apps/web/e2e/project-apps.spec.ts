import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expect, test, type FrameLocator, type Page } from '@playwright/test'

/**
 * Every application project, fully solved, running in the real opaque preview
 * iframe and driven like a learner would use it. Proves the browser behavior the
 * QuickJS minimal DOM can only approximate.
 */

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url))

interface Fixture {
  project: { id: string; revision: number; milestones: Array<{ challengeId: string; title: string; requirements: string[] }> }
  challenges: Record<string, unknown>
  finalFiles: Array<{ path: string; content: string }>
}

function loadFixture(projectId: string): Fixture {
  return JSON.parse(execFileSync('pnpm', ['exec', 'tsx', 'scripts/e2e-project-fixture.ts', projectId], { cwd: repoRoot, encoding: 'utf8' })) as Fixture
}

async function openSolved(page: Page, fixture: Fixture): Promise<FrameLocator> {
  await page.route('**/auth/me', (route) => route.fulfill({ status: 401, body: '{}' }))
  await page.route('**/telemetry**', (route) => route.fulfill({ status: 204, body: '' }))
  await page.route(`**/projects/${fixture.project.id}`, (route) => route.fulfill({ json: { data: fixture.project } }))
  await page.route('**/challenges/*', (route) => {
    const id = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop() ?? '')
    const challenge = fixture.challenges[id]
    return challenge ? route.fulfill({ json: { data: challenge } }) : route.fulfill({ status: 404, json: { error: 'missing' } })
  })
  const first = fixture.finalFiles[0]!.path
  const snapshot = {
    schemaVersion: 1,
    projectId: fixture.project.id,
    contentRevision: fixture.project.revision,
    files: fixture.finalFiles,
    openPaths: [first],
    activePath: first,
    updatedAt: '2026-12-01T00:00:00.000Z',
  }
  // Init scripts also run in the sandboxed preview frame, where storage is (correctly) blocked.
  await page.addInitScript(([key, value]) => {
    window.open = () => null
    if (window === window.top) localStorage.setItem(key, value)
  }, [`code-trainer:project-draft:v1:${fixture.project.id}`, JSON.stringify(snapshot)] as const)
  await page.goto(`/projects/v2/${fixture.project.id}/workspace`)
  await page.getByRole('button', { name: 'Open Browser', exact: true }).click()
  await expect(page.locator('.project-preview__status')).toHaveText('Up to date')
  return page.frameLocator('.project-preview__frame')
}

const scenarios: Array<{ id: string; run: (app: FrameLocator, page: Page) => Promise<void> }> = [
  {
    id: 'js-project-tip-calculator',
    run: async (app) => {
      await app.locator('#bill').fill('50')
      await app.locator('#tip-rate').selectOption('0.1')
      await app.locator('#people').fill('2')
      await expect(app.locator('#receipt')).toContainText('Total: $55.00')
      await expect(app.locator('#receipt')).toContainText('Each person: $27.50')
      await app.locator('#bill').fill('-1')
      await expect(app.locator('#error')).toBeVisible()
    },
  },
  {
    id: 'js-project-click-counter',
    run: async (app) => {
      await app.locator('#step').selectOption('5')
      await app.locator('#increment').click()
      await app.locator('#increment').click()
      await expect(app.locator('#count')).toHaveText('10')
      await app.locator('#reset').click()
      await expect(app.locator('#count')).toHaveText('0')
      await expect(app.locator('#reset')).toBeDisabled()
      await app.locator('#decrement').click()
      await expect(app.locator('#message')).toHaveText('Minimum is 0')
    },
  },
  {
    id: 'js-project-form-builder',
    run: async (app) => {
      await app.getByRole('button', { name: 'Sign up' }).click()
      await expect(app.locator('#form-feedback')).toContainText('Please fix: Name, Email, Password')
      await app.locator('#field-name').fill('Ada')
      await app.locator('#field-email').fill('ada@example.com')
      await app.locator('#field-password').fill('correct horse')
      await app.getByRole('button', { name: 'Sign up' }).click()
      await expect(app.locator('#form-feedback')).toHaveText('Thanks — your account is ready.')
      await expect(app.locator('#submitted-values')).toContainText('Password: ••••••••')
    },
  },
  {
    id: 'js-project-filtered-list',
    run: async (app) => {
      await expect(app.locator('#results li')).toHaveCount(8)
      await app.locator('#search').fill('engineer')
      await expect(app.locator('#result-count')).toHaveText('4 of 8 people')
      await app.locator('#active-only').check()
      await expect(app.locator('#result-count')).toHaveText('3 of 8 people')
      await app.locator('#search').fill('zz')
      await expect(app.locator('#empty')).toHaveText('No people match "zz".')
    },
  },
  {
    id: 'js-project-task-board',
    run: async (app) => {
      await app.locator('#task-title').fill('Write docs')
      await app.getByRole('button', { name: 'Add task' }).click()
      const todo = app.locator('section[data-status="todo"]')
      await expect(todo).toContainText('#4 Write docs')
      await app.getByRole('button', { name: 'Move "Write docs" to In progress' }).click()
      await expect(app.locator('section[data-status="doing"]')).toContainText('#4 Write docs')
      await app.getByRole('button', { name: 'Add task' }).click()
      await expect(app.locator('#task-error')).toBeVisible()
    },
  },
  {
    id: 'js-project-shopping-cart',
    run: async (app) => {
      await app.getByRole('button', { name: 'Add Green tea' }).click()
      await app.getByRole('button', { name: 'Add Green tea' }).click()
      await app.getByRole('button', { name: 'Add Coffee' }).click()
      await expect(app.locator('#cart-lines')).toContainText('2 × Green tea — $9.00')
      await expect(app.locator('#cart-total')).toHaveText('$12.75')
      await app.locator('#promo-code').fill('save10')
      await app.getByRole('button', { name: 'Apply' }).click()
      await expect(app.locator('#cart-total')).toHaveText('$11.48')
      await app.getByRole('button', { name: 'Remove one Coffee' }).click()
      await expect(app.locator('#cart-subtotal')).toHaveText('$9.00')
    },
  },
  {
    id: 'js-project-expense-tracker',
    run: async (app) => {
      await app.locator('#description').fill('Lunch')
      await app.locator('#amount').fill('12.50')
      await app.getByRole('button', { name: 'Add expense' }).click()
      await expect(app.locator('#expense-list')).toContainText('Lunch — $12.50 (Food)')
      await expect(app.locator('#grand-total')).toHaveText('Total: $12.50')
      await app.getByRole('button', { name: 'Delete Lunch' }).click()
      await expect(app.locator('#no-expenses')).toBeVisible()
    },
  },
  {
    id: 'js-project-http-toolkit',
    run: async (app, page) => {
      await expect(app.locator('#status-line')).toHaveText('4 services · 1 degraded · 1 outage')
      await app.locator('#incident-service').selectOption('search')
      await app.locator('#incident-summary').fill('Results are empty')
      await app.locator('#incident-severity').selectOption('critical')
      await app.getByRole('button', { name: 'Report incident' }).click()
      await expect(app.locator('#incident-message')).toHaveText('Incident inc-1 reported.')
      await expect(app.locator('#status-line')).toHaveText('4 services · 1 degraded · 2 outage')
      await page.getByRole('button', { name: /^Console \(/ }).click()
      await expect(page.locator('.project-console__line.from-server').first()).toContainText('GET /api/services (read)')
    },
  },
  {
    id: 'js-project-auth-app',
    run: async (app) => {
      await expect(app.locator('.sim-banner')).toContainText('Educational simulation')
      await app.locator('#login-email').fill('demo@example.com')
      await app.locator('#login-password').fill('wrong-password')
      await app.getByRole('button', { name: 'Sign in' }).click()
      await expect(app.locator('#auth-message')).toHaveText('Invalid email or password')
      await app.locator('#register-name').fill('Ada')
      await app.locator('#register-email').fill('ada@example.com')
      await app.locator('#register-password').fill('analytical-engine')
      await app.getByRole('button', { name: 'Create account' }).click()
      await expect(app.locator('#auth-message')).toHaveText('Account created. You can sign in now.')
      await app.locator('#login-email').fill('demo@example.com')
      await app.locator('#login-password').fill('practice-only')
      await app.getByRole('button', { name: 'Sign in' }).click()
      await expect(app.locator('#user-name')).toHaveText('Demo Learner')
      await expect(app.locator('#notes li')).toHaveCount(2)
      await app.getByRole('button', { name: 'Sign out' }).click()
      await expect(app.locator('#auth-message')).toHaveText('You have signed out.')
    },
  },
  {
    id: 'js-project-crud-app',
    run: async (app) => {
      await expect(app.locator('#list-status')).toHaveText('4 books')
      await app.locator('#book-title').fill('Kindred')
      await app.locator('#book-author').fill('Octavia E. Butler')
      await app.getByRole('button', { name: 'Add book' }).click()
      await expect(app.locator('#form-message')).toHaveText('Added "Kindred".')
      await app.locator('#search').fill('butler')
      await expect(app.locator('#list-status')).toHaveText('1 book matching "butler"')
      await app.getByRole('button', { name: 'Edit Kindred' }).click()
      await expect(app.locator('#form-title')).toHaveText('Edit book')
      await app.locator('#book-status').selectOption('done')
      await app.getByRole('button', { name: 'Save changes' }).click()
      await expect(app.locator('#books')).toContainText('Kindred — Octavia E. Butler · done')
      await app.getByRole('button', { name: 'Delete Kindred' }).click()
      await app.getByRole('button', { name: 'Delete Kindred' }).click()
      await expect(app.locator('#list-status')).toHaveText('No books found.')
    },
  },
  {
    id: 'js-project-delivery-tracker',
    run: async (app, page) => {
      const search = app.getByLabel('Find a shipment')
      await search.fill('ada')
      await expect(app.locator('#results [data-id]')).toHaveCount(2)
      await app.locator('[data-id="DT-1001"]').click()
      await expect(app.locator('#detail-title')).toHaveText('DT-1001 for Ada Park')
      await expect(app.locator('#detail-events li')).toHaveCount(3)
      await expect(app.locator('[data-id="DT-1001"]')).toHaveAttribute('aria-pressed', 'true')
      await search.fill('ben')
      await app.locator('[data-id="DT-1002"]').click()
      await expect(app.locator('#detail-title')).toHaveText('DT-1002 for Ben Ortiz')
      await expect(app.locator('#detail-checked')).toHaveText(/^Last checked \d\d:\d\d:\d\d UTC$/)
      // The server log lists every request. After switching away from DT-1001,
      // Refresh must request DT-1002 only; a leaked panel would request both.
      const serverLog = page.locator('.project-console__line.from-server')
      const requestsFor = (id: string) => serverLog.filter({ hasText: `GET /api/shipments/${id} ` }).count()
      const before = { old: await requestsFor('DT-1001'), current: await requestsFor('DT-1002') }
      await app.getByRole('button', { name: 'Refresh' }).click()
      await expect.poll(() => requestsFor('DT-1002')).toBe(before.current + 1)
      await page.waitForTimeout(600)
      expect(await requestsFor('DT-1001')).toBe(before.old)
      await expect(app.locator('#detail-title')).toHaveText('DT-1002 for Ben Ortiz')
      await app.getByRole('button', { name: 'Close shipment' }).click()
      await expect(app.locator('#detail')).toBeHidden()
      await search.fill('fail')
      await expect(app.locator('#search-status')).toHaveText('Search is temporarily unavailable')
      await search.fill('zzz')
      await expect(app.locator('#search-status')).toHaveText('No shipments match.')
    },
  },
  {
    id: 'js-project-ticket-inbox',
    run: async (app, page) => {
      // TypeScript: the compiler Worker type-checks and compiles every .ts file before the preview runs.
      await expect(app.locator('#counts')).toHaveText('Open 2 · Assigned 2 · Resolved 1')
      await expect(app.locator('#notice')).toHaveText('1 record could not be read and is not shown.')
      await expect(app.locator('#ticket-list [data-id]')).toHaveCount(5)
      await expect(app.locator('#ticket-list [data-id]').first()).toHaveAttribute('data-id', 'T-104')
      await app.locator('#status-filter').selectOption('open')
      await expect(app.locator('#ticket-list [data-id]')).toHaveCount(2)
      await app.locator('#ticket-list [data-id="T-101"]').click()
      await expect(app.locator('#detail-status')).toHaveText('Waiting for an agent')
      await app.getByRole('button', { name: 'Assign to me' }).click()
      await expect(app.locator('#detail-status')).toHaveText('Assigned to Sam Ortiz')
      await expect(app.locator('#counts')).toHaveText('Open 1 · Assigned 3 · Resolved 1')
      await expect(app.locator('#ticket-list [data-id]')).toHaveCount(1)
      await app.locator('#status-filter').selectOption('all')
      await app.locator('#ticket-list [data-id="T-101"]').click()
      await app.getByRole('button', { name: 'Resolve ticket' }).click()
      await expect(app.locator('#notice')).toHaveText('Describe how the ticket was resolved')
      await app.getByLabel('How was it resolved?').fill('Sent a password reset link')
      await app.getByRole('button', { name: 'Resolve ticket' }).click()
      await expect(app.locator('#detail-status')).toHaveText('Resolved by Sam Ortiz: Sent a password reset link')
      await expect(app.locator('#counts')).toHaveText('Open 1 · Assigned 2 · Resolved 2')
      await app.locator('#search').fill('fay')
      await expect(app.locator('#ticket-list [data-id]')).toHaveCount(1)
      await expect(page.locator('.project-console__line.from-server').filter({ hasText: 'POST /api/tickets/T-101/resolve' })).toHaveCount(2)
    },
  },
  {
    id: 'js-project-react-task-board',
    run: async (app, page) => {
      // React: the runtime loads React before the compiled .tsx modules run.
      const column = (status: string) => app.locator(`section[data-status="${status}"] li`)
      await expect(column('todo')).toHaveCount(2)
      await expect(column('doing')).toHaveCount(2)
      await expect(column('done')).toHaveCount(1)
      await app.getByLabel('Assignee').selectOption('Sam')
      await expect(column('todo')).toHaveCount(0)
      await expect(column('doing')).toHaveCount(1)
      await app.getByLabel('Assignee').selectOption('everyone')
      await app.getByRole('button', { name: 'Move Write release notes to Doing' }).click()
      await expect(column('doing')).toHaveCount(3)
      await expect(page.locator('.project-console__line.from-server').filter({ hasText: 'PATCH /api/tasks/TB-1' })).toHaveCount(1)
      // The server refuses to move a locked task, so the board undoes the move and says why.
      await app.getByRole('button', { name: 'Move Rotate API keys to Done' }).click()
      await expect(app.locator('.board__notice')).toHaveText('Could not move "Rotate API keys": TB-4 is waiting for security review')
      await expect(column('doing')).toHaveCount(3)
      await expect(column('done')).toHaveCount(1)
      await app.getByRole('button', { name: 'Fix login redirect', exact: true }).click()
      await expect(app.getByRole('heading', { name: 'Fix login redirect', exact: true })).toBeVisible()
      await expect(app.locator('.detail__activity li')).toHaveCount(3)
      await app.getByRole('button', { name: 'Archive old builds', exact: true }).click()
      await expect(app.locator('.detail__activity li')).toHaveCount(2)
      await app.getByRole('button', { name: 'Close' }).click()
      await expect(app.locator('.detail')).toHaveCount(0)
    },
  },
]

test('a TypeScript project is checked in the browser, and type errors are underlined', async ({ page }) => {
  const fixture = loadFixture('js-project-ticket-inbox')
  await openSolved(page, fixture)
  await page.getByRole('button', { name: 'Submit', exact: true }).click()
  await expect(page.locator('.project-feedback.is-complete')).toBeVisible({ timeout: 30000 })
  await page.getByRole('button', { name: 'Close output' }).click()

  // A type error in one file is underlined there, and the type check fails.
  await page.getByRole('button', { name: 'Files', exact: true }).click()
  // Click the name: changed files show a Reset button over the right side of the row.
  await page.locator('.project-tree__open', { hasText: 'actions.ts' }).click({ position: { x: 12, y: 8 } })
  await page.getByRole('button', { name: 'Close files', exact: true }).click()
  const editor = page.locator('.project-editor-host .cm-content')
  await editor.click()
  await page.keyboard.press('ControlOrMeta+End')
  await page.keyboard.insertText("\nexport const broken: number = 'not a number'\n")
  await expect(page.locator('.project-editor-host .cm-lintRange-error')).toHaveCount(1, { timeout: 15000 })
  await expect(page.locator('.project-diagnostic')).toContainText('A value of type string is used where the type number is required')
  await page.getByRole('button', { name: 'Submit again', exact: true }).click()
  await expect(page.locator('.project-checks li.is-failed').first()).toContainText('type-checks', { timeout: 30000 })
})

test.describe('solved applications in the real preview', () => {
  for (const scenario of scenarios) {
    test(scenario.id, async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(String(error)))
      await page.setViewportSize({ width: 1440, height: 900 })
      const app = await openSolved(page, loadFixture(scenario.id))
      // The app must fit the preview pane at the default desktop layout.
      const overflow = await app.locator('html').evaluate((root) => root.scrollWidth - root.clientWidth)
      expect(overflow, 'horizontal overflow in the preview (px)').toBeLessThanOrEqual(0)
      await scenario.run(app, page)
      await expect(page.locator('.project-console__line.is-error')).toHaveCount(0)
      expect(errors).toEqual([])
      // Every authored milestone remains intact, with cumulative files unchanged.
      const checkedFixture = loadFixture(scenario.id)
      await expect(page.locator('.project-guide')).toBeVisible()
      const saved = await page.evaluate((id) => JSON.parse(localStorage.getItem(`code-trainer:project-draft:v1:${id}`) ?? '{}'), checkedFixture.project.id)
      expect(saved.files).toEqual(checkedFixture.finalFiles)
    })
  }
})

test('simulated server data survives collapsing and expanding the workspace', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const app = await openSolved(page, loadFixture('js-project-crud-app'))
  await expect(app.locator('#list-status')).toHaveText('4 books')
  await app.locator('#book-title').fill('Keep this book')
  await app.locator('#book-author').fill('A Learner')
  await app.getByRole('button', { name: 'Add book' }).click()
  await expect(app.locator('#books')).toContainText('Keep this book')
  await page.getByRole('button', { name: 'Hide Browser', exact: true }).click()
  await page.getByRole('button', { name: 'Open Browser', exact: true }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('tab', { name: 'Preview', exact: true }).click()
  await expect(app.locator('#books')).toContainText('Keep this book')
  await expect(app.locator('#list-status')).toHaveText('5 books')
})
