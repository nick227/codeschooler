import { expect, test, type Page } from '@playwright/test'

const now = '2026-12-19T12:00:00Z'
const author = { username: 'maya', avatarKey: 'wave', isOwner: false }
const baseEntry = { curriculumId: null, hasCustomTitle: true, matchesReference: false, likeCount: 12, commentCount: 0, viewerHasLiked: false, isPublished: true, createdAt: now, activityAt: now, author, media: [], link: null, activity: null }
const featured = { ...baseEntry, id: 'featured', kind: 'POST', title: 'Build small. Understand deeply.', body: 'A practical walkthrough of React state, from the first click to a reusable component. Here’s what I learned building a tiny task board.', media: [{ type: 'youtube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', videoId: 'dQw4w9WgXcQ' }] }
const video = { ...baseEntry, id: 'video', kind: 'POST', title: 'Making async JavaScript click', body: 'Promises, explained with a real project.', media: [{ type: 'youtube', url: 'https://www.youtube.com/watch?v=abcdefghijk', videoId: 'abcdefghijk' }] }
const solution = { ...baseEntry, id: 'solution', kind: 'CHALLENGE_SOLUTION', title: 'Task queue — Dec 19, 2026', hasCustomTitle: false, body: null, link: { kind: 'challenge', title: 'A tiny task queue', href: '/learn/javascript-fundamentals/getting-started/task-queue' }, snapshot: { source: 'const queue = [];\n\nexport function enqueue(task) {\n  queue.push(task);\n}\n\nexport async function run() {\n  for (const task of queue) {\n    await task();\n  }\n}' } }
const post = { ...baseEntry, id: 'post', kind: 'POST', title: null, hasCustomTitle: false, body: 'The best way to understand a concept? Build something small enough to finish, then explain it to someone else.\n\nThis week: fewer tutorials, more tiny experiments.' }
const profile = {
  username: 'maya', displayName: 'Maya Chen', headline: 'Building useful things. Sharing what I learn along the way.', bio: 'Frontend developer exploring the space between thoughtful interfaces and readable code.\n\nCurrently building with React and TypeScript.', skills: ['TypeScript', 'React', 'Node.js', 'System Design'], links: { github: 'https://github.com/example', youtube: 'https://youtube.com/@example', website: 'https://example.com', support: 'https://patreon.com/example' }, avatarKey: 'wave', isPublic: true, isOwner: false, createdAt: '2026-02-01T00:00:00Z', featuredEntryId: 'featured', followerCount: 128, followingCount: 42, isFollowing: false, shippedCount: 6,
  stats: { totalXp: 2390, level: 24, completedChallengeCount: 85, mastery: [] },
  activity: { currentStreak: 7 },
  awards: [{ id: 'first', title: 'First solution', description: 'Completed a first exercise', unlocked: true }, { id: 'builder', title: 'Builder', description: 'Completed a project', unlocked: true }],
  curriculumProgress: [{ id: 'javascript-fundamentals', title: 'JavaScript Fundamentals', sectionId: 'getting-started', completed: 18, total: 24 }],
}

async function setup(page: Page, { owner = false, sparse = false } = {}) {
  let state = { ...profile, isOwner: owner, ...(sparse ? { displayName: 'Sam Rivera', username: 'sam', headline: 'Learning JavaScript, one small project at a time.', bio: null, skills: [], links: {}, featuredEntryId: null, followerCount: 2, followingCount: 5, shippedCount: 0, stats: { totalXp: 40, level: 1, completedChallengeCount: 2, mastery: [] }, awards: [], curriculumProgress: [] } : {}) }
  await page.route('**/auth/me', (route) => route.fulfill(owner ? { json: { data: { id: 'owner', username: state.username, displayName: state.displayName, isPublic: true, capabilities: [] } } } : { status: 401, json: {} }))
  await page.route('**/users/*', (route) => route.fulfill({ json: { data: state } }))
  await page.route('**/me/profile', async (route) => {
    const patch = route.request().postDataJSON()
    state = { ...state, ...patch }
    await route.fulfill({ json: { data: { ...state, autoShareSolutions: true } } })
  })
  await page.route('**/community/me/entries*', route => route.fulfill({ json: { data: { items: [], nextCursor: null } } }))
  await page.route('**/community/entries?*', route => {
    const section = new URL(route.request().url()).searchParams.get('profileSection')
    const items = sparse ? section === 'posts' ? [post, { ...post, id: 'second', body: 'My first two exercises are done. Next up: functions.' }] : [] : section === 'media' ? [featured, video] : section === 'created' ? [solution, { ...solution, id: 'solution2', link: { ...solution.link, title: 'React task board' }, kind: 'PROJECT_SOLUTION' }] : [post]
    return route.fulfill({ json: { data: { items: items.map((item) => ({ ...item, author: { ...author, username: state.username, isOwner: owner } })), nextCursor: null } } })
  })
  await page.route('**/community/entries/*', route => {
    const id = new URL(route.request().url()).pathname.split('/').at(-1)
    return route.fulfill({ json: { data: { ...(id === 'featured' ? featured : solution), id, author: { ...author, isOwner: owner } } } })
  })
  await page.route('https://i.ytimg.com/**', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540"><rect width="960" height="540" fill="#152d3d"/><rect x="510" y="70" width="390" height="400" rx="20" fill="#21465a"/><text x="65" y="170" font-family="monospace" font-size="22" fill="#75c9c8">BUILD WITH MAYA</text><text x="65" y="250" font-family="sans-serif" font-size="54" fill="white">Small projects.</text><text x="65" y="320" font-family="sans-serif" font-size="54" fill="white">Big ideas.</text><text x="580" y="300" font-family="monospace" font-size="92" fill="#8ed8d3">{ }</text></svg>' }))
  await page.goto(`/${state.username}`)
  await expect(page.getByRole('heading', { name: state.displayName, exact: true })).toBeVisible()
  return () => state
}

for (const width of [1440, 390]) {
  test(`creator profile hierarchy and deduplication at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 })
    await setup(page)
    await expect(page.getByRole('heading', { name: 'Build small. Understand deeply.' })).toHaveCount(1)
    await expect(page.getByRole('heading', { name: 'A tiny task queue' })).toBeVisible()
    await expect(page.getByText('Task queue — Dec 19, 2026')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Follow', exact: true })).toBeVisible()
    await expect(page.getByRole('checkbox')).toHaveCount(0)
    await expect(page.getByRole('tab')).toHaveCount(0)
    await expect(page.getByText('18 of 24 exercises completed', { exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    if (width < 1024) {
      const posts = await page.getByRole('region', { name: 'Posts', exact: true }).boundingBox()
      const rail = await page.getByRole('complementary', { name: 'About and learning progress' }).boundingBox()
      expect(rail!.y).toBeGreaterThan(posts!.y)
    }
    await page.screenshot({ path: testInfo.outputPath(`creator-${width}.png`), fullPage: true })
  })
  test(`sparse profile has no empty showcases at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 })
    await setup(page, { sparse: true })
    await expect(page.getByRole('region', { name: 'Videos & resources' })).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Created work' })).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Posts', exact: true }).locator('article')).toHaveCount(2)
    await expect(page.getByText('No videos yet')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath(`newcomer-${width}.png`), fullPage: true })
  })
}

test('owner edits identity in a keyboard-accessible dialog and features work', async ({ page }) => {
  const state = await setup(page, { owner: true })
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  await page.getByRole('button', { name: 'Edit profile', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit profile' })
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Display name', { exact: true }).fill('Maya Builds')
  await dialog.getByLabel('Headline', { exact: true }).fill('Teaching through tiny projects')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Maya Builds', exact: true })).toBeVisible()
  expect(state().username).toBe('maya')
  await expect(page.getByRole('button', { name: 'Edit profile', exact: true })).toBeFocused()
  await page.getByRole('button', { name: 'Remove from featured' }).click()
  await expect(page.getByRole('region', { name: 'Featured work' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Feature on profile' }).first().click()
  await expect(page.getByRole('region', { name: 'Featured work' })).toBeVisible()
  await page.getByRole('button', { name: 'Create post', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'New post' })).toBeVisible()
})
