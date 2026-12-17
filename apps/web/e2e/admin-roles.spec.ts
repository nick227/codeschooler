import { expect, test, type Page } from '@playwright/test'

// Role-aware administrative navigation. /auth/me reports capabilities, never
// the role; the server still authorizes every request (authorization.test.ts).
const base = { email: 'person@example.test', displayName: 'Pat Person', createdAt: '2026-01-01T00:00:00.000Z' }
const people = {
  learner: { id: 'u1', ...base, capabilities: [] },
  editor: { id: 'u2', ...base, capabilities: ['content-studio'] },
  admin: { id: 'u3', ...base, capabilities: ['content-studio', 'ai-usage', 'audit-log'] },
}

async function as(page: Page, who: keyof typeof people | 'anonymous') {
  const adminCalls: string[] = []
  await page.route('**/auth/me', (route) => (who === 'anonymous' ? route.fulfill({ status: 401, json: { error: 'Unauthorized' } }) : route.fulfill({ json: { data: people[who] } })))
  await page.route('**/telemetry**', (route) => route.fulfill({ status: 204, body: '' }))
  await page.route('**/admin/**', (route) => {
    // Page navigations to /admin/... are the app itself; only API calls are intercepted.
    if (['document', 'script', 'stylesheet'].includes(route.request().resourceType())) return route.fallback()
    const url = new URL(route.request().url())
    adminCalls.push(url.pathname)
    if (url.pathname.endsWith('/audit')) return route.fulfill({ json: { data: { entries: [{ id: 'e1', createdAt: '2026-12-13T21:00:00.000Z', requestId: '7d4b1f0e-0000-4000-8000-000000000001', actorId: 'u9', actorRole: 'LEARNER', source: 'api', action: 'adminDeleteContent', method: 'DELETE', resource: '/admin/content/some-item', statusCode: 403, result: 'denied' }], nextCursor: null } } })
    return route.fulfill({ json: { data: [] } })
  })
  return adminCalls
}

const primary = (page: Page) => page.getByRole('navigation', { name: 'Primary navigation' })

test.describe('Role-aware administrative navigation', () => {
  for (const who of ['anonymous', 'learner'] as const) {
    test(`${who}: no Studio link, and admin pages show a notice without calling the admin API`, async ({ page }) => {
      const calls = await as(page, who)
      let accountRequests = 0
      page.on('request', (request) => { if (new URL(request.url()).pathname === '/auth/me') accountRequests += 1 })
      await page.goto('/learn')
      await expect(primary(page).getByRole('link', { name: 'Challenges' })).toBeVisible()
      await expect(primary(page).getByRole('link', { name: 'Studio' })).toHaveCount(0)
      for (const path of ['/admin/content', '/admin/ai', '/admin/audit']) {
        await page.goto(path)
        await expect(page.getByRole('alert')).toHaveText("Your account doesn't have access to this page.")
      }
      expect(calls.filter((path) => path.includes('/admin/'))).toEqual([])
      // One account check per page load: a refused visitor must not cause a refetch loop.
      expect(accountRequests).toBeLessThanOrEqual(8)
    })
  }

  test('content editor: Content Studio only', async ({ page }) => {
    await as(page, 'editor')
    await page.goto('/learn')
    await primary(page).getByRole('link', { name: 'Studio' }).click()
    await expect(page.getByRole('heading', { name: 'Content Studio', level: 1 })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Administration' })).toHaveCount(0)
    await page.goto('/admin/ai')
    await expect(page.getByRole('alert')).toHaveText("Your account doesn't have access to this page.")
    await page.goto('/admin/audit')
    await expect(page.getByRole('alert')).toHaveText("Your account doesn't have access to this page.")
  })

  test('administrator: every administrative area, including the audit log', async ({ page }) => {
    await as(page, 'admin')
    await page.goto('/admin/content')
    const adminNav = page.getByRole('navigation', { name: 'Administration' })
    await expect(adminNav.getByRole('link')).toHaveText(['Content Studio', 'AI Usage', 'Audit log'])
    await adminNav.getByRole('link', { name: 'Audit log' }).click()
    await expect(page.getByRole('heading', { name: 'Audit log', level: 1 })).toBeVisible()
    const row = page.getByRole('row', { name: /adminDeleteContent/ })
    await expect(row).toContainText('denied')
    await expect(row).toContainText('DELETE /admin/content/some-item')
    await page.screenshot({ path: test.info().outputPath('admin-audit.png'), fullPage: true })
  })
})
