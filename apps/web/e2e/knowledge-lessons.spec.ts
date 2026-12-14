import { expect, test, type Page } from '@playwright/test'

const question = (id: string, prompt: string) => ({
  id, revision: 1, type: 'multiple-choice', prompt, skills: ['javascript.http_methods'],
  options: [{ id: 'get', label: 'GET' }, { id: 'post', label: 'POST' }],
})

const lesson = {
  id: 'http-methods-and-status', revision: 1, title: 'HTTP methods and status codes', summary: 'Read requests and responses.',
  objectives: ['Choose a method by what a request does.'], difficulty: 'beginner', technologies: ['HTTP/1.1'], skills: ['javascript.http_methods'],
  readingMinutes: 9,
  subject: { id: 'engineering.http', title: 'Web & HTTP' },
  topic: { id: 'http-messages', title: 'Requests and responses', lessons: [] },
  sections: [
    { id: 'methods', title: 'Methods state intent', blocks: [
      { kind: 'prose', text: 'GET reads.\n\nPOST creates.' },
      { kind: 'terms', items: [{ term: 'Safe', definition: 'Changes nothing on the server.' }] },
      { kind: 'bands', caption: 'Status classes.', bands: [
        { label: '2xx', title: 'Success', description: 'It worked.', examples: ['200 OK'], tone: 'success' },
        { label: '4xx', title: 'Client error', description: 'Fix it.', examples: [], tone: 'client-error' },
      ] },
    ] },
    { id: 'retries', title: 'What you can safely retry', blocks: [
      { kind: 'prose', text: 'Only idempotent requests are safe to retry.' },
      { kind: 'sequence', caption: 'A lost reply.', participants: [{ id: 'browser', label: 'Browser' }, { id: 'api', label: 'API' }], steps: [
        { from: 'browser', to: 'api', label: 'POST /orders', tone: 'concept', lost: false },
        { from: 'api', to: 'browser', label: '201 Created', tone: 'server-error', lost: true, note: 'The reply never arrives.' },
      ] },
      { kind: 'example', title: 'Twice', code: { language: 'javascript', source: 'console.log(2)' }, output: '2', walkthrough: 'It logs 2.' },
      { kind: 'check', question: 'q1' },
    ] },
    { id: 'client', title: 'Client code', blocks: [{ kind: 'prose', text: 'Check response.ok.' }] },
  ],
  misconceptions: [{ belief: 'fetch throws on 404.', reality: 'It resolves.', fix: 'Check ok.' }],
  takeaways: ['GET is safe.'],
  reinforcement: ['q2'],
  questions: [question('q1', 'Which method is a safe read?'), question('q2', 'Which method should list articles?')],
  prerequisites: [],
  related: { learn: [{ id: 'js-http-method-084', title: 'Method Intent', path: '/learn/x/y/js-http-method-084' }], projects: [], interview: [], knowledge: [] },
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

test('a Knowledge lesson can be read end to end without answering anything', async ({ page }) => {
  const answered: string[] = []
  await mockLesson(page, answered)
  await page.goto('/knowledge/lessons/http-methods-and-status')
  await expect(page.getByRole('heading', { level: 1, name: 'HTTP methods and status codes' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Web & HTTP')
  await expect(page.getByText('9 min read')).toBeVisible()
  await expect(page.getByText('Changes nothing on the server.')).toBeVisible()
  await expect(page.getByText('Figure 1', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Output')).toContainText('2')
  await expect(page.getByRole('heading', { name: 'Common mistakes' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Remember' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Method Intent/ })).toBeVisible()
  // Nothing is locked behind the questions, and nothing was submitted by reading.
  await page.getByRole('link', { name: 'Client code' }).click()
  await expect(page.locator('#client')).toBeInViewport()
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

test('lesson questions explain each answer at once and complete the lesson', async ({ page }) => {
  const answered: string[] = []
  await mockLesson(page, answered)
  await page.goto('/knowledge/lessons/http-methods-and-status')
  const check = page.getByRole('article', { name: 'Check your understanding' })
  await check.getByLabel('POST').check()
  await expect(check.getByRole('status')).toHaveText('Not quite')
  await expect(check.getByText('POST creates something.')).toBeVisible()
  await expect(check.getByText('GET reads without changing state.')).toBeVisible()
  await check.getByRole('button', { name: 'Try again' }).click()
  await check.getByLabel('GET').check()
  await expect(check.getByRole('status')).toHaveText('That’s right')

  await page.getByRole('article', { name: 'Question 1 of 1' }).getByLabel('GET').check()
  await expect(page.getByRole('heading', { name: 'Lesson complete' })).toBeVisible()
  await expect(page.getByText('2 of 2 questions answered correctly')).toBeVisible()
  expect(answered).toEqual(['q1', 'q1', 'q2'])
})

test('reading is remembered on the device: marked read, and resumed where the reader left off', async ({ page }) => {
  await mockLesson(page)
  await page.goto('/knowledge/lessons/http-methods-and-status')
  await page.getByRole('button', { name: 'Mark lesson as read' }).click()
  await expect(page.getByText(/You marked this lesson read on/)).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.getElementById('client')!.getBoundingClientRect().top + window.scrollY - 40))
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('code-trainer:knowledge-reading:v1:http-methods-and-status') ?? '{}').position), { timeout: 8000 }).toBe('client')

  await page.reload()
  await expect(page.locator('.kl-hero__meta')).toContainText('Read')
  const resume = page.getByRole('link', { name: /Continue where you left off/ })
  await expect(resume).toContainText('Client code')
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('code-trainer:knowledge-reading:v1:http-methods-and-status') ?? '{}'))
  expect(stored.visits).toBe(2)
  // Reading never completes a lesson: that takes answers.
  await expect(page.getByRole('heading', { name: 'Lesson complete' })).toHaveCount(0)
})
