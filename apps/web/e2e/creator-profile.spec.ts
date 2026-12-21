import { expect, test, type Page } from '@playwright/test'

const now = '2026-12-19T12:00:00Z'
const author = { username: 'maya', avatarKey: 'wave', isOwner: false }
const baseEntry = { curriculumId: null, hasCustomTitle: true, matchesReference: false, likeCount: 12, commentCount: 0, viewerHasLiked: false, isPublished: true, createdAt: now, activityAt: now, author, media: [], link: null, activity: null }
const featured = { ...baseEntry, id: 'featured', kind: 'PROJECT_SOLUTION', title: 'React task board', body: null, link: { kind: 'project', title: 'React task board', href: '/projects/task-board' }, snapshot: { source: 'export function TaskBoard() {\n  const [tasks, setTasks] = useState([]);\n\n  function addTask(title) {\n    const task = { id: crypto.randomUUID(), title };\n    setTasks(current => [...current, task]);\n  }\n\n  return <TaskList tasks={tasks} onAdd={addTask} />;\n}' } }
const video = { ...baseEntry, id: 'video', kind: 'POST', title: 'JavaScript promises', body: 'Promise resolution and error handling.', media: [{ type: 'youtube', url: 'https://www.youtube.com/watch?v=abcdefghijk', videoId: 'abcdefghijk' }] }
const solution = { ...baseEntry, id: 'solution', kind: 'CHALLENGE_SOLUTION', title: 'Task queue — Dec 19, 2026', hasCustomTitle: false, body: null, link: { kind: 'challenge', title: 'Task queue', href: '/learn/javascript-fundamentals/getting-started/task-queue' }, snapshot: { source: 'const queue = [];\n\nexport function enqueue(task) {\n  queue.push(task);\n}\n\nexport async function run() {\n  for (const task of queue) {\n    await task();\n  }\n}' } }
const post = { ...baseEntry, id: 'post', kind: 'POST', title: null, hasCustomTitle: false, body: 'Added keyboard navigation and local storage to the task board. Source code is on GitHub.\n\n```typescript\nconst label = "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx";\n```' }
const profile = {
  username: 'maya', displayName: 'Maya Chen', headline: 'Frontend developer · React and TypeScript', bio: 'Frontend developer. React, TypeScript, and accessibility.', skills: ['TypeScript', 'React', 'Node.js', 'System Design'], links: { github: 'https://github.com/example', youtube: 'https://youtube.com/@example', website: 'https://example.com', support: 'https://patreon.com/example' }, avatarKey: 'wave', isPublic: true, isOwner: false, createdAt: '2026-02-01T00:00:00Z', featuredEntryId: 'featured', followerCount: 128, followingCount: 42, isFollowing: false, shippedCount: 6,
  learningProgress: { challenges: { completed: 85, total: 120 }, projects: { completed: 6, total: 10 }, knowledge: { read: 18, total: 24 } },
  stats: { totalXp: 2390, level: 24, completedChallengeCount: 85, mastery: [] },
  publishedSolutionCount: 3,
  learningSkills: [{ id: 'javascript.arrays', label: 'Array Methods', completed: 10, total: 10 }, { id: 'javascript.recursion', label: 'Recursion', completed: 3, total: 20 }],
  activity: { currentStreak: 7, activeDays: 35, questionsCorrect: 18, questionsAnswered: 24 },
  awards: [{ id: 'first', title: 'First solution', description: 'Completed a first exercise', unlocked: true, icon: '✓', xpBonus: 25 }, { id: 'builder', title: 'Builder', description: 'Completed a project', unlocked: true, icon: '◆', xpBonus: 50 }],
  curriculumProgress: [{ id: 'javascript-fundamentals', title: 'JavaScript Fundamentals', sectionId: 'getting-started', completed: 18, total: 24 }],
}

async function setup(page: Page, { owner = false, sparse = false } = {}) {
  let state = { ...profile, isOwner: owner, ...(sparse ? { displayName: 'Sam Rivera', username: 'sam', headline: 'JavaScript student', bio: null, skills: [], links: {}, featuredEntryId: null, followerCount: 2, followingCount: 5, shippedCount: 0, learningProgress: { challenges: { completed: 2, total: 120 }, projects: { completed: 0, total: 10 }, knowledge: { read: 0, total: 24 } }, stats: { totalXp: 40, level: 1, completedChallengeCount: 2, mastery: [] }, awards: [], curriculumProgress: [], learningSkills: [], publishedSolutionCount: 0 } : {}) }
  await page.route('**/auth/me', (route) => route.fulfill(owner ? { json: { data: { id: 'owner', username: state.username, displayName: state.displayName, isPublic: true, capabilities: [] } } } : { status: 401, json: {} }))
  await page.route('**/users/*', (route) => route.fulfill({ json: { data: state } }))
  await page.route('**/me/profile', async (route) => {
    const patch = route.request().postDataJSON()
    if (patch.username === 'taken') return route.fulfill({ status: 409, json: { error: 'That username is taken' } })
    state = { ...state, ...patch }
    if (patch.socialHandles) {
      const bases: Record<string, string> = { github: 'https://github.com/', youtube: 'https://www.youtube.com/@', patreon: 'https://www.patreon.com/', buymeacoffee: 'https://buymeacoffee.com/' }
      state.links = Object.fromEntries(Object.entries(patch.socialHandles as Record<string, string>).filter(([, v]) => v.trim()).map(([k, v]) => [k, bases[k] + v.trim().replace(/^@/, '')])) as typeof state.links
    }
    await route.fulfill({ json: { data: { ...state, autoShareSolutions: true } } })
  })
  await page.route('**/community/me/entries*', route => route.fulfill({ json: { data: { items: [], nextCursor: null } } }))
  await page.route('**/community/entries?*', route => {
    const section = new URL(route.request().url()).searchParams.get('profileSection')
    expect(section).not.toBe('created')
    const items = sparse ? section === 'posts' ? [post, { ...post, id: 'second', body: 'Completed the variables exercises. Working on functions next.' }] : [] : section === 'media' ? [video] : section === 'created' ? [featured, solution, { ...solution, id: 'solution2', link: { ...solution.link, title: 'React search filter' }, kind: 'PROJECT_SOLUTION' }] : [post]
    return route.fulfill({ json: { data: { items: items.map((item) => ({ ...item, author: { ...author, username: state.username, isOwner: owner } })), nextCursor: null } } })
  })
  await page.route('**/community/entries/*', route => { throw new Error(`Unexpected featured-entry request: ${route.request().url()}`) })
  await page.route('https://i.ytimg.com/**', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540"><rect width="960" height="540" fill="#15212b"/><rect width="960" height="42" fill="#22313d"/><text x="24" y="28" font-family="monospace" font-size="17" fill="#c1cbd3">TaskBoard.tsx</text><g font-family="monospace" font-size="23" fill="#d5e1e8"><text x="40" y="100">export function TaskBoard() {</text><text x="64" y="145">const [tasks, setTasks] = useState([]);</text><text x="64" y="215">function addTask(title) {</text><text x="88" y="260">setTasks([...tasks, { title, done: false }]);</text><text x="64" y="305">}</text><text x="64" y="375">return tasks.map(task =&gt; (</text><text x="88" y="420">&lt;Task key={task.id} task={task} /&gt;</text><text x="64" y="465">));</text><text x="40" y="510">}</text></g></svg>' }))
  await page.goto(`/${state.username}`)
  await expect(page.getByRole('heading', { name: state.username, exact: true })).toBeVisible()
  return () => state
}

for (const width of [1440, 390]) {
  test(`creator profile hierarchy and deduplication at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 })
    await setup(page)
    await expect(page.getByRole('heading', { name: 'React task board' })).toHaveCount(0)
    await expect(page.getByText('Featured', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Posts', exact: true })).toHaveCount(0)
    const progress = await page.getByRole('region', { name: 'Stats', exact: true }).boundingBox()
    const media = await page.getByRole('region', { name: 'Videos', exact: true }).boundingBox()
    expect(progress!.y).toBeLessThan(media!.y)
    await expect(page.getByText('Lessons marked read', { exact: true })).toBeVisible()
    expect(await page.locator('.creator-page *').evaluateAll((elements) => elements.some((element) => {
      const css = getComputedStyle(element)
      return css.backgroundImage.includes('gradient') || css.maskImage.includes('gradient')
    }))).toBe(false)
    await expect(page.getByRole('heading', { name: 'Task queue' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Shared Solutions', exact: true })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'My Shared Solutions', exact: true })).toHaveCount(0)
    await expect(page.getByText('Task queue — Dec 19, 2026')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Follow', exact: true })).toBeVisible()
    await expect(page.getByRole('checkbox')).toHaveCount(0)
    await expect(page.locator('[contenteditable]')).toHaveCount(0)
    await expect(page.getByRole('tab')).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Skills', exact: true })).toHaveCount(0)
    await expect(page.locator('.creator-about')).toHaveCount(0)
    await expect(page.locator('.creator-hero').getByRole('button', { name: /Post|Share/ })).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath(`creator-${width}.png`), fullPage: true })
  })
  test(`sparse profile has no empty showcases at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 })
    await setup(page, { sparse: true })
    await expect(page.getByRole('region', { name: 'Videos' })).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Shared Solutions' })).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Posts', exact: true }).locator('article')).toHaveCount(2)
    await expect(page.getByText('No videos yet')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath(`newcomer-${width}.png`), fullPage: true })
  })
}

for (const width of [1440, 390]) {
  test(`owner edits inline and posts without dialogs at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 })
    const state = await setup(page, { owner: true })
    const header = page.locator('.creator-hero')
    await expect(header.getByRole('checkbox', { name: 'Private profile' })).toHaveCount(1)
    await expect(header.getByRole('button', { name: /Post|Share/ })).toHaveCount(0)
    await expect(header.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /Feature|Unfeature/ })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Posts', exact: true })).toHaveCount(0)
    const about = header.getByRole('textbox', { name: 'About', exact: true })
    await about.fill('React and TypeScript tutorials.')
    await about.press('Control+Enter')
    await expect.poll(() => state().bio).toBe('React and TypeScript tutorials.')
    // The field stays locked until the save's response arrives.
    await expect(about).toHaveAttribute('aria-busy', 'false')
    await about.fill('Discard this change')
    await about.press('Escape')
    await expect(about).toHaveText('React and TypeScript tutorials.')
    expect(state().bio).toBe('React and TypeScript tutorials.')
    await header.getByRole('button', { name: 'Add Buy Me a Coffee', exact: true }).click()
    const account = header.getByRole('form', { name: 'Buy Me a Coffee account' })
    await account.getByRole('textbox', { name: 'Buy Me a Coffee username' }).fill('maya')
    await account.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(account).toHaveCount(0)
    await expect(header.getByRole('button', { name: 'Buy Me a Coffee', exact: true })).toBeFocused()
    await header.getByRole('button', { name: 'Buy Me a Coffee', exact: true }).click()
    await expect(account.getByRole('link', { name: 'Open' })).toHaveAttribute('href', 'https://buymeacoffee.com/maya')
    await account.getByRole('button', { name: 'Remove', exact: true }).click()
    await expect(header.getByRole('button', { name: 'Add Buy Me a Coffee', exact: true })).toBeVisible()
    expect(state().links).not.toHaveProperty('buymeacoffee')
    expect(state().links.github).toBe('https://github.com/example')
    const name = header.getByRole('textbox', { name: 'Name', exact: true })
    await name.fill('invalid name')
    await name.press('Enter')
    await expect(header.getByRole('alert')).toContainText('2–20')
    expect(state().username).toBe('maya')
    await name.fill('taken')
    await name.press('Enter')
    await expect(header.getByRole('alert')).toContainText('That username is taken')
    await expect(name).toHaveText('taken')
    expect(state().username).toBe('maya')
    await name.press('Escape')
    await expect(name).toHaveText('maya')
    await name.fill('maya_dev')
    await name.press('Enter')
    await expect(page).toHaveURL(/\/maya_dev$/)
    await expect(header.getByRole('heading', { name: 'maya_dev', exact: true })).toBeVisible()
    const composer = page.getByRole('region', { name: 'New post' })
    await expect(composer).toBeVisible()
    const composerBox = await composer.boundingBox()
    const firstPostBox = await page.getByRole('region', { name: 'Posts', exact: true }).locator('article').first().boundingBox()
    expect(Math.abs(firstPostBox!.y - (composerBox!.y + composerBox!.height))).toBeLessThanOrEqual(2)
    let postAttempts = 0
    await page.route('**/community/entries', async route => {
      postAttempts += 1
      if (postAttempts === 1) return route.fulfill({ status: 500, json: { error: { message: 'Could not publish' } } })
      const payload = route.request().postDataJSON()
      return route.fulfill({ status: 201, json: { data: { ...post, id: 'new-post', body: payload.body, author: { ...author, username: state().username, isOwner: true } } } })
    })
    await composer.getByLabel('Post text', { exact: true }).fill('New tutorial on React hooks.')
    await composer.getByRole('button', { name: 'Post', exact: true }).click()
    await expect(composer.getByRole('alert')).toBeVisible()
    await expect(composer.getByLabel('Post text', { exact: true })).toHaveValue('New tutorial on React hooks.')
    await composer.getByRole('button', { name: 'Post', exact: true }).click()
    await expect(composer.getByLabel('Post text', { exact: true })).toHaveValue('')
    await expect(page.getByRole('region', { name: 'Posts', exact: true }).getByText('New tutorial on React hooks.', { exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden')
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: testInfo.outputPath(`inline-owner-${width}.png`), fullPage: true })
    await header.getByRole('checkbox', { name: 'Private profile' }).check()
    await expect.poll(() => state().isPublic).toBe(false)
    // A private profile hides only the page from others; its owner can still post.
    await expect(composer).toBeVisible()
  })
}
