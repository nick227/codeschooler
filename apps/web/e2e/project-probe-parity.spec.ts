import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

const root = fileURLToPath(new URL('../../../', import.meta.url))
// The React project runs React in the browser preview and in the QuickJS authority (docs/40).
for (const id of ['js-project-auth-app', 'js-project-crud-app', 'js-project-react-task-board']) {
  test(`${id}: complete final browser checks match actual QuickJS authority`, async ({ page }) => {
    const fixture = JSON.parse(execFileSync('pnpm', ['exec', 'tsx', 'scripts/e2e-project-fixture.ts', id], { cwd: root, encoding: 'utf8' }))
    const authority = JSON.parse(execFileSync('pnpm', ['exec', 'tsx', 'scripts/e2e-project-authority.ts', id], { cwd: root, encoding: 'utf8' })) as { complete: boolean; checks: Array<{ label: string; passed: boolean }> }
    expect(authority.complete).toBe(true)
    await page.route('**/auth/me', (route) => route.fulfill({ status: 401, json: {} }))
    await page.route('**/telemetry**', (route) => route.fulfill({ status: 204 }))
    await page.route(`**/projects/${id}`, (route) => route.fulfill({ json: { data: fixture.project } }))
    await page.route('**/challenges/*', (route) => route.fulfill({ json: { data: fixture.challenges[decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop()!)] } }))
    await page.addInitScript(({ key, snapshot }) => { if (window === window.top) localStorage.setItem(key, JSON.stringify(snapshot)) }, {
      key: `code-trainer:project-draft:v1:${id}`,
      snapshot: { schemaVersion: 1, projectId: id, contentRevision: fixture.project.revision, files: fixture.finalFiles, activePath: fixture.finalFiles[0].path, openPaths: [fixture.finalFiles[0].path], updatedAt: '2026-12-13T00:00:00Z' },
    })
    await page.goto(`/projects/v2/${id}?milestone=${fixture.project.milestones.length}`)
    await page.getByRole('button', { name: 'Submit', exact: true }).click()
    await expect(page.locator('.project-feedback.is-complete')).toBeVisible()
    const totalChecks = (Object.values(fixture.challenges) as Array<{ checks: unknown[] }>).reduce((sum, item) => sum + item.checks.length, 0)
    await expect(page.locator('.project-checks > li')).toHaveCount(totalChecks)
    await expect(page.locator('.project-checks > li.is-passed')).toHaveCount(totalChecks)
    for (const check of authority.checks) await expect(page.locator('.project-checks')).toContainText(check.label)
  })
}
