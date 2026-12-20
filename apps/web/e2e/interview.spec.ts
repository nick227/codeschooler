import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

// Interview V2 pilot acceptance (docs/25 §9, I04–I08). The API is stubbed, but
// every stub answers with the real InterviewService: the planner, Judgment
// (including the QuickJS authority for live coding) and the review summary.
const repoRoot = fileURLToPath(new URL('../../../', import.meta.url))
const fixtureScript = 'scripts/e2e-interview-fixture.ts'
const run = (args: string[], input?: unknown) => execFileSync('pnpm', ['exec', 'tsx', fixtureScript, ...args], { cwd: repoRoot, encoding: 'utf8', input: input === undefined ? '' : JSON.stringify(input) })

type ScriptItem = { id: string; format: string; question?: { type: string; options?: Array<{ id: string }> }; stages?: Array<{ question: { type: string } }> }
type Step = { item: ScriptItem; followUps: Array<{ when: string; item: ScriptItem }> }
type FixtureData = {
  catalog: unknown
  script: { steps: Step[]; plan: { options: Record<string, unknown> } }
  answers: Record<string, { selected?: string[]; source?: string; text?: string; stageSelections?: string[][] }>
}

const fixture = JSON.parse(run(['fixture', 'interview-frontend-javascript', 'mid', 'short', 'mock'])) as FixtureData
const itemMapOf = (fx: FixtureData) => new Map<string, ScriptItem>(fx.script.steps.flatMap((step) => [[step.item.id, step.item] as const, ...step.followUps.map((entry) => [entry.item.id, entry.item] as const)]))
const items = itemMapOf(fixture)
const followUpIds = new Set(fixture.script.steps.flatMap((step) => step.followUps.map((entry) => entry.item.id)))

async function stubApi(page: Page, requests: string[] = [], fx: FixtureData = fixture) {
  await page.route('**/auth/me', (route) => route.fulfill({ status: 401, json: { error: 'Unauthorized' } }))
  await page.route('**/telemetry**', (route) => route.fulfill({ status: 204, body: '' }))
  await page.route('**/interview/catalog', (route) => route.fulfill({ json: { data: fx.catalog } }))
  const post = (path: string, respond: (body: unknown) => unknown, status = 200) => page.route(`**/interview/${path}`, (route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    requests.push(path)
    return route.fulfill({ status, json: { data: respond(route.request().postDataJSON()) } })
  })
  await post('plans', (body) => {
    const req = body as { mode?: string; options?: { mode?: string } } | undefined
    const mode = req?.mode ?? req?.options?.mode
    if (!mode || mode === fx.script.plan.options.mode) return fx.script
    return {
      ...fx.script,
      plan: { ...fx.script.plan, options: { ...fx.script.plan.options, mode } },
    }
  }, 201)
  await post('evaluations', (body) => JSON.parse(run(['evaluate'], body)))
  await post('hints', (body) => JSON.parse(run(['hint'], body)))
  await post('reviews', (body) => JSON.parse(run(['review'], body)))
}

async function replaceEditor(page: Page, content: string) {
  await page.locator('.interview-coding .cm-content').click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(content)
}

async function answerChoice(page: Page, scope: ReturnType<Page['locator']>, type: string, selected: string[]) {
  if (type === 'ordering') {
    for (let target = 0; target < selected.length; target++) {
      for (;;) {
        const ids = await scope.locator('.question-ordering li').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-id')))
        const at = ids.indexOf(selected[target]!)
        if (at <= target) break
        await scope.locator(`.question-ordering li[data-id="${selected[target]}"]`).getByRole('button', { name: 'Move up' }).click()
      }
    }
  } else if (type === 'matching') {
    for (const pair of selected) {
      const [left, right] = pair.split(':')
      await scope.locator(`select[data-left-id="${left}"]`).selectOption(right!)
    }
  } else {
    for (const id of selected) await scope.locator(`.question-option input[value="${id}"]`).check()
  }
}

/** Fills the current question on screen without submitting. */
async function fillCurrent(page: Page, fx: FixtureData = fixture) {
  const activity = page.locator('.interview-activity')
  const itemId = (await activity.getAttribute('data-item-id'))!
  const item = itemMapOf(fx).get(itemId)!
  const answer = fx.answers[itemId]!
  if (item.format === 'choice') await answerChoice(page, activity, item.question!.type, answer.selected!)
  if (item.format === 'coding') {
    await replaceEditor(page, answer.source!)
    await page.getByRole('button', { name: 'Run', exact: true }).click()
    await expect(page.locator('.interview-coding__results.is-passed')).toBeVisible()
    await expect(page.locator('.interview-checks')).toHaveCount(0)
    await page.getByRole('button', { name: 'Show details' }).click()
    await expect(page.locator('.interview-checks .is-failed')).toHaveCount(0)
    await expect(page.locator('.interview-checks .is-passed').first()).toBeVisible()
    await page.getByRole('button', { name: 'Hide details' }).click()
  }
  if (item.format === 'short-response') await activity.locator('textarea').fill(answer.text!)
  if (item.format === 'factual') await activity.locator('.interview-response--factual input').fill(answer.text!)
  if (item.format === 'design') {
    for (let stage = 0; stage < item.stages!.length; stage++) {
      await answerChoice(page, activity, item.stages![stage]!.question.type, answer.stageSelections![stage]!)
      await page.getByRole('button', { name: 'Continue' }).click()
    }
    await activity.locator('textarea').fill(answer.text!)
  }
  return itemId
}

/** Answers the question on screen correctly, the way a candidate would. */
async function answerCurrent(page: Page, fx: FixtureData = fixture) {
  const itemId = await fillCurrent(page, fx)
  await page.getByRole('button', { name: 'Submit', exact: true }).click()
  await expect(page.getByRole('button', { name: /^(Next|Finish interview)$/ })).toBeVisible({ timeout: 20_000 })
  return itemId
}

async function startInterview(page: Page) {
  await page.goto('/interview')
  await expect(page.getByRole('heading', { name: 'Mock Interviews' })).toBeVisible()
  await page.getByRole('link', { name: /Frontend Developer \(JavaScript\)/ }).click()
  await page.getByRole('radio', { name: /^Mid/ }).check()
  await page.getByRole('radio', { name: /^Short/ }).check()
  await page.getByRole('radio', { name: /^Mock interview/ }).check()
  await page.getByRole('button', { name: 'Start interview' }).click()
  await expect(page).toHaveURL(/\/interview\/room\/local-/)
  await page.getByRole('button', { name: 'Start interview' }).click()
  await expect(page.locator('.interview-activity')).toBeVisible()
}

test.describe('Interview V2', () => {
  test('script sent to the browser carries no answers, explanations or key points', () => {
    const serialized = JSON.stringify(fixture.script)
    for (const secret of ['correctOptionIds', 'orderedItemIds', 'acceptedSolutions', 'keyPoints', 'modelAnswer', '"explanation"', '"hints":[']) expect(serialized).not.toContain(secret)
  })

  test('catalog keeps the shared two-column geometry', async ({ page }) => {
    await stubApi(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/interview')
    const columns = page.locator('.catalog-columns')
    await expect(columns).toBeVisible()
    const [nav, content] = await Promise.all([page.locator('.catalog-navigation').boundingBox(), page.locator('.catalog-content').boundingBox()])
    expect(nav!.width / (nav!.width + content!.width)).toBeCloseTo(0.27, 1)
    await expect(page.locator('.catalog-progress').first()).toBeVisible()
    await expect(page.locator('.interview-history-summary')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })

  test('anonymous candidate completes a mock interview with live coding, a follow-up and a review', async ({ page }) => {
    test.setTimeout(240_000)
    const requests: string[] = []
    await stubApi(page, requests)
    await page.setViewportSize({ width: 1440, height: 900 })
    await startInterview(page)

    // Conversation, not a questionnaire: candidate requests land in the transcript.
    await page.getByRole('button', { name: 'Clarify' }).click()
    await expect(page.locator('.interview-transcript')).toContainText('Could you clarify')

    const answered: string[] = []
    for (let guard = 0; guard < 30; guard++) {
      if (await page.getByRole('heading', { name: 'Interview complete' }).isVisible()) break
      const currentId = await page.locator('.interview-activity').getAttribute('data-item-id')
      if (currentId && items.get(currentId)?.format === 'coding') {
        const prompts = page.locator('.interview-conversation__prompts')
        await expect(prompts.getByRole('button', { name: 'Clarify' })).toBeVisible()
        await expect(prompts.getByRole('button', { name: 'Example' })).toBeVisible()
        await expect(prompts.getByRole('button', { name: 'Constraints' })).toBeVisible()
        await expect(prompts.getByRole('button', { name: /^Hint/ })).toBeVisible()
        await expect(prompts.getByRole('button', { name: 'Repeat' })).toHaveCount(0)
      }
      answered.push(await answerCurrent(page))
      if (currentId && items.get(currentId)?.format === 'coding') {
        await expect(page.locator('.interview-transcript')).not.toContainText('Ran the code')
        await expect(page.locator('.interview-transcript')).not.toContainText('Submitted code')
      }
      // Mock interviews defer the Coach to the review.
      await expect(page.locator('.interview-room__activity .interview-coach-label')).toHaveCount(0)
      await page.getByRole('button', { name: /^(Next|Finish interview)$/ }).click()
    }
    await expect(page.getByRole('heading', { name: 'Interview complete' })).toBeVisible()
    expect(answered.some((id) => followUpIds.has(id))).toBe(true)
    expect(answered.some((id) => items.get(id)!.format === 'coding')).toBe(true)

    // Interviews stay out of curriculum progress: no Learn drafts, completions or evidence.
    const keys = await page.evaluate(() => Object.keys(localStorage))
    expect(keys.filter((key) => /code-trainer:(draft|completion|evidence):v1:/.test(key))).toEqual([])
    expect(requests).not.toContain('sessions')

    await page.getByRole('link', { name: 'View review' }).click()
    await expect(page.getByRole('heading', { name: /review$/ })).toBeVisible({ timeout: 30_000 })
    // Discussion answers are ungraded (docs/27 §3.3); everything else was answered correctly.
    const discussed = answered.filter((id) => items.get(id)!.format === 'short-response').length
    expect(discussed).toBeGreaterThan(0)
    await expect(page.locator('.interview-stats .is-correct dd')).toHaveText(String(answered.length - discussed))
    await expect(page.locator('.interview-stats div', { hasText: 'Discussed' }).locator('dd')).toHaveText(String(discussed))
    await expect(page.getByText(/practice only/)).toBeVisible()
    await page.getByRole('button', { name: 'Why is this the answer?' }).first().click()
    await expect(page.locator('.interview-coach-thread__turn').first()).toContainText('Coach')

    await page.goto('/interview/history')
    await expect(page.locator('.interview-history-rows li')).toHaveCount(1)
    await page.getByRole('button', { name: /^Delete Frontend Developer/ }).click()
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.locator('.interview-history-rows li')).toHaveCount(0)
  })

  test('an interview resumes where it left off after a reload', async ({ page }) => {
    test.setTimeout(120_000)
    await stubApi(page)
    await startInterview(page)
    const first = await answerCurrent(page)
    await page.getByRole('button', { name: 'Next' }).click()
    const second = await page.locator('.interview-activity').getAttribute('data-item-id')
    expect(second).not.toBe(first)
    await page.reload()
    await expect(page.locator('.interview-activity')).toHaveAttribute('data-item-id', second!)
    await expect(page.locator('.interview-room__title')).toContainText('Question 2 of')
  })

  test('the room stays usable on a narrow screen, on every question', async ({ page }) => {
    test.setTimeout(120_000)
    await stubApi(page)
    await page.setViewportSize({ width: 390, height: 844 })
    await startInterview(page)
    for (;;) {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), await page.locator('.interview-activity').getAttribute('data-item-id') ?? '').toBe(true)
      await expect(page.getByRole('button', { name: 'Submit', exact: true })).toBeInViewport()
      await page.getByRole('button', { name: 'Skip' }).click()
      await page.getByRole('button', { name: /^(Next|Finish interview)$/ }).click()
      const complete = page.getByRole('heading', { name: 'Interview complete' })
      await expect(complete.or(page.locator('.interview-activity'))).toBeVisible()
      if (await complete.isVisible()) break
    }
    await expect(page.getByRole('heading', { name: 'Interview complete' })).toBeVisible()
  })

  test('setup uses equal tiles and the room keeps a meeting layout with anchored controls', async ({ page }) => {
    await stubApi(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/interview/setup/interview-frontend-javascript')
    await expect(page.getByRole('button', { name: 'Start interview' })).toBeVisible()
    const lengths = await page.locator('.interview-option-tile:has(input[name="length"])').evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect()).map((box) => [Math.round(box.width), Math.round(box.height), Math.round(box.top)]))
    expect(lengths).toHaveLength(3)
    expect(new Set(lengths.map(([width]) => width)).size).toBe(1)
    expect(new Set(lengths.map(([, height, top]) => `${height}:${top}`)).size).toBe(1)
    // Selection is shown by the tile; the radio itself is not drawn.
    expect(await page.locator('input[name="length"]').first().evaluate((node) => getComputedStyle(node).opacity)).toBe('0')
    await expect(page.locator('.interview-more')).not.toHaveAttribute('open', '')
    const [form, start] = await Promise.all([page.locator('.interview-setup__form').boundingBox(), page.getByRole('button', { name: 'Start interview' }).boundingBox()])
    expect(Math.abs((form!.x + form!.width) - (start!.x + start!.width))).toBeLessThan(2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

    await page.getByRole('button', { name: 'Start interview' }).click()
    await page.getByRole('button', { name: 'Start interview' }).click()
    await expect(page.locator('.interview-activity')).toBeVisible()

    // Two primary surfaces: resizable conversation (~30-35% default) and activity; no Code/Settings tabs or duplicate caption.
    await expect(page.getByRole('tab', { name: 'Code' })).toHaveCount(0)
    await expect(page.getByRole('tab', { name: 'Settings' })).toHaveCount(0)
    await expect(page.locator('.interview-tile__caption')).toHaveCount(0)
    await expect(page.locator('.interview-room__controls')).toHaveCount(0)
    const [conversation, stage, bar, participant] = await Promise.all([
      '.interview-conversation',
      '.interview-room__activity',
      '.interview-activity__bar',
      '.interview-conversation__participant',
    ].map((selector) => page.locator(selector).boundingBox()))
    const ratio = conversation!.width / (conversation!.width + stage!.width)
    expect(ratio).toBeGreaterThanOrEqual(0.28)
    expect(ratio).toBeLessThanOrEqual(0.38)
    expect(participant!.height).toBeLessThanOrEqual(64)
    expect(bar!.width).toBeGreaterThanOrEqual(stage!.width - 2)
    // The action bar sits at the bottom of the window without scrolling.
    expect(bar!.y + bar!.height).toBeLessThanOrEqual(900)
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1)).toBe(true)

    // Keyboard splitter resize persists across reload.
    const splitter = page.getByRole('separator', { name: 'Resize conversation panel' })
    await splitter.focus()
    await page.keyboard.press('ArrowRight')
    const widened = (await page.locator('.interview-conversation').boundingBox())!.width
    expect(widened).toBeGreaterThan(conversation!.width)
    await page.keyboard.press('ArrowLeft')
    const narrowed = (await page.locator('.interview-conversation').boundingBox())!.width
    expect(narrowed).toBeLessThan(widened)
    await page.keyboard.press('Shift+ArrowRight')
    const persistedWidth = (await page.locator('.interview-conversation').boundingBox())!.width
    await page.reload()
    await expect(page.locator('.interview-activity')).toBeVisible()
    expect(Math.round((await page.locator('.interview-conversation').boundingBox())!.width)).toBe(Math.round(persistedWidth))

    // Settings live in a compact popover that closes with Escape.
    const settingsBtn = page.getByRole('button', { name: 'Interview settings' })
    await settingsBtn.click()
    const settingsDialog = page.getByRole('dialog', { name: 'Interview settings' })
    await expect(settingsDialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(settingsDialog).toHaveCount(0)

    await expect(page.locator('.interview-conversation__prompts').getByRole('button', { name: 'Clarify' })).toBeVisible()
    await expect(page.locator('.interview-activity__bar').getByRole('button', { name: 'Clarify' })).toHaveCount(0)
    await expect(page.locator('.interview-activity__bar').getByRole('button', { name: 'Run', exact: true })).toHaveCount(0)
    await expect(page.locator('.interview-activity__bar').getByRole('button', { name: 'Submit', exact: true })).toBeVisible()
  })

  test('voice: the interviewer speaks, and a spoken answer becomes editable text after an explicit microphone action', async ({ page }) => {
    test.setTimeout(180_000)
    await page.addInitScript(() => {
      (window as unknown as { __interviewFakeSpeech: unknown }).__interviewFakeSpeech = { spoken: [], nextTranscript: 'One listener on the parent handles clicks through bubbling', local: false }
    })
    await stubApi(page)
    await page.goto('/interview/setup/interview-frontend-javascript')
    await expect(page.getByLabel('The interviewer reads questions aloud')).toBeChecked()
    await page.getByLabel('Answer discussion questions by voice').check()
    await expect(page.getByText(/may use its own online speech service/)).toBeVisible()
    await page.getByRole('radio', { name: /^Mid/ }).check()
    await page.getByRole('radio', { name: /^Short/ }).check()
    await page.getByRole('button', { name: 'Start interview' }).click()
    await page.getByRole('button', { name: 'Start interview' }).click()

    const spoken = () => page.evaluate(() => (window as unknown as { __interviewFakeSpeech: { spoken: string[] } }).__interviewFakeSpeech.spoken)
    await expect.poll(async () => (await spoken()).join(' ')).toContain("Hi, I'm Alex")
    await expect(page.getByRole('button', { name: 'Mute interviewer' })).toBeVisible()

    // Clarifying inserts the exchange into the conversation and speaks the interviewer's reply.
    const beforeClarify = (await spoken()).length
    await page.locator('.interview-conversation__prompts').getByRole('button', { name: 'Clarify' }).click()
    await expect(page.locator('.interview-transcript')).toContainText('Could you clarify')
    await expect.poll(async () => (await spoken()).length).toBeGreaterThan(beforeClarify)

    // Skip to the discussion question; choice and coding questions never offer voice.
    for (let guard = 0; guard < 10; guard++) {
      const itemId = await page.locator('.interview-activity').getAttribute('data-item-id')
      if (items.get(itemId!)!.format === 'short-response') break
      await expect(page.getByRole('button', { name: 'Answer by voice' })).toHaveCount(0)
      await page.getByRole('button', { name: 'Skip' }).click()
      await page.getByRole('button', { name: /^(Next|Finish interview)$/ }).click()
    }
    await page.getByRole('button', { name: 'Answer by voice' }).click()
    // Not confirmed on-device: disclose before the first capture, and allow declining.
    await expect(page.getByRole('alertdialog', { name: 'Speech recognition notice' })).toBeVisible()
    await page.getByRole('button', { name: 'Continue with voice' }).click()
    await expect(page.getByText('Microphone on · recording your answer')).toBeVisible()
    await expect(page.getByText(/Hearing: One listener/)).toBeVisible()
    await page.getByRole('button', { name: 'Stop recording' }).click()
    const box = page.locator('.interview-activity textarea')
    await expect(box).toHaveValue('One listener on the parent handles clicks through bubbling')
    await box.fill('One listener on the parent handles clicks through bubbling, using event.target, and works for items added later')
    await page.getByRole('button', { name: 'Submit', exact: true }).click()
    await expect(page.getByRole('button', { name: /^(Next|Finish interview)$/ })).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.interview-transcript')).toContainText('works for items added later')
    // The notice is remembered; muting stops the interviewer.
    await page.getByRole('button', { name: 'Mute interviewer' }).click()
    await expect(page.getByRole('button', { name: 'Unmute interviewer' })).toBeVisible()
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('code-trainer:interview-voice:v1') ?? '{}'))
    expect(stored).toMatchObject({ speak: false, answerByVoice: true, remoteNoticeAccepted: true })
  })

  test('shows submission failures beside Submit, preserves the answer, and retries cleanly', async ({ page }) => {
    test.setTimeout(120_000)
    await stubApi(page)
    let failOnce = true
    await page.route('**/interview/evaluations', (route) => {
      if (route.request().method() === 'POST' && failOnce) {
        failOnce = false
        return route.fulfill({ status: 500, json: { error: 'Temporary server error' } })
      }
      return route.fallback()
    })

    await startInterview(page)
    const itemId = await fillCurrent(page)
    const item = items.get(itemId)!
    const answer = fixture.answers[itemId]!
    await page.getByRole('button', { name: 'Submit', exact: true }).click()

    const inlineAlert = page.locator('.interview-controls__error[role="alert"]')
    await expect(inlineAlert).toBeVisible()
    await expect(inlineAlert.getByRole('button', { name: 'Retry' })).toBeVisible()
    await expect(page.locator('.interview-transcript .is-event')).toHaveCount(0)
    await expect(page.locator('.interview-transcript .is-candidate')).toHaveCount(0)

    if (item.format === 'choice' && answer.selected?.[0] && item.question?.type !== 'ordering' && item.question?.type !== 'matching') {
      await expect(page.locator(`.interview-activity .question-option input[value="${answer.selected[0]}"]`)).toBeChecked()
    } else if (item.format === 'factual') {
      await expect(page.locator('.interview-activity .interview-response--factual input')).toHaveValue(answer.text!)
    }

    await inlineAlert.getByRole('button', { name: 'Retry' }).click()
    await expect(page.getByRole('button', { name: /^(Next|Finish interview)$/ })).toBeVisible({ timeout: 20_000 })
    await expect(inlineAlert).toHaveCount(0)
    await expect(page.locator('.interview-transcript .is-candidate')).toHaveCount(1)
  })

  test('tracks active interview duration and excludes wall-clock time spent away', async ({ page }) => {
    test.setTimeout(120_000)
    await stubApi(page)
    await page.goto('/interview/setup/interview-frontend-javascript')
    await page.getByRole('radio', { name: /^Mid/ }).check()
    await page.getByRole('radio', { name: /^Short/ }).check()
    await page.getByRole('radio', { name: /^Mock interview/ }).check()
    await page.getByRole('button', { name: 'Start interview' }).click()
    await expect(page).toHaveURL(/\/interview\/room\/local-/)

    const clock = page.locator('.interview-room__clock')
    await expect(clock).toHaveText('0:00')
    await page.getByRole('button', { name: 'Start interview' }).click()
    await expect(clock).not.toHaveText('0:00', { timeout: 5_000 })

    // Simulate a session started 6 hours ago; reloading must not jump to 360:xx.
    await page.evaluate(() => {
      const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString()
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith('code-trainer:interview:v1:session:')) continue
        const stored = JSON.parse(localStorage.getItem(key)!)
        stored.startedAt = sixHoursAgo
        localStorage.setItem(key, JSON.stringify(stored))
      }
    })
    await page.reload()
    await expect(clock).toHaveText(/^0:0[1-9]$/)
  })

  test('guided mode deduplicates coach feedback and coding uses consolidated action bar', async ({ page }) => {
    test.setTimeout(180_000)
    await stubApi(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/interview/setup/interview-frontend-javascript')
    await page.getByRole('radio', { name: /^Mid/ }).check()
    await page.getByRole('radio', { name: /^Short/ }).check()
    await page.getByRole('radio', { name: /^Guided interview/ }).check()
    await page.getByRole('button', { name: 'Start interview' }).click()
    await page.getByRole('button', { name: 'Start interview' }).click()

    // Non-coding item hides Run, and Guided mode places detailed coaching only in the activity panel.
    const bar = page.locator('.interview-activity__bar')
    await expect(bar.getByRole('button', { name: 'Run', exact: true })).toHaveCount(0)
    await answerCurrent(page)
    await expect(page.locator('.interview-transcript .is-coach').last()).toContainText('activity panel')
    const detailedCoach = page.locator('.interview-activity .interview-feedback[aria-label="Coach feedback"]')
    await expect(detailedCoach).toBeVisible()
    const coachExplanation = ((await detailedCoach.locator('.interview-feedback__text').first().textContent()) ?? '').trim()
    expect(coachExplanation.length).toBeGreaterThan(0)
    await expect(page.locator('.interview-transcript .is-coach').last()).not.toContainText(coachExplanation)

    // Advance to the coding question.
    for (let guard = 0; guard < 10; guard++) {
      await page.getByRole('button', { name: /^(Next|Finish interview)$/ }).click()
      const itemId = await page.locator('.interview-activity').getAttribute('data-item-id')
      if (itemId && items.get(itemId)?.format === 'coding') break
      await answerCurrent(page)
    }

    const runBtn = bar.getByRole('button', { name: 'Run', exact: true })
    const submitBtn = bar.getByRole('button', { name: 'Submit', exact: true })
    await expect(runBtn).toBeVisible()
    await expect(submitBtn).toBeVisible()
    await expect(runBtn).toHaveAttribute('title', /Ctrl\/⌘/)
    await expect(submitBtn).toHaveAttribute('title', /Ctrl\/⌘/)
    await expect(page.locator('.interview-coding__shortcut')).toHaveCount(0)

    // Task description can collapse to maximize editor height and expand back.
    await expect(page.locator('.interview-coding__task-body')).toBeVisible()
    await page.getByRole('button', { name: 'Hide task' }).click()
    await expect(page.locator('.interview-coding__task-body')).toHaveCount(0)
    await page.getByRole('button', { name: 'Show task' }).click()
    await expect(page.locator('.interview-coding__task-body')).toBeVisible()

    // Failing run auto-expands details; passing run auto-collapses into compact bar.
    await runBtn.click()
    await expect(page.locator('.interview-coding__results.is-failed')).toBeVisible()
    await expect(page.locator('.interview-checks')).toBeVisible()

    const codingId = (await page.locator('.interview-activity').getAttribute('data-item-id'))!
    await replaceEditor(page, fixture.answers[codingId]!.source!)
    await runBtn.click()
    await expect(page.locator('.interview-coding__results.is-passed')).toBeVisible()
    await expect(page.locator('.interview-checks')).toHaveCount(0)
  })

  test('covers behavioral (text-only), factual, and system design formats with repeat, clarify, hints, skipping, and review', async ({ page }) => {
    test.setTimeout(240_000)

    // 1. Text-only Behavioral session: Repeat + Clarify in conversation, Skip without AI/Run.
    const behavioralFixture = JSON.parse(run(['formats', 'interview-behavioral-professional', 'mid', 'short', 'mock', 'short-response'])) as FixtureData
    await stubApi(page, [], behavioralFixture)
    await page.goto('/interview/setup/interview-behavioral-professional')
    await page.getByLabel('The interviewer reads questions aloud').uncheck()
    await page.getByRole('radio', { name: /^Short/ }).check()
    await page.getByRole('button', { name: 'Start interview' }).click()
    await page.getByRole('button', { name: 'Start interview' }).click()

    await expect(page.getByRole('button', { name: 'Mute interviewer' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Replay question' })).toHaveCount(0)
    const prompts = page.locator('.interview-conversation__prompts')
    await expect(prompts.getByRole('button', { name: 'Repeat' })).toBeVisible()
    await expect(prompts.getByRole('button', { name: 'Clarify' })).toBeVisible()
    await expect(prompts.getByRole('button', { name: 'Example' })).toHaveCount(0)
    await expect(prompts.getByRole('button', { name: 'Constraints' })).toHaveCount(0)
    await expect(page.locator('.interview-activity__bar').getByRole('button', { name: 'Run', exact: true })).toHaveCount(0)

    await prompts.getByRole('button', { name: 'Repeat' }).click()
    await expect(page.locator('.interview-transcript')).toContainText('Could you repeat')
    await prompts.getByRole('button', { name: 'Clarify' }).click()
    await expect(page.locator('.interview-transcript')).toContainText('Could you clarify')

    await page.getByRole('button', { name: 'Skip', exact: true }).click()
    await expect(page.getByRole('button', { name: /^(Next|Finish interview)$/ })).toBeVisible()
    await page.getByRole('button', { name: /^(Next|Finish interview)$/ }).click()

    // 2. Factual question format (single-line answer without Run).
    const fundamentalsFixture = JSON.parse(run(['formats', 'interview-javascript-fundamentals', 'mid', 'short', 'mock', 'factual'])) as FixtureData
    const fundamentalsItems = itemMapOf(fundamentalsFixture)
    await stubApi(page, [], fundamentalsFixture)
    await page.goto('/interview/setup/interview-javascript-fundamentals')
    await page.getByRole('radio', { name: /^Short/ }).check()
    await page.getByRole('radio', { name: /^Mock interview/ }).check()
    await page.getByRole('button', { name: 'Start interview' }).click()
    await page.getByRole('button', { name: 'Start interview' }).click()

    for (let guard = 0; guard < 10; guard++) {
      const id = (await page.locator('.interview-activity').getAttribute('data-item-id'))!
      if (fundamentalsItems.get(id)?.format === 'factual') break
      await page.getByRole('button', { name: 'Skip', exact: true }).click()
      await page.getByRole('button', { name: /^(Next|Finish interview)$/ }).click()
    }
    await expect(page.locator('.interview-response--factual input')).toBeVisible()
    await expect(page.locator('.interview-activity__bar').getByRole('button', { name: 'Run', exact: true })).toHaveCount(0)
    await answerCurrent(page, fundamentalsFixture)

    // 3. System Design format (staged choices + summary) with Hints, Guided Coach, and Review.
    const designFixture = JSON.parse(run(['formats', 'interview-system-design-foundations', 'mid', 'standard', 'guided', 'design'])) as FixtureData
    const designItems = itemMapOf(designFixture)
    await stubApi(page, [], designFixture)
    await page.goto('/interview/setup/interview-system-design-foundations')
    await page.getByRole('radio', { name: /^Mid/ }).check()
    await page.getByRole('radio', { name: /^Standard/ }).check()
    await page.getByRole('radio', { name: /^Guided interview/ }).check()
    await page.getByRole('button', { name: 'Start interview' }).click()
    await page.getByRole('button', { name: 'Start interview' }).click()

    for (let guard = 0; guard < 12; guard++) {
      const id = (await page.locator('.interview-activity').getAttribute('data-item-id'))!
      if (designItems.get(id)?.format === 'design') break
      await page.getByRole('button', { name: 'Skip', exact: true }).click()
      await page.getByRole('button', { name: /^(Next|Finish interview)$/ }).click()
    }
    await expect(page.locator('.interview-design__steps')).toBeVisible()
    await expect(prompts.getByRole('button', { name: 'Clarify' })).toBeVisible()
    await expect(prompts.getByRole('button', { name: 'Constraints' })).toBeVisible()
    const hintBtn = prompts.getByRole('button', { name: /^Hint \(\d+ left\)$/ })
    await expect(hintBtn).toBeVisible()
    await hintBtn.click()
    await expect(page.locator('.interview-transcript .is-coach').last()).toBeVisible()

    await answerCurrent(page, designFixture)
    await expect(page.locator('.interview-activity .interview-feedback[aria-label="Coach feedback"]')).toBeVisible()

    // Finish remaining items via Skip to verify complete review rendering.
    for (let guard = 0; guard < 10; guard++) {
      await page.getByRole('button', { name: /^(Next|Finish interview)$/ }).click()
      if (await page.getByRole('heading', { name: 'Interview complete' }).isVisible()) break
      await page.getByRole('button', { name: 'Skip', exact: true }).click()
    }
    await expect(page.getByRole('heading', { name: 'Interview complete' })).toBeVisible()
    await page.getByRole('link', { name: 'View review' }).click()
    await expect(page.getByRole('heading', { name: 'Questions' })).toBeVisible({ timeout: 30_000 })
  })

  test('preserves layout, typography contrast, and header controls across desktop, zoom, and mobile', async ({ page }) => {
    test.setTimeout(180_000)
    await page.addInitScript(() => {
      (window as unknown as { __interviewFakeSpeech: unknown }).__interviewFakeSpeech = { spoken: [], nextTranscript: '', local: false }
    })
    await stubApi(page)
    await page.goto('/interview/setup/interview-frontend-javascript')
    await page.getByRole('radio', { name: /^Mid/ }).check()
    await page.getByRole('radio', { name: /^Short/ }).check()
    await page.getByRole('button', { name: 'Start interview' }).click()
    await page.getByRole('button', { name: 'Start interview' }).click()
    await expect(page.locator('.interview-activity')).toBeVisible()

    const assertViewportLayout = async (width: number, height: number) => {
      await page.setViewportSize({ width, height })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

      const typo = await page.locator('.interview-transcript__text').first().evaluate((el) => {
        const s = getComputedStyle(el)
        return { fontSize: parseFloat(s.fontSize), lineHeight: parseFloat(s.lineHeight) }
      })
      expect(typo.fontSize).toBeGreaterThanOrEqual(15)
      expect(typo.lineHeight / typo.fontSize).toBeGreaterThanOrEqual(1.4)

      const [headerBox, actionsBox, barBox] = await Promise.all([
        page.locator('.interview-conversation__header').boundingBox(),
        page.locator('.interview-conversation__actions').boundingBox(),
        page.locator('.interview-activity__bar').boundingBox(),
      ])
      expect(actionsBox!.x).toBeGreaterThanOrEqual(headerBox!.x - 1)
      expect(actionsBox!.x + actionsBox!.width).toBeLessThanOrEqual(headerBox!.x + headerBox!.width + 1)
      expect(barBox!.x + barBox!.width).toBeLessThanOrEqual(width + 1)
    }

    // Check choice layout at desktop 100%, ~125% zoom, ~150% zoom, and mobile 390px.
    await assertViewportLayout(1440, 900)
    await assertViewportLayout(1152, 720)
    await assertViewportLayout(960, 600)
    await assertViewportLayout(390, 844)

    // Verify Settings popover stays within mobile viewport and Mute stays clickable.
    await page.getByRole('button', { name: 'Interview settings' }).click()
    const popover = page.getByRole('dialog', { name: 'Interview settings' })
    await expect(popover).toBeVisible()
    const popBox = await popover.boundingBox()
    expect(popBox!.x).toBeGreaterThanOrEqual(0)
    expect(popBox!.x + popBox!.width).toBeLessThanOrEqual(391)
    await page.keyboard.press('Escape')
    await expect(popover).toHaveCount(0)

    await page.getByRole('button', { name: 'Mute interviewer' }).click()
    await expect(page.getByRole('button', { name: 'Unmute interviewer' })).toBeVisible()

    // Advance to live coding and re-verify desktop, zoomed, and mobile widths.
    await page.setViewportSize({ width: 1440, height: 900 })
    for (let guard = 0; guard < 10; guard++) {
      const id = (await page.locator('.interview-activity').getAttribute('data-item-id'))!
      if (items.get(id)?.format === 'coding') break
      await page.getByRole('button', { name: 'Skip', exact: true }).click()
      await page.getByRole('button', { name: /^(Next|Finish interview)$/ }).click()
    }
    await expect(page.locator('.interview-coding__editor')).toBeVisible()
    for (const [w, h] of [[1440, 900], [1152, 720], [960, 600], [390, 844]] as const) {
      await assertViewportLayout(w, h)
    }
  })
})

test.describe('TypeScript interview (docs/39)', () => {
  const tsFixture = JSON.parse(run(['fixture', 'interview-language-typescript', 'mid', 'short', 'mock', 'coding'])) as FixtureData
  const tsItems = itemMapOf(tsFixture)

  test('plans TypeScript live coding and judges it with the compiler', () => {
    const coding = [...tsItems.values()].filter((item) => item.format === 'coding')
    expect(coding.length).toBeGreaterThan(0)
    for (const item of coding) expect(item.id).toMatch(/^learn:ts-/)
  })

  test('candidate completes a TypeScript interview with live coding', async ({ page }) => {
    // Loads and runs the TypeScript compiler in the browser: 17-19 s locally, past 30 s on CI runners.
    test.slow()
    await stubApi(page, [], tsFixture)
    await page.goto('/interview?topic=language')
    await page.getByRole('link', { name: /TypeScript Concepts/ }).click()
    await page.getByRole('radio', { name: /^Mid/ }).check()
    await page.getByRole('radio', { name: /^Short/ }).check()
    await page.getByRole('radio', { name: /^Mock interview/ }).check()
    await page.getByRole('button', { name: 'Start interview' }).click()
    await expect(page).toHaveURL(/\/interview\/room\/local-/)
    await page.getByRole('button', { name: 'Start interview' }).click()
    await expect(page.locator('.interview-activity')).toBeVisible()

    let codedTypeScript = false
    for (let step = 0; step < 12; step++) {
      const itemId = (await page.locator('.interview-activity').getAttribute('data-item-id'))!
      if (tsItems.get(itemId)?.format === 'coding') {
        await expect(page.getByRole('textbox', { name: 'TypeScript code editor' })).toBeVisible()
        codedTypeScript = true
      }
      await answerCurrent(page, tsFixture)
      const finish = page.getByRole('button', { name: 'Finish interview' })
      if (await finish.isVisible()) break
      await page.getByRole('button', { name: 'Next' }).click()
    }
    expect(codedTypeScript).toBe(true)
  })
})

test.describe('React interview (docs/40)', () => {
  const reactFixture = JSON.parse(run(['fixture', 'interview-technology-react', 'mid', 'short', 'mock', 'coding'])) as FixtureData
  const reactItems = itemMapOf(reactFixture)

  test('plans React live coding only from React challenges', () => {
    const coding = [...reactItems.values()].filter((item) => item.format === 'coding')
    expect(coding.length).toBeGreaterThan(0)
    for (const item of coding) expect(item.id).toMatch(/^learn:react-/)
  })

  test('candidate builds a React component in a React interview', async ({ page }) => {
    // A whole interview: up to twelve questions, plus compiling and running React code. Firefox in CI needs more than 30s.
    test.slow()
    await stubApi(page, [], reactFixture)
    await page.goto('/interview?topic=technology')
    await page.getByRole('link', { name: /^React\b/ }).first().click()
    await page.getByRole('radio', { name: /^Mid/ }).check()
    await page.getByRole('radio', { name: /^Short/ }).check()
    await page.getByRole('radio', { name: /^Mock interview/ }).check()
    await page.getByRole('button', { name: 'Start interview' }).click()
    await expect(page).toHaveURL(/\/interview\/room\/local-/)
    await page.getByRole('button', { name: 'Start interview' }).click()
    await expect(page.locator('.interview-activity')).toBeVisible()

    let codedReact = false
    for (let step = 0; step < 12; step++) {
      const itemId = (await page.locator('.interview-activity').getAttribute('data-item-id'))!
      if (reactItems.get(itemId)?.format === 'coding') {
        await expect(page.getByRole('textbox', { name: 'TypeScript code editor' })).toBeVisible()
        codedReact = true
      }
      // answerCurrent submits the reference solution and requires every renders check to pass in the browser.
      await answerCurrent(page, reactFixture)
      const finish = page.getByRole('button', { name: 'Finish interview' })
      if (await finish.isVisible()) break
      await page.getByRole('button', { name: 'Next' }).click()
    }
    expect(codedReact).toBe(true)
  })
})
