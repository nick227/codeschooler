import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

async function mockCreateScoreRoutes(page: Page) {
  await page.route('**/challenges/js-create-variable-004', async (route) => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ data: {
      id: 'js-create-variable-004', revision: 1, language: 'javascript', title: 'Create a Score',
      instruction: 'Create a variable named score and give it the value 10.', starterCode: '',
      skills: ['javascript.variables'],
      references: [
        {
          title: 'Declaring a Variable with `const`',
          summary: 'Creates a named binding in scope.',
          relevance: 'Declare `score` and bind `10`.',
        },
      ],
      guidance: 'guided', requiresRun: false,
      checks: [{ type: 'variableExists', name: 'score' }, { type: 'variableEquals', name: 'score', value: 10 }],
      reward: { xp: 20 },
      runtime: {
        environment: 'worker',
        timeoutMs: 2000,
        maxOutputBytes: 16384,
        capabilities: { network: false, storage: false, timers: false, dom: false },
      },
    } }),
  }))
  await page.route('**/sections/getting-started', async (route) => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ data: { id: 'getting-started', title: 'Getting Started', description: 'Start here.', lessons: [{ id: 'variables', title: 'Variables', summary: 'Store a value.', challenges: [{ id: 'js-create-variable-004', title: 'Create a Score' }] }] } }),
  }))
}

test.beforeEach(async ({ context }) => {
  await context.route('**/auth/me', route => route.fulfill({ status: 401, json: { error: 'Unauthorized' } }))
  await context.route('**/modes/{projects,interview,knowledge}', route => route.fulfill({ json: { data: { items: [] } } }))
})

test('visitor reaches the variables editor without signing in', async ({ page }) => {
  await mockCreateScoreRoutes(page)

  await page.goto('/learn/javascript-fundamentals/getting-started/js-create-variable-004')
  await expect(page.getByRole('heading', { name: 'Create a Score' })).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Activity guide' })).toContainText('Create a variable named score and give it the value 10.')
  await expect(page.getByRole('textbox', { name: 'JavaScript code editor' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^run$/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /^submit$/i })).toBeVisible()
})

test('mobile keeps the goal, editor, symbols, and actions in document flow', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  await mockCreateScoreRoutes(page)

  await page.goto('/learn/javascript-fundamentals/getting-started/js-create-variable-004')
  const goal = page.getByRole('complementary', { name: 'Activity guide' })
  await expect(goal).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'JavaScript code editor' })).toBeVisible()
  await expect(page.locator('.coding-row')).toBeVisible()
  await page.getByRole('button', { name: /^submit$/i }).scrollIntoViewIfNeeded()
  await expect(page.getByRole('button', { name: /^run$/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /^submit$/i })).toBeVisible()
  await context.close()
})

test('beginner runtime denies network, storage, timers, and nested workers', async ({ page }) => {
  await page.goto('/')
  const runnerUrl = `/@fs${fileURLToPath(new URL('../../../packages/language-javascript/src/runner.ts', import.meta.url))}`
  const capabilities = await page.evaluate(async (url) => {
    // Exercise the actual bundled worker through the public runner instead of
    // relying on generated-function tests.
    const { execute } = await import(url)
    return execute('console.log(typeof fetch, typeof XMLHttpRequest, typeof WebSocket, typeof indexedDB, typeof setTimeout, typeof Worker)')
  }, runnerUrl)
  expect(capabilities.success).toBe(true)
  expect(capabilities.logs).toEqual(['undefined undefined undefined undefined undefined undefined'])
})

test('DOM runtime uses an opaque sandbox, CSP, caps, and tears down', async ({ page }) => {
  await page.goto('/')
  const runnerUrl = `/@fs${fileURLToPath(new URL('../../../packages/language-javascript/src/domRunner.ts', import.meta.url))}`
  const result = await page.evaluate(async (url) => {
    const frames: Array<{ sandbox: string | null; srcdoc: string }> = []
    const observer = new MutationObserver(() => {
      for (const frame of document.querySelectorAll('iframe[title="Isolated code preview runtime"]')) {
        frames.push({ sandbox: frame.getAttribute('sandbox'), srcdoc: (frame as HTMLIFrameElement).srcdoc })
      }
    })
    observer.observe(document.body, { childList: true })
    const { executeDom } = await import(url)
    const execution = await executeDom('console.log(document.querySelector("#preview-root") !== null, typeof setTimeout, typeof fetch, typeof XMLHttpRequest); try { localStorage.getItem("x") } catch (error) { console.log(error.name) }', { timeoutMs: 1000, maxOutputBytes: 512, capabilities: { dom: true } })
    await new Promise((resolve) => setTimeout(resolve, 0))
    observer.disconnect()
    return { execution, frames, remaining: document.querySelectorAll('iframe[title="Isolated code preview runtime"]').length }
  }, runnerUrl)
  expect(result.execution.success, JSON.stringify(result)).toBe(true)
  expect(result.execution.logs).toEqual(['true undefined undefined undefined', 'TypeError'])
  expect(result.frames.some((frame) => frame.sandbox === 'allow-scripts allow-forms')).toBe(true)
  expect(result.frames.some((frame) => frame.srcdoc.includes("default-src 'none'") && frame.srcdoc.includes("form-action 'none'"))).toBe(true)
  expect(result.remaining).toBe(0)
})

test('DOM runtime produces enriched snapshots, non-cloneable safety, errors, and isolated per-test logs', async ({ page }) => {
  await page.goto('/')
  const domRunnerUrl = `/@fs${fileURLToPath(new URL('../../../packages/language-javascript/src/domRunner.ts', import.meta.url))}`
  const evaluatorsUrl = `/@fs${fileURLToPath(new URL('../../../packages/evaluators/src/index.ts', import.meta.url))}`
  const outcomes = await page.evaluate(async ({ domUrl, evalUrl }) => {
    const { executeDom } = await import(domUrl)
    const { evaluateChecks, probesForChecks } = await import(evalUrl)
    const checks = [
      { type: 'outputEquals', value: 'top' },
      { type: 'functionReturns', name: 'fn', args: [1], value: 1 },
      { type: 'functionReturns', name: 'fn', args: [2], value: 2 },
      { type: 'functionReturns', name: 'fn', args: [3], value: 3 },
    ]
    const source = `
      console.log('top');
      function fn(n) {
        console.log('case', n);
        if (n === 1) return undefined;
        if (n === 2) throw new TypeError('dom boom');
        return function inner() {};
      }
    `
    const execution = await executeDom(source, {
      timeoutMs: 2000,
      maxOutputBytes: 4096,
      capabilities: { dom: true },
      probes: probesForChecks(checks),
    })
    return { executionLogs: execution.logs, outcomes: evaluateChecks(checks, execution) }
  }, { domUrl: domRunnerUrl, evalUrl: evaluatorsUrl })

  expect(outcomes.executionLogs).toEqual(['top'])
  expect(outcomes.outcomes[0]).toMatchObject({ status: 'passed', passed: true })
  expect(outcomes.outcomes[1]).toMatchObject({ status: 'failed', actual: { kind: 'undefined' }, logs: ['case 1'] })
  expect(outcomes.outcomes[2]).toMatchObject({ status: 'error', error: { name: 'TypeError', message: 'TypeError: dom boom' }, logs: ['case 2'] })
  expect(outcomes.outcomes[3]).toMatchObject({ status: 'failed', actual: { kind: 'function', name: 'inner' }, logs: ['case 3'] })
})

test('creating an account merges local progress once without sending XP', async ({ page }) => {
  await page.route('**/auth/me', (route) => route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Unauthorized' }) }))
  await page.route('**/auth/register', (route) => route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ data: { id: 'u1', email: 'learner@example.com', displayName: 'Learner', createdAt: new Date().toISOString() } }) }))
  let mergeBody: Record<string, unknown> | undefined
  await page.route('**/progress/merge', async (route) => {
    mergeBody = route.request().postDataJSON() as Record<string, unknown>
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data: { alreadyMerged: false, draftsMerged: 1, evidenceMerged: 1, rewardsGranted: 1 } }) })
  })
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.setItem('code-trainer:draft:v1:transfer', JSON.stringify({ schemaVersion: 1, challengeId: 'transfer', contentRevision: 1, source: 'const total = 3', updatedAt: new Date().toISOString() }))
    localStorage.setItem('code-trainer:evidence:v1:event-1', JSON.stringify({ clientEventId: 'event-1', challengeId: 'transfer', contentRevision: 1, kind: 'TRANSFER', result: 'INDEPENDENT_SUCCESS', hintsUsed: 0, attempts: 1, occurredAt: new Date().toISOString() }))
  })
  await page.getByRole('button', { name: 'Save progress' }).click()
  await page.getByLabel('Display name').fill('Learner')
  await page.getByLabel('Email').fill('learner@example.com')
  await page.getByLabel('Password').fill('a-secure-password')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect.poll(() => mergeBody).toBeTruthy()
  expect(JSON.stringify(mergeBody)).not.toContain('xpAwarded')
  expect(JSON.stringify(mergeBody)).not.toContain('"xp"')
  expect(await page.evaluate(() => localStorage.getItem('code-trainer:draft:v1:transfer'))).toBeNull()
})

test('Retired project URLs redirect to their new homes', async ({ page }) => {
  await page.route('**/legacy/locations/js-project-cache-kv-001', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data: { trackId: 'javascript-fundamentals', sectionId: 'databases-and-data', challengeId: 'js-data-kv-089' } }) }))
  await page.goto('/projects/js-project-cache-kv-001')
  await expect(page).toHaveURL(/\/learn\/javascript-fundamentals\/databases-and-data\/js-data-kv-089/)
})

test('Old per-milestone project URLs open the multi-file workspace', async ({ page }) => {
  await page.route('**/legacy/locations/**', (route) => route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'Not found' }) }))
  await page.route('**/modes/projects', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data: { mode: 'projects', items: [
    { id: 'js-project-tip-calculator', title: 'Tip Calculator', summary: 'Split a bill.', challengeId: 'js-project-tip-calculator-bill', milestoneChallengeIds: ['js-project-tip-calculator-bill', 'js-project-tip-calculator-split'], skills: [], topic: 'dom.manipulation' },
  ] } }) }))
  await page.route('**/projects/js-project-tip-calculator', (route) => route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }))
  await page.goto('/projects/js-project-tip-calculator-split')
  await expect(page).toHaveURL(/\/projects\/v2\/js-project-tip-calculator$/)
})

test('Legacy Interview URLs redirect into Learn when the challenge exists there', async ({ page }) => {
  await page.route('**/legacy/locations/js-interview-two-sum-hash-001', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data: { trackId: 'javascript-fundamentals', sectionId: 'leetcode-challenges', challengeId: 'js-interview-two-sum-hash-001' } }) }))
  await page.goto('/interview/js-interview-two-sum-hash-001')
  await expect(page).toHaveURL(/\/learn\/javascript-fundamentals\/leetcode-challenges\/js-interview-two-sum-hash-001/)
})

test('Knowledge checks each answer as it is chosen, authoritatively, with answer-specific feedback', async ({ page }) => {
  await page.route('**/quiz-sets/variables-concept-check', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data: {
    id: 'variables-concept-check', revision: 1, title: 'Variables Concept Check', description: 'Check your understanding.', purpose: 'concept-check',
    questions: [{ id: 'q1', revision: 1, type: 'multiple-choice', prompt: 'What value is stored?', skills: ['javascript.variables'], options: [{ id: 'eight', label: '8' }, { id: 'six', label: '6' }] }],
  } }) }))
  const submitted: Array<Record<string, unknown>> = []
  await page.route('**/knowledge/answers', async (route) => {
    const body = route.request().postDataJSON() as { selectedOptionIds: string[] }
    submitted.push(body)
    const correct = body.selectedOptionIds[0] === 'eight'
    await route.fulfill({ status: 201, json: { data: { correct, explanation: 'A computed value.', expected: ['eight'], duplicate: false,
      feedback: { eight: '3 + 5 is evaluated before it is stored.', ...(correct ? {} : { six: 'Six would need 3 + 3.' }) } } } })
  })
  await page.goto('/knowledge/quiz/variables-concept-check')
  await expect(page.getByRole('button', { name: 'Check answers' })).toHaveCount(0)
  await page.getByLabel('6').check()
  await expect(page.getByRole('status')).toHaveText('Not quite')
  await expect(page.getByText('Six would need 3 + 3.')).toBeVisible()
  await expect(page.getByText('3 + 5 is evaluated before it is stored.')).toBeVisible()
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByLabel('8').check()
  await expect(page.getByRole('status')).toHaveText('That’s right')
  await expect(page.getByRole('heading', { name: 'You have worked through this set' })).toBeVisible()
  expect(submitted.map((body) => body.selectedOptionIds)).toEqual([['six'], ['eight']])
  expect(submitted[0]).not.toHaveProperty('correct')
})

test('Knowledge checks a matching question once every row is chosen and marks each row', async ({ page }) => {
  await page.route('**/quiz-sets/http-status-comparison', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data: {
    id: 'http-status-comparison', revision: 1, title: 'HTTP Status Comparison', description: 'Status classes.', purpose: 'knowledge',
    questions: [
      { id: 'm1', revision: 1, type: 'matching', prompt: 'Match each status code to its class.', skills: ['javascript.http_status'],
        left: [{ id: 's200', label: '200' }, { id: 's404', label: '404' }], right: [{ id: 'success', label: 'Success (2xx)' }, { id: 'client', label: 'Client error (4xx)' }] },
    ],
  } }) }))
  const bodies: Array<Record<string, unknown>> = []
  await page.route('**/knowledge/answers', async (route) => {
    bodies.push(route.request().postDataJSON() as Record<string, unknown>)
    await route.fulfill({ status: 201, json: { data: { correct: false, explanation: '2xx succeed; 4xx blame the request.', expected: ['s200:success', 's404:client'], duplicate: false,
      feedback: { s200: '200 starts with 2: it worked.', s404: '404 starts with 4: nothing is there.' } } } })
  })
  await page.goto('/knowledge/quiz/http-status-comparison')
  await expect(page.getByRole('radio', { name: 'True' })).toHaveCount(0)
  await page.locator('select[data-left-id="s200"]').selectOption('client')
  expect(bodies).toHaveLength(0)
  await page.locator('select[data-left-id="s404"]').selectOption('success')
  await expect(page.getByRole('status')).toHaveText('Not quite')
  await expect(page.getByText('Correct: Success (2xx)')).toBeVisible()
  await expect(page.getByText('404 starts with 4: nothing is there.')).toBeVisible()
  expect(bodies.map((body) => body.selectedOptionIds)).toEqual([['s200:client', 's404:success']])
})

test('Knowledge topic teaches before it asks, and answers explain themselves', async ({ page }) => {
  const question = (id: string, prompt: string) => ({ id, revision: 1, type: 'multiple-choice', prompt, skills: ['javascript.http_methods'], options: [{ id: 'get', label: 'GET' }, { id: 'post', label: 'POST' }] })
  await page.route('**/knowledge-topics/http-methods-and-status', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data: {
    id: 'http-methods-and-status', revision: 1, category: 'engineering.http', order: 1, title: 'HTTP methods and status codes', summary: 'Read requests and responses.',
    prerequisites: [], skills: ['javascript.http_methods'],
    sections: [
      { id: 'methods', title: 'Methods state intent', body: 'GET reads.\n\nPOST creates.', terms: [{ term: 'Safe', definition: 'Changes nothing.' }],
        figure: { kind: 'bands', caption: 'Status classes.', bands: [{ label: '2xx', title: 'Success', description: 'It worked.', examples: ['200 OK'], tone: 'success' }, { label: '4xx', title: 'Client error', description: 'Fix it.', examples: [], tone: 'client-error' }] },
        check: 'q1' },
      { id: 'retries', title: 'Retries', body: 'Only idempotent requests are safe to retry.', terms: [],
        example: { title: 'Twice', code: { language: 'javascript', source: 'console.log(2)' }, output: '2', walkthrough: 'It logs 2.' } },
      { id: 'client', title: 'Client', body: 'Check response.ok.', terms: [] },
    ],
    misconceptions: [{ belief: 'fetch throws on 404.', reality: 'It resolves.', fix: 'Check ok.' }, { belief: 'GET can delete.', reality: 'It must be safe.', fix: 'Use DELETE.' }],
    takeaways: ['GET is safe.', 'Check ok.'],
    questions: [question('q1', 'Which method is a safe read?'), question('q2', 'Which method should list articles?')],
    related: { learn: [{ id: 'js-http-method-084', title: 'Method Intent', path: '/learn/x/y/js-http-method-084' }], projects: [] },
  } }) }))
  await page.route('**/modes/knowledge', (route) => route.fulfill({ json: { data: { items: [] } } }))
  const answered: string[] = []
  await page.route('**/knowledge/answers', async (route) => {
    const body = route.request().postDataJSON() as { questionId: string; selectedOptionIds: string[] }
    answered.push(body.questionId)
    const correct = body.selectedOptionIds[0] === 'get'
    await route.fulfill({ status: 201, json: { data: { correct, explanation: 'GET reads without changing state.', expected: ['get'], duplicate: false,
      feedback: { get: 'GET only reads.', ...(correct ? {} : { post: 'POST creates something.' }) } } } })
  })
  await page.goto('/knowledge/topics/http-methods-and-status')
  await expect(page.getByRole('heading', { level: 1, name: 'HTTP methods and status codes' })).toBeVisible()
  await expect(page.getByText('Figure 1', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Output')).toContainText('2')
  await expect(page.getByRole('heading', { name: 'Common mistakes' })).toBeVisible()

  const check = page.getByRole('article', { name: 'Check yourself' })
  await check.getByLabel('POST').check()
  await expect(check.getByRole('status')).toHaveText('Not quite')
  await expect(check.getByText('POST creates something.')).toBeVisible()
  await expect(check.getByText('GET reads without changing state.')).toBeVisible()
  await check.getByRole('button', { name: 'Try again' }).click()
  await check.getByLabel('GET').check()
  await expect(check.getByRole('status')).toHaveText('That’s right')

  await page.getByRole('article', { name: 'Practice 1 of 1' }).getByLabel('GET').check()
  await expect(page.getByRole('heading', { name: 'Topic complete' })).toBeVisible()
  await expect(page.getByText('2 of 2 questions correct')).toBeVisible()
  expect(answered).toEqual(['q1', 'q1', 'q2'])
})

test('completion shows a toast while preserving editor focus and undo history', async ({ page }) => {
  await mockCreateScoreRoutes(page)

  await page.route('**/attempts', (route) => route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }))
  await page.goto('/learn/javascript-fundamentals/getting-started/js-create-variable-004')
  const editor = page.getByRole('textbox', { name: 'JavaScript code editor' })
  await editor.fill('const score = 10')
  await expect(page.getByRole('region', { name: 'Program diagnostics' })).toContainText('Not run yet')
  await editor.press('ControlOrMeta+Shift+Enter')
  await expect(page.getByRole('region', { name: 'Program diagnostics' })).toContainText('2 of 2 tests passed')
  await expect(page.locator('.completion-toast')).toContainText('+20 XP earned')
  await expect(editor).toBeFocused()
  await expect(editor).toHaveText('const score = 10')
  await expect(page.getByRole('link', { name: 'Continue to next lesson' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Submitted' })).toBeDisabled()
  await expect(page.locator('.completion-toast')).toBeHidden({ timeout: 6000 })
  await expect(editor).toBeFocused()
  await editor.press('ControlOrMeta+z')
  await expect(editor).toHaveText('')
})

test('Learn workspace appends hints 1 through 4 and preserves them across edits', async ({ page }) => {
  await mockCreateScoreRoutes(page)
  await page.route('**/assistant/hint', async (route) => {
    const body = route.request().postDataJSON() as { previousHintLevel: number; userRequestedReveal: boolean }
    const level = body.userRequestedReveal ? 4 : body.previousHintLevel + 1
    const messages: Record<number, string> = {
      1: 'A variable names a value in memory so your program can read `score` later.',
      2: 'Use `const` when the binding does not need reassignment, followed by `=` and `10`.',
      3: 'Write a declaration with `const`, the identifier `score`, and the number `10`.',
      4: 'Declaring `score` with `const` binds it to `10` without extra quotes.\n\n```js\nconst score = 10\n```',
    }
    await route.fulfill({ json: { data: { level, message: messages[level] } } })
  })

  await page.goto('/learn/javascript-fundamentals/getting-started/js-create-variable-004')
  await page.getByRole('tab', { name: 'Hints' }).click()
  await page.getByRole('button', { name: 'Show first hint' }).click()
  await expect(page.locator('.hint-output-box')).toHaveCount(1)
  await expect(page.locator('.hint-output-box').nth(0)).toContainText('A variable names a value in memory')

  await page.getByRole('textbox', { name: 'JavaScript code editor' }).fill('const score = 5')
  await expect(page.locator('.hint-output-box')).toHaveCount(1)

  await page.getByRole('button', { name: 'Next hint' }).click()
  await expect(page.locator('.hint-output-box')).toHaveCount(2)
  await expect(page.locator('.hint-output-box').nth(0)).toContainText('A variable names a value in memory')
  await expect(page.locator('.hint-output-box').nth(1)).toContainText('Use const when the binding')

  await page.getByRole('button', { name: 'Next hint' }).click()
  await expect(page.locator('.hint-output-box')).toHaveCount(3)

  await page.getByRole('button', { name: 'Show worked solution' }).click()
  await page.getByRole('button', { name: 'Show solution' }).click()
  await expect(page.locator('.hint-output-box')).toHaveCount(4)
  await expect(page.locator('.hint-output-box').nth(0)).toContainText('A variable names a value in memory')
  await expect(page.locator('.hint-output-box').nth(3)).toContainText('Declaring score with const')
  await expect(page.locator('.hint-code-block')).toContainText('const score = 10')
  await expect(page.getByRole('button', { name: 'Show worked solution' })).toHaveCount(0)
})
