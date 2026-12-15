import { expect, test, type Page } from '@playwright/test'

const question = (id: string, prompt: string) => ({
  id, revision: 1, type: 'multiple-choice', prompt, skills: ['javascript.http_methods'],
  options: [{ id: 'get', label: 'GET' }, { id: 'post', label: 'POST' }],
})

const lesson = {
  id: 'http-methods-and-status', revision: 2, title: 'HTTP methods', summary: 'What each method means.',
  objectives: ['Choose a method by what a request does.'], difficulty: 'beginner', technologies: ['HTTP'], skills: ['javascript.http_methods'],
  readingMinutes: 2,
  subject: { id: 'engineering.http', title: 'Web & HTTP' },
  topic: { id: 'http-messages', title: 'Requests and responses', lessons: [] },
  sections: [
    { id: 'methods', title: 'HTTP methods', blocks: [
      { kind: 'prose', text: 'GET reads.\n\nPOST creates.' },
      { kind: 'terms', items: [{ term: 'Safe', definition: 'Changes nothing on the server.' }] },
      { kind: 'sequence', caption: 'A lost reply.', participants: [{ id: 'browser', label: 'Browser' }, { id: 'api', label: 'API' }], steps: [
        { from: 'browser', to: 'api', label: 'POST /orders', tone: 'concept', lost: false },
        { from: 'api', to: 'browser', label: '201 Created', tone: 'server-error', lost: true, note: 'The reply never arrives.' },
      ] },
      { kind: 'example', title: 'Twice', code: { language: 'javascript', source: 'console.log(2)' }, output: '2', walkthrough: 'It logs 2.' },
      { kind: 'check', question: 'q1' },
    ] },
  ],
  misconceptions: [],
  takeaways: [],
  reinforcement: ['q2'],
  questions: [question('q1', 'Which method is a safe read?'), question('q2', 'Which method should list articles?')],
  prerequisites: [],
  related: { learn: [{ id: 'js-http-method-084', title: 'Method Intent', path: '/learn/x/y/js-http-method-084' }], projects: [], interview: [], knowledge: [] },
  next: { id: 'http-retries', title: 'Retrying requests safely', path: '/knowledge/lessons/http-retries' },
}

async function mockLesson(page: Page, answered: string[] = []) {
  await page.route('**/knowledge-lessons/http-methods-and-status', (route) => route.fulfill({ json: { data: lesson } }))
  await page.route('**/modes/knowledge', (route) => route.fulfill({ json: { data: { items: [] } } }))
  await page.route('**/knowledge/answers', async (route) => {
    const body = route.request().postDataJSON() as { questionId: string; selectedOptionIds: string[] }
    answered.push(body.questionId)
    const correct = body.selectedOptionIds[0] === 'get'
    await route.fulfill({ status: 201, json: { data: { correct, explanation: 'GET reads without changing state.', expected: ['get'], duplicate: false,
      feedback: { get: 'GET only reads.', ...(correct ? {} : { post: 'POST creates something.' }) } } } })
  })
}

test('a Knowledge module can be read without answering anything', async ({ page }) => {
  const answered: string[] = []
  await mockLesson(page, answered)
  await page.goto('/knowledge/lessons/http-methods-and-status')
  await expect(page.getByRole('heading', { level: 1, name: 'HTTP methods' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Web & HTTP')
  await expect(page.getByText('Changes nothing on the server.')).toBeVisible()
  await expect(page.getByText('A lost reply.')).toBeVisible()
  await expect(page.getByText('Figure 1', { exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Output')).toContainText('2')
  await expect(page.getByRole('link', { name: 'Method Intent' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Next: Retrying requests safely' })).toHaveText('Next →')
  await expect(page.locator('.kl-pager__title', { hasText: 'Retrying requests safely' })).toBeVisible()
  // A focused module: no contents rail, objectives box, summaries or question counters.
  await expect(page.getByRole('navigation', { name: 'In this lesson' })).toHaveCount(0)
  await expect(page.getByText(/Question \d of \d/)).toHaveCount(0)
  await expect(page.getByText(/min read/)).toHaveCount(0)
  expect(answered).toEqual([])
})

test('a sequence diagram can be stepped through one message at a time', async ({ page }) => {
  await mockLesson(page)
  await page.goto('/knowledge/lessons/http-methods-and-status')
  const figure = page.locator('.kf--sequence')
  await expect(figure.getByText('The reply never arrives.')).toBeVisible()
  await figure.getByRole('button', { name: 'Step through it' }).click()
  await expect(figure.getByText('Step 1 of 2.')).toBeVisible()
  await figure.getByRole('button', { name: 'Next →' }).click()
  await expect(figure.locator('.kf-seq__status')).toContainText('Step 2 of 2. The reply never arrives.')
  await expect(figure.getByRole('button', { name: 'Next →' })).toBeDisabled()
  await figure.getByRole('button', { name: 'Show all' }).click()
  await expect(figure.getByRole('button', { name: 'Step through it' })).toBeVisible()
})

test('module questions explain each answer at once and complete the module', async ({ page }) => {
  const answered: string[] = []
  await mockLesson(page, answered)
  await page.goto('/knowledge/lessons/http-methods-and-status')
  const check = page.getByRole('article', { name: 'Which method is a safe read?' })
  await check.getByLabel('POST').check()
  await expect(check.locator('.question-option', { hasText: 'POST' })).toHaveClass(/is-wrong/)
  await expect(check.getByRole('status')).toContainText('POST creates something.')
  // One explanation, for the chosen answer: the correct answer's note is not repeated beside it.
  await expect(check.getByText('GET only reads.')).toHaveCount(0)
  await check.getByLabel('GET').check()
  await expect(check.locator('.question-option', { hasText: 'GET' })).toHaveClass(/is-correct/)
  await expect(check.locator('.question-option', { hasText: 'POST' })).not.toHaveClass(/is-wrong/)
  await expect(check.getByRole('status')).toContainText('GET only reads.')

  await page.getByRole('article', { name: 'Which method should list articles?' }).getByLabel('GET').check()
  // Completion is still recorded, without a status line under the title.
  await expect(page.locator('.kl-hero__state')).toHaveCount(0)
  expect(answered).toEqual(['q1', 'q1', 'q2'])
})

test('visits are remembered on the device without any reading prompt on screen', async ({ page }) => {
  await mockLesson(page)
  await page.goto('/knowledge/lessons/http-methods-and-status')
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('code-trainer:knowledge-reading:v1:http-methods-and-status') ?? '{}').visits)).toBe(1)
  await page.reload()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('code-trainer:knowledge-reading:v1:http-methods-and-status') ?? '{}').visits)).toBe(2)
  await expect(page.getByRole('link', { name: /Continue where you left off/ })).toHaveCount(0)
})

test('the catalog lists modules and practice sets as the same simple rows as Learn and Projects', async ({ page }) => {
  await mockLesson(page)
  await page.unroute('**/modes/knowledge')
  await page.route('**/modes/knowledge', (route) => route.fulfill({ json: { data: { mode: 'knowledge', title: 'Knowledge', items: [
    { id: 'http-methods-and-status', title: 'HTTP methods', summary: 'What each method means.', kind: 'lesson', topic: 'engineering.http', completed: true },
    { id: 'http-retries', title: 'Retrying requests safely', summary: 'Idempotency.', kind: 'lesson', topic: 'engineering.http' },
    { id: 'http-review', title: 'HTTP review', summary: 'Older questions.', topic: 'engineering.http' },
  ] } } }))
  await page.goto('/knowledge?topic=engineering.http')
  const rows = page.locator('.catalog-items .catalog-item-link')
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0)).toHaveClass(/is-completed/)
  await expect(rows.nth(0)).toHaveAttribute('href', '/knowledge/lessons/http-methods-and-status')
  await expect(rows.nth(2)).toHaveAttribute('href', '/knowledge/quiz/http-review')
  await expect(page.getByText('What each method means.')).toHaveCount(0)
  await expect(page.getByText(/Pick up where you left off/)).toHaveCount(0)
})

test('a correct answer is shown again, with its explanation, when the reader comes back', async ({ page }) => {
  await mockLesson(page)
  await page.goto('/knowledge/lessons/http-methods-and-status')
  const check = page.getByRole('article', { name: 'Which method is a safe read?' })
  await check.getByLabel('GET').check()
  await expect(check.getByRole('status')).toContainText('GET only reads.')
  await page.reload()
  const again = page.getByRole('article', { name: 'Which method is a safe read?' })
  await expect(again.getByLabel('GET')).toBeChecked()
  await expect(again.locator('.question-option', { hasText: 'GET' })).toHaveClass(/is-correct/)
  await expect(again.getByRole('status')).toContainText('GET only reads.')
})

test('read-along pauses, seeks by sentence and cancels on navigation', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __interviewFakeSpeech: unknown }).__interviewFakeSpeech = {
      spoken: [], nextTranscript: '', local: true, delayMs: 10000, cancelled: 0,
    }
  })
  await mockLesson(page)
  await page.goto('/knowledge/lessons/http-methods-and-status')
  const spoken = () => page.evaluate(() => (window as unknown as { __interviewFakeSpeech: { spoken: string[]; cancelled: number } }).__interviewFakeSpeech)
  await expect(page.getByRole('button', { name: 'Play lesson audio' })).toBeVisible()
  expect((await spoken()).spoken).toEqual([])
  await page.getByRole('button', { name: 'Play lesson audio' }).click()
  await expect(page.locator('.kl-sentence.is-current')).toHaveText('GET reads.')
  await page.getByRole('button', { name: 'Pause lesson audio' }).click()
  await expect(page.getByRole('button', { name: 'Resume lesson audio' })).toBeVisible()
  await page.locator('[data-narration-index="1"]').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.kl-sentence.is-current')).toHaveText('POST creates.')
  await page.getByRole('button', { name: 'Resume lesson audio' }).click()
  expect((await spoken()).spoken).toEqual(['GET reads.', 'POST creates.'])
  await page.getByRole('link', { name: 'Next: Retrying requests safely' }).click()
  await expect.poll(async () => (await spoken()).cancelled).toBe(2)
})

test('read-along speaks prose only and can replay after finishing', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __interviewFakeSpeech: unknown }).__interviewFakeSpeech = {
      spoken: [], nextTranscript: '', local: true,
    }
  })
  await mockLesson(page)
  await page.goto('/knowledge/lessons/http-methods-and-status')
  await page.getByRole('button', { name: 'Play lesson audio' }).click()
  await expect(page.getByRole('button', { name: 'Replay lesson audio' })).toBeVisible()
  await expect(page.locator('.kl-sentence.is-current')).toHaveCount(0)
  expect(await page.evaluate(() => (window as unknown as { __interviewFakeSpeech: { spoken: string[] } }).__interviewFakeSpeech.spoken)).toEqual(['GET reads.', 'POST creates.'])
})
