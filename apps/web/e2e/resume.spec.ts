import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

// Résumé control on the Interview catalog (docs/27 §6.1, A05). The server is
// stubbed; the real upload, validation and extraction are covered by the
// server's résumé tests.
const repoRoot = fileURLToPath(new URL('../../../', import.meta.url))
const catalog = JSON.parse(execFileSync('pnpm', ['exec', 'tsx', 'scripts/e2e-interview-fixture.ts', 'fixture'], { cwd: repoRoot, encoding: 'utf8', input: '' })).catalog
const user = { id: 'u1', email: 'candidate@example.test', displayName: 'Candidate', createdAt: '2026-01-01T00:00:00.000Z' }
const info = { filename: 'My CV.pdf', kind: 'pdf', sizeBytes: 48211, pages: 2, characters: 5120, version: 1, uploadedAt: '2026-12-13T10:00:00.000Z' }

async function stub(page: Page, signedIn: boolean, uploads: Array<{ filename: string; data: string }> = []) {
  let resume: typeof info | null = null
  await page.route('**/auth/me', (route) => (signedIn ? route.fulfill({ json: { data: user } }) : route.fulfill({ status: 401, json: { error: 'Unauthorized' } })))
  await page.route('**/telemetry**', (route) => route.fulfill({ status: 204, body: '' }))
  await page.route('**/interview/catalog', (route) => route.fulfill({ json: { data: catalog } }))
  await page.route('**/interview/sessions', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/resume', async (route) => {
    const method = route.request().method()
    if (method === 'GET') return route.fulfill({ json: { data: resume } })
    if (method === 'PUT') {
      const body = route.request().postDataJSON() as { filename: string; data: string }
      uploads.push(body)
      if (!body.filename.endsWith('.pdf')) return route.fulfill({ status: 400, json: { error: "The file contents don't match its type.", code: 'invalid-file' } })
      resume = { ...info, filename: body.filename, version: resume ? resume.version + 1 : 1 }
      return route.fulfill({ json: { data: resume } })
    }
    resume = null
    return route.fulfill({ status: 204, body: '' })
  })
}

test.describe('Résumé control', () => {
  test('is offered to signed-in candidates only', async ({ page }) => {
    await stub(page, false)
    await page.goto('/interview')
    await expect(page.getByRole('heading', { name: 'Mock Interviews' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Upload résumé' })).toHaveCount(0)
  })

  test('uploads, replaces and deletes with confirmation', async ({ page }) => {
    const uploads: Array<{ filename: string; data: string }> = []
    await stub(page, true, uploads)
    await page.goto('/interview')
    await expect(page.getByRole('button', { name: 'Upload résumé' })).toBeVisible()
    await expect(page.getByText(/Kept private to your account/)).toBeVisible()

    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Upload résumé' }).click()
    await (await chooser).setFiles({ name: 'My CV.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') })
    await expect(page.locator('.resume-control__file')).toContainText('My CV.pdf')
    expect(Buffer.from(uploads[0]!.data, 'base64').toString()).toBe('%PDF-1.4 test')
    await page.screenshot({ path: 'test-results/resume-control-uploaded.png' })

    const replace = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Replace' }).click()
    await (await replace).setFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('plain text') })
    await expect(page.getByRole('alert')).toContainText("don't match")
    await expect(page.locator('.resume-control__file')).toContainText('My CV.pdf')

    await page.getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByText('Delete the résumé and everything made from it?')).toBeVisible()
    await page.getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByRole('button', { name: 'Upload résumé' })).toBeVisible()
    await page.screenshot({ path: 'test-results/resume-control.png' })
  })

  test('refuses files over 2 MB before uploading', async ({ page }) => {
    const uploads: Array<{ filename: string; data: string }> = []
    await stub(page, true, uploads)
    await page.goto('/interview')
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Upload résumé' }).click()
    await (await chooser).setFiles({ name: 'big.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(2 * 1024 * 1024 + 1) })
    await expect(page.getByRole('alert')).toContainText('up to 2 MB')
    expect(uploads).toHaveLength(0)
  })
})
