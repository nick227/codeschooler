import { expect, test } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import { load } from 'js-yaml'

for (const mode of ['learn', 'knowledge']) {
  test(`${mode} preserves catalog geometry and mobile navigation`, async ({ page }) => {
    const titles = ['Say Hello', 'Create a Score', 'A long activity title that remains readable when it wraps onto multiple lines on smaller screens']
    const items = titles.map((title, index) => ({ id: `c${index}`, challengeId: `c${index}`, title, summary: 'Description belongs inside the activity.', topic: 'getting-started' }))
    const sections = [
      { id: 'getting-started', title: 'Getting Started', challengeIds: ['c0', 'c1', 'c2'] },
      { id: 'variables', title: 'Variables, Scope and Function Design with Longer Topic Names', challengeIds: ['c3'] },
    ]
    await page.route('**/auth/me', route => route.fulfill({ status: 401, body: '{}' }))
    await page.route('**/tracks/javascript-fundamentals', route => route.fulfill({ json: { data: { sections } } }))
    await page.route('**/sections/*', route => route.fulfill({ json: { data: { title: 'Getting Started', lessons: items.map(item => ({ ...item, challenges: [{ id: item.id }] })) } } }))
    await page.route('**/modes/{projects,interview,knowledge}', route => route.fulfill({ json: { data: { title: mode, items: [...items, { id: 'c3', title: 'Another activity', topic: 'variables' }] } } }))
    await page.addInitScript(() => {
      localStorage.setItem('code-trainer:draft:v1:c0', JSON.stringify({ challengeId: 'c0' }))
      localStorage.setItem('code-trainer:completion:v1:c1', JSON.stringify({ completedAt: '2026-12-11T12:00:00Z' }))
    })
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.goto(mode === 'learn' ? '/learn/javascript-fundamentals/getting-started' : `/${mode}?topic=getting-started`)
    const rows = page.locator('.catalog-item-link')
    await expect(rows).toHaveCount(3)
    await expect(page.locator('.catalog-section-link.is-active')).toHaveCount(1)
    const topic = await page.locator('.catalog-section-link').first().boundingBox()
    const activity = await rows.first().boundingBox()
    expect(topic!.y).toBe(activity!.y)
    expect(activity!.x - topic!.x - topic!.width).toBe(32)
    await expect(rows.nth(0)).toHaveCSS('background-color', 'rgb(237, 242, 255)')
    await expect(rows.nth(1)).toHaveCSS('background-color', 'rgb(237, 247, 240)')
    await expect(rows.nth(2)).toHaveCSS('background-color', 'rgb(248, 250, 252)')
    const brand = await page.locator('.site-header .brand').boundingBox()
    expect(topic!.x).toBe(brand!.x)
    await expect(page.locator('.catalog-page-title')).toBeVisible()
    await expect(page.locator('.catalog-column-title')).toHaveCount(2)
    const coverage = page.getByRole('region', { name: mode === 'learn' ? 'Learning progress' : mode === 'projects' ? 'Project progress' : 'Knowledge progress' })
    await expect(coverage).toContainText('1 of 4')
    await expect(coverage.getByRole('img')).toHaveAccessibleName(/1 completed, 1 in progress, 2 not started/)
    await expect(coverage.getByRole('progressbar')).toHaveCount(0)
    const grid = (await page.locator('.catalog-columns').boundingBox())!
    const progressBox = (await coverage.boundingBox())!
    expect(progressBox.x).toBe(grid.x)
    expect(progressBox.width).toBe(grid.width)
    expect(progressBox.y - grid.y - grid.height).toBe(56)
    expect(topic!.width / (topic!.width + activity!.width)).toBeCloseTo(0.27, 2)
    await expect(rows.nth(0)).toContainText('Continue')
    await expect(rows.nth(1)).toContainText('Completed')
    await expect(rows.nth(2)).toContainText('Start')
    await expect(page.getByText('Description belongs inside the activity.')).toHaveCount(0)
    await rows.first().focus()
    await expect(rows.first()).toBeFocused()
    await expect(rows.first()).toHaveCSS('outline-style', 'solid')
    await page.screenshot({ path: `test-results/catalog-${mode}-desktop.png`, fullPage: true })
    for (const width of [768, 390, 320]) {
      await page.setViewportSize({ width, height: 844 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await expect(rows.nth(2)).toBeVisible()
    }
    const selector = page.getByRole('combobox', { name: mode === 'learn' ? 'Modules' : mode === 'projects' ? 'Categories' : 'Subjects' })
    await expect(selector).toBeVisible()
    await expect(selector.locator('option')).toHaveCount(2)
    await page.screenshot({ path: `test-results/catalog-${mode}-mobile.png`, fullPage: true })
    await selector.selectOption('variables')
    await expect(page).toHaveURL(/variables/)
  })
}

test('projects catalog uses the shared two-column catalog with project rows', async ({ page }) => {
  await page.route('**/auth/me', route => route.fulfill({ status: 401, body: '{}' }))
  await page.route('**/modes/projects', route => route.fulfill({ json: { data: { title: 'Projects', items: [
    { id: 'js-project-tip-calculator', title: 'Tip Calculator', summary: 'Tip.', buildSummary: 'A live tip calculator with a split receipt.', challengeId: 'tip-1', topic: 'dom.manipulation', kind: 'application', difficulty: 'easy', technologies: ['html', 'css', 'javascript', 'modules'], milestoneCount: 4, milestoneChallengeIds: ['tip-1', 'tip-2', 'tip-3', 'tip-4'] },
    { id: 'js-project-click-counter', title: 'Click Counter', summary: 'Counter.', buildSummary: 'A counter with steps and limits.', challengeId: 'click-1', topic: 'dom.manipulation', kind: 'application', difficulty: 'easy', technologies: ['html', 'javascript'], milestoneCount: 2, milestoneChallengeIds: ['click-1', 'click-2'] },
    { id: 'js-project-form-builder', title: 'Form Builder', summary: 'Form.', buildSummary: 'A schema-driven signup form.', challengeId: 'form-1', topic: 'dom.manipulation', kind: 'application', difficulty: 'medium', technologies: ['html', 'javascript', 'json'], milestoneCount: 1, milestoneChallengeIds: ['form-1'] },
    { id: 'js-project-crud-app', title: 'CRUD Application', summary: 'CRUD.', buildSummary: 'A reading list with REST routes.', challengeId: 'crud-1', topic: 'engineering.http', kind: 'application', difficulty: 'hard', virtualApi: true, technologies: ['html', 'javascript', 'fetch'], milestoneCount: 2, milestoneChallengeIds: ['crud-1', 'crud-2'] },
  ] } } }))
  await page.addInitScript(() => {
    localStorage.setItem('code-trainer:completion:v1:tip-1', JSON.stringify({ completedAt: '2026-12-11T12:00:00Z' }))
    localStorage.setItem('code-trainer:completion:v1:form-1', JSON.stringify({ completedAt: '2026-12-11T12:00:00Z' }))
  })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/projects')
  await expect(page).toHaveURL(/topic=dom\.manipulation/)

  const rows = page.locator('.catalog-item-link')
  await expect(rows).toHaveCount(3)
  await expect(page.locator('.catalog-column-title')).toHaveText(['Categories', 'Projects'])
  await expect(page.locator('.catalog-section-link.is-active')).toHaveCount(1)
  const topic = (await page.locator('.catalog-section-link').first().boundingBox())!
  const activity = (await rows.first().boundingBox())!
  expect(topic.y).toBe(activity.y)
  expect(activity.x - topic.x - topic.width).toBe(32)
  expect(topic.width / (topic.width + activity.width)).toBeCloseTo(0.27, 2)

  await expect(rows.nth(0)).toContainText('A live tip calculator with a split receipt.')
  await expect(rows.nth(0)).toContainText('Easy · 1 of 4 milestones · modules')
  await expect(rows.nth(0)).toContainText('Continue')
  await expect(rows.nth(0)).toHaveAttribute('href', '/projects/v2/js-project-tip-calculator?milestone=2')
  await expect(rows.nth(0)).toHaveCSS('background-color', 'rgb(237, 242, 255)')
  await expect(rows.nth(1)).toContainText('Start')
  await expect(rows.nth(1)).toHaveAttribute('href', '/projects/v2/js-project-click-counter')
  await expect(rows.nth(1)).toHaveCSS('background-color', 'rgb(248, 250, 252)')
  await expect(rows.nth(2)).toContainText('Review')
  await expect(rows.nth(2)).toContainText('Medium · 1 milestone · json')
  await expect(rows.nth(2)).toHaveCSS('background-color', 'rgb(237, 247, 240)')

  const grid = (await page.locator('.catalog-columns').boundingBox())!
  const coverage = page.getByRole('region', { name: 'Project progress' })
  const progressBox = (await coverage.boundingBox())!
  expect(progressBox.width).toBe(grid.width)
  expect(progressBox.y - grid.y - grid.height).toBe(56)
  await expect(coverage).toContainText('1 of 4')
  await page.screenshot({ path: 'test-results/catalog-projects-desktop.png', fullPage: true })

  await page.locator('.catalog-section-link', { hasText: /HTTP|Http|http/ }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('Hard · 2 milestones · client + simulated server · fetch')

  for (const width of [768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await expect(page.getByRole('combobox', { name: 'Categories' })).toBeVisible()
  await page.screenshot({ path: 'test-results/catalog-projects-mobile.png', fullPage: true })
})

test('interview interim landing points learners to Learn LeetCode', async ({ page }) => {
  await page.route('**/auth/me', route => route.fulfill({ status: 401, body: '{}' }))
  await page.goto('/interview')
  await expect(page.getByRole('heading', { name: 'Interview' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Open LeetCode Challenges/i })).toHaveAttribute(
    'href',
    '/learn/javascript-fundamentals/leetcode-challenges',
  )
})

test('full Learn curriculum keeps independent progress stable across module selection and distinguishes completed modules', async ({ page }) => {
  const root = new URL('../../../content/javascript/learn/', import.meta.url)
  const track = load(readFileSync(new URL('tracks/javascript-fundamentals.yaml', root), 'utf8')) as { sectionIds: string[] }
  type Section = { id: string; title: string; lessons: { id: string; title: string; challenges: { id: string }[] }[] }
  const sections = track.sectionIds.map((id) => {
    if (id === 'leetcode-challenges') {
      const leetcodeDir = new URL('leetcode/', root)
      const files = readdirSync(leetcodeDir).filter((file) => file.endsWith('.yaml'))
      const challenges = files.map((file) => {
        const problem = load(readFileSync(new URL(file, leetcodeDir), 'utf8')) as {
          pattern: string
          challenge: { id: string; title: string }
        }
        return { id: problem.challenge.id, title: problem.challenge.title, pattern: problem.pattern }
      })
      const byPattern = new Map<string, { id: string; title: string }[]>()
      for (const challenge of challenges) {
        const list = byPattern.get(challenge.pattern) ?? []
        list.push({ id: challenge.id, title: challenge.title })
        byPattern.set(challenge.pattern, list)
      }
      return {
        id,
        title: 'LeetCode Challenges',
        lessons: [...byPattern.entries()].map(([pattern, items]) => ({
          id: `leetcode-${pattern}`,
          title: pattern,
          challenges: items,
        })),
      } satisfies Section
    }
    return load(readFileSync(new URL(`sections/${id}.yaml`, root), 'utf8')) as Section
  })
  const navigation = sections.map(section => ({ ...section, challengeIds: section.lessons.flatMap(lesson => lesson.challenges.map(challenge => challenge.id)) }))
  const completedIds = navigation[1].challengeIds
  await page.route('**/auth/me', route => route.fulfill({ status: 401, body: '{}' }))
  await page.route('**/tracks/javascript-fundamentals', route => route.fulfill({ json: { data: { sections: navigation } } }))
  await page.route('**/sections/*', route => route.fulfill({ json: { data: sections.find(section => route.request().url().endsWith(`/${section.id}`)) } }))
  await page.addInitScript(ids => {
    for (const id of ids) localStorage.setItem(`code-trainer:completion:v1:${id}`, JSON.stringify({ completedAt: '2026-12-11T12:00:00Z' }))
  }, completedIds)
  for (const width of [1440, 1920]) {
    await page.setViewportSize({ width, height: 1080 })
    await page.goto('/learn/javascript-fundamentals/getting-started')
    const links = page.locator('.catalog-section-link')
    await expect(links).toHaveCount(sections.length)
    await expect(links.nth(1)).toHaveClass(/has-completed/)
    await expect(links.nth(1)).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await expect(links.nth(1).locator('.section-count')).toHaveCSS('color', 'rgb(21, 128, 61)')
    const coverage = page.getByRole('region', { name: 'Learning progress' })
    await expect(coverage).toContainText(`${completedIds.length} of ${navigation.reduce((sum, section) => sum + section.challengeIds.length, 0)}`)
    const coverageBox = (await coverage.boundingBox())!
    const gridBox = (await page.locator('.catalog-columns').boundingBox())!
    expect(coverageBox.y - gridBox.y - gridBox.height).toBe(56)
    expect(coverageBox.x).toBe(gridBox.x)
    expect(coverageBox.width).toBe(gridBox.width)
    await links.nth(1).click()
    await expect(page.locator('.catalog-item-link')).toHaveCount(sections[1].lessons.length)
    expect((await coverage.boundingBox())!.y).toBe(coverageBox.y)
    await page.screenshot({ path: `test-results/catalog-full-${width}.png`, fullPage: true })
  }
})
