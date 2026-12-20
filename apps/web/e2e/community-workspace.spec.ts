import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const repo = fileURLToPath(new URL('../../../', import.meta.url))
const fixture = JSON.parse(execFileSync('pnpm', ['exec', 'tsx', 'scripts/e2e-project-fixture.ts', 'js-project-click-counter'], { cwd: repo, encoding: 'utf8' }))
const challenge = { id: 'community-study', revision: 1, title: 'Community study', language: 'javascript', instruction: 'Print a message.', starterCode: 'console.log("draft")', guidance: 'supported', skills: [], references: [], checks: [], reward: { xp: 20 }, requiresRun: false }

for (const mode of ['challenge', 'project'] as const) {
  test(`${mode}: community selection preserves draft and loads comments below the editor`, async ({ page }) => {
    const project = mode === 'project'
    const entry = {
      id: 'shared-entry', kind: project ? 'PROJECT_SOLUTION' : 'CHALLENGE_SOLUTION',
      curriculumId: project ? fixture.project.id : challenge.id,
      title: 'Generated date title', hasCustomTitle: false, matchesReference: true,
      likeCount: 7, commentCount: 1, viewerHasLiked: false, isPublished: true,
      createdAt: '2026-12-19T12:00:00.000Z', author: { username: 'shared-author', avatarKey: null, isOwner: false },
    }
    const listRequests: URLSearchParams[] = []
    let detailRequests = 0
    let commentRequests = 0
    await page.route('**/auth/me', route => route.fulfill({ status: 401, json: {} }))
    await page.route('**/telemetry/**', route => route.fulfill({ status: 204 }))
    await page.route('**/projects/js-project-click-counter', route => route.fulfill({ json: { data: fixture.project } }))
    await page.route('**/sections/community-study', route => route.fulfill({ json: { data: { id: 'community-study', title: 'Study', lessons: [{ challenges: [challenge] }] } } }))
    await page.route('**/challenges/*', route => route.fulfill({ json: { data: project ? fixture.challenges[new URL(route.request().url()).pathname.split('/').pop()!] : challenge } }))
    await page.route('**/community/entries?*', route => {
      const query = new URL(route.request().url()).searchParams
      expect(query.get('limit')).toBe('20')
      listRequests.push(query)
      return route.fulfill({ json: { data: { items: [entry], nextCursor: null } } })
    })
    await page.route('**/community/entries/shared-entry', route => {
      detailRequests++
      return route.fulfill({ json: { data: { ...entry, snapshot: project
        ? { files: [{ path: '/shared.js', content: 'console.log("shared solution")' }, { path: '/other.js', content: '// another shared file' }], entryFile: '/shared.js' }
        : { source: 'console.log("shared solution")' } } } })
    })
    await page.route('**/community/entries/shared-entry/comments?*', route => {
      commentRequests++
      return route.fulfill({ json: { data: { items: [{ id: 'comment', body: 'A useful comment below the code.', createdAt: entry.createdAt, author: entry.author }], nextCursor: null } } })
    })
    await page.goto(project ? '/projects/v2/js-project-click-counter/workspace' : '/learn/javascript-fundamentals/community-study/community-study')
    const editor = page.locator('.cm-content')
    await expect(editor).toBeVisible()
    await editor.fill('// preserve my learner draft')
    await page.getByRole('tab', { name: 'Community', exact: true }).click()
    const row = page.locator('.community-entry-row')
    await expect(row).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Sort community solutions' })).toHaveValue('recent')
    await expect(page.getByRole('option', { name: 'Mine', exact: true })).toHaveCount(0)
    expect(listRequests[0].get('sort')).toBe('recent')
    await expect(row.getByRole('link', { name: '@shared-author' })).toHaveAttribute('href', '/shared-author')
    await expect(row.getByLabel('1 comments')).toBeVisible()
    await expect(row.getByRole('button', { name: /7 likes/ })).toBeVisible()
    await expect(row).not.toContainText('Generated date title')
    expect(detailRequests).toBe(0)
    expect(commentRequests).toBe(0)
    await row.getByRole('button', { name: 'View solution by @shared-author' }).click()
    await expect(editor).toHaveCount(1)
    await expect(editor).toContainText('shared solution')
    const comments = page.locator('.community-stage-comments')
    await expect(comments).toContainText('A useful comment below the code.')
    expect(detailRequests).toBe(1)
    expect(commentRequests).toBe(1)
    const editorBox = await page.locator('.editor-frame').boundingBox()
    const commentBox = await comments.boundingBox()
    expect(commentBox!.y).toBeGreaterThanOrEqual(editorBox!.y + editorBox!.height - 1)
    await expect(page.getByText('read-only', { exact: false })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Copy to draft' })).toHaveCount(0)
    if (project) {
      await page.getByRole('tab', { name: '/other.js', exact: true }).click()
      await expect(editor).toContainText('another shared file')
    }
    await page.getByRole('button', { name: 'Exit', exact: true }).click()
    await expect(editor).toHaveText('// preserve my learner draft')
    await expect(editor).toHaveAttribute('contenteditable', 'true')
    await expect(comments).toHaveCount(0)
    for (const sort of ['top', 'comments']) {
      await page.getByRole('combobox', { name: 'Sort community solutions' }).selectOption(sort)
      await expect.poll(() => listRequests.at(-1)?.get('sort')).toBe(sort)
      expect(listRequests.at(-1)?.has('cursor')).toBe(false)
      expect(listRequests.at(-1)?.has('matchesReference')).toBe(false)
      await expect(row).toBeVisible()
    }
  })
}
