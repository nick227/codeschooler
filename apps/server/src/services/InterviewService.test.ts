import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@code-trainer/db'
import { getChallenge, getInterviewContent, getInterviewItem, type InterviewPlan } from '@code-trainer/learning-engine'
import { InterviewService, type InterviewResponseInput } from './InterviewService'

const interviews = new InterviewService()
const options = { blueprintId: 'interview-frontend-javascript', seniority: 'mid', length: 'short', mode: 'mock', hints: true } as const

function correctAnswer(itemId: string): InterviewResponseInput {
  const item = getInterviewItem(itemId)!
  const base = { itemId, hintsUsed: 0, durationMs: 1000, skipped: false }
  if (item.format === 'choice') {
    const answer = item.question!.answer
    const selected = 'correctOptionIds' in answer ? answer.correctOptionIds : 'value' in answer ? [String(answer.value)] : 'orderedItemIds' in answer ? answer.orderedItemIds : answer.pairs.map((pair) => `${pair.leftId}:${pair.rightId}`)
    return { ...base, answer: { selected } }
  }
  if (item.format === 'coding') {
    const challenge = getChallenge(item.challengeId!)!
    // An accepted solution passes every check in the browser too.
    return { ...base, answer: { source: challenge.authoring.acceptedSolutions[0]!.source, checks: challenge.checks.map(() => true) } }
  }
  if (item.format === 'factual') return { ...base, answer: { text: item.factual!.accepted[0]!, inputMode: 'text' } }
  if (item.format === 'short-response') return { ...base, answer: { text: item.keyPoints!.map((point) => point.terms[0]).join(' and '), inputMode: 'text' } }
  return {
    ...base,
    answer: {
      stageSelections: item.stages!.map((stage) => ('correctOptionIds' in stage.question.answer ? stage.question.answer.correctOptionIds : [])),
      text: item.wrapUp!.keyPoints.map((point) => point.terms[0]).join(' and '),
    },
  }
}

async function curriculumCounts(userId: string) {
  const where = { userId }
  return {
    progress: await db.progress.count({ where }),
    xp: await db.xPEvent.count({ where }),
    attempts: await db.attempt.count({ where }),
    drafts: await db.draft.count({ where }),
    projectDrafts: await db.projectDraft.count({ where }),
    questionAttempts: await db.questionAttempt.count({ where }),
    evidence: await db.learningEvidence.count({ where }),
    mastery: await db.masteryRecord.count({ where }),
  }
}

describe('interview judgment (I05/I07)', () => {
  it('evaluates choice answers deterministically and coaches only on request', async () => {
    const right = await interviews.evaluate(correctAnswer('iq-fe-event-loop-order'), false, 'authoritative')
    expect(right).toMatchObject({ result: 'correct', score: 1, evaluatedBy: 'deterministic' })
    expect(right.coach).toBeUndefined()
    const wrong = await interviews.evaluate({ ...correctAnswer('iq-fe-event-loop-order'), answer: { selected: ['abcd'] } }, true, 'authoritative')
    expect(wrong).toMatchObject({ result: 'incorrect', coach: { correctAnswer: ['A D C B'] } })
    expect(wrong.coach?.explanation).toMatch(/microtask/)
  })

  it('never executes anonymous coding answers on the server; it records browser checks as practice', async () => {
    const itemId = 'learn:js-array-filter-evens-121'
    const service = new InterviewService()
    const authority = (service as unknown as { authority: { check: (...args: unknown[]) => unknown } }).authority
    let executed = 0
    const original = authority.check.bind(authority)
    authority.check = (...args: unknown[]) => { executed++; return original(...args) }
    const checks = getChallenge('js-array-filter-evens-121')!.checks.map(() => true)
    const reported = await service.evaluate({ ...correctAnswer(itemId), answer: { source: 'garbage', checks } }, true, 'browser')
    expect(reported).toMatchObject({ result: 'correct', evaluatedBy: 'browser' })
    const none = await service.evaluate({ ...correctAnswer(itemId), answer: { source: 'garbage' } }, false, 'browser')
    expect(none).toMatchObject({ result: 'incorrect', score: 0, evaluatedBy: 'browser' })
    expect(executed).toBe(0)
    // Saving to an account re-runs the authority and ignores the claimed checks.
    const authoritative = await service.evaluate({ ...correctAnswer(itemId), answer: { source: 'garbage', checks } }, false, 'authoritative')
    expect(authoritative.result).not.toBe('correct')
    expect(executed).toBe(1)
  })

  it('evaluates referenced Learn coding challenges in the QuickJS authority', async () => {
    const itemId = 'learn:js-array-filter-evens-121'
    const pass = await interviews.evaluate(correctAnswer(itemId), true, 'authoritative')
    expect(pass).toMatchObject({ result: 'correct', evaluatedBy: 'authoritative' })
    expect(pass.coach?.checks?.every((check) => check.passed)).toBe(true)
    expect(pass.coach?.learnHref).toMatch(/^\/learn\/.+\/js-array-filter-evens-121$/)
    const rejected = getChallenge('js-array-filter-evens-121')!.authoring.rejectedSolutions[0]!.source
    const fail = await interviews.evaluate({ ...correctAnswer(itemId), answer: { source: rejected } }, true, 'authoritative')
    expect(fail.result).not.toBe('correct')
    expect(fail.coach?.checks?.some((check) => !check.passed)).toBe(true)
  })

  it('judges React live coding with the renders checks in the QuickJS authority (docs/40)', async () => {
    const itemId = 'learn:react-eff-004'
    const pass = await interviews.evaluate(correctAnswer(itemId), true, 'authoritative')
    expect(pass).toMatchObject({ result: 'correct', evaluatedBy: 'authoritative' })
    const rejected = getChallenge('react-eff-004')!.authoring.rejectedSolutions[0]!.source
    const fail = await interviews.evaluate({ ...correctAnswer(itemId), answer: { source: rejected } }, true, 'authoritative')
    expect(fail.result).not.toBe('correct')
    expect(fail.coach?.checks?.find((check) => !check.passed)?.label).toBe('Switching ids cancels the old request without showing an error')
  }, 60_000)

  it('leaves discussion answers ungraded and shows the criteria without a keyword score', async () => {
    const answer = await interviews.evaluate(correctAnswer('iq-fe-short-event-delegation'), true, 'authoritative')
    expect(answer).toMatchObject({ result: 'answered', score: 0, evaluatedBy: 'ungraded', detail: {} })
    // Even an answer that names every key term gets no grade.
    const short = await interviews.evaluate({ ...correctAnswer('iq-fe-short-event-delegation'), answer: { text: 'One listener on the parent.' } }, true, 'authoritative')
    expect(short.result).toBe('answered')
    expect(short.coach?.keyPoints?.length).toBeGreaterThan(0)
    expect(short.coach?.keyPoints?.every((point) => point.covered === undefined)).toBe(true)
    expect(short.coach?.modelAnswer).toMatch(/bubbling/)
    expect(short.coach?.keyPoints?.map((point) => point.id)).toEqual(['ancestor', 'bubbling', 'benefits'])
    expect(short.coach?.guidance).toMatchObject({ purpose: expect.any(String), recommendations: expect.arrayContaining([expect.any(String)]) })
  })

  it('keeps explaining older keyword-scored answers as they were scored', () => {
    const item = getInterviewItem('iq-fe-short-event-delegation')!
    const input = { ...correctAnswer(item.id), answer: { text: 'I would add one listener on the parent element.' } }
    const legacy = { itemId: item.id, result: 'incorrect' as const, score: 1 / 3, evaluatedBy: 'keywords' as const, detail: { keyPointsCovered: 1, keyPointsTotal: 3 } }
    const coach = interviews.coachFor(item, input, legacy)
    expect(coach.keyPoints?.filter((point) => point.covered)).toHaveLength(1)
    expect(coach.keyPoints?.filter((point) => point.covered === false)).toHaveLength(2)
  })

  it('judges factual answers as correct, incorrect or unrecognized, never guessing', async () => {
    const base = correctAnswer('iq-fact-http-created')
    expect(await interviews.evaluate({ ...base, answer: { text: '201 Created.' } }, true, 'authoritative')).toMatchObject({ result: 'correct', score: 1, evaluatedBy: 'deterministic', coach: { correctAnswer: ['201'] } })
    const wrong = await interviews.evaluate({ ...base, answer: { text: '200' } }, true, 'authoritative')
    expect(wrong).toMatchObject({ result: 'incorrect', score: 0 })
    expect(wrong.coach?.feedback).toMatch(/200 means OK/)
    const unknown = await interviews.evaluate({ ...base, answer: { text: 'the one for created things' } }, true, 'authoritative')
    expect(unknown).toMatchObject({ result: 'unrecognized', score: 0, coach: { correctAnswer: ['201'] } })
    expect(unknown.coach?.explanation).toMatch(/Created/)
  })

  it('excludes discussion and unrecognized answers from subject scores', () => {
    const plan = interviews.plan({ ...options, length: 'standard' })
    const summary = interviews.summarize(plan, [
      { itemId: 'iq-fact-http-created', evaluation: { itemId: 'iq-fact-http-created', result: 'unrecognized', score: 0, evaluatedBy: 'deterministic', detail: {} }, hintsUsed: 0 },
      { itemId: 'iq-fs-short-rest-design', evaluation: { itemId: 'iq-fs-short-rest-design', result: 'answered', score: 0, evaluatedBy: 'ungraded', detail: {} }, hintsUsed: 0 },
      { itemId: 'iq-fact-http-too-many', evaluation: { itemId: 'iq-fact-http-too-many', result: 'correct', score: 1, evaluatedBy: 'deterministic', detail: {} }, hintsUsed: 0 },
    ])
    expect(summary).toMatchObject({ correct: 1, discussed: 1, unrecognized: 1, incorrect: 0 })
    expect(summary.subjects).toEqual([expect.objectContaining({ subjectId: 'http-apis', answered: 1, score: 1 })])
  })

  it('records skips without judging them', async () => {
    expect(await interviews.evaluate({ ...correctAnswer('iq-fe-event-loop-order'), skipped: true, answer: {} }, false, 'authoritative')).toMatchObject({ result: 'skipped', evaluatedBy: 'none' })
  })

  it('serves authored hints one level at a time', () => {
    expect(interviews.hint('iq-fe-event-loop-order', 1)).toEqual({ hint: 'Separate the synchronous lines from the callbacks.', level: 1, remaining: 1 })
    expect(interviews.hint('iq-fe-event-loop-order', 9)).toMatchObject({ level: 2, remaining: 0 })
    expect(interviews.hint('learn:js-array-filter-evens-121', 1).hint.length).toBeGreaterThan(0)
  })
})

function stripChallengeExamples(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripChallengeExamples)
  if (!value || typeof value !== 'object') return value
  const record = value as Record<string, unknown>
  return Object.fromEntries(
    Object.entries(record).map(([key, entry]) => {
      if (key === 'challenge' && entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const { examples: _examples, ...rest } = entry as Record<string, unknown>
        return [key, stripChallengeExamples(rest)]
      }
      return [key, stripChallengeExamples(entry)]
    }),
  )
}

describe('anonymous interviews store nothing', () => {
  it('plans a learner-safe script and reviews a local session', async () => {
    const script = interviews.script(interviews.plan(options))
    expect(JSON.stringify(stripChallengeExamples(script.steps))).not.toMatch(/correctOptionIds|modelAnswer|keyPoints|"explanation"/)
    const responses = script.plan.steps.map((step) => correctAnswer(step.itemId))
    const review = await interviews.reviewLocal({ plan: script.plan, responses, transcript: [], completed: true })
    expect(review.summary).toMatchObject({ total: script.plan.steps.length, answered: script.plan.steps.length, incorrect: 0 })
    expect(review.steps.every((step) => step.evaluation.coach)).toBe(true)
  })

  it('rejects tampered plans', async () => {
    const plan = interviews.plan(options)
    const unknownItem: InterviewPlan = { ...plan, steps: [{ ...plan.steps[0]!, itemId: 'iq-made-up' }] }
    await expect(interviews.reviewLocal({ plan: unknownItem, responses: [], transcript: [], completed: false })).rejects.toMatchObject({ statusCode: 400 })
    const followUp = [...getInterviewContent().items.values()].find((item) => item.followUpOf)!
    const smuggled = await interviews.reviewLocal({ plan, responses: [correctAnswer(followUp.id)], transcript: [], completed: false }).catch((error) => error)
    if (!plan.steps.some((step) => step.followUps.some((entry) => entry.itemId === followUp.id))) expect(smuggled).toMatchObject({ statusCode: 400 })
  })
})

/** The labels a saved choice answer shows in the review (option ids → current labels). */
function chosenLabels(item: { question?: object }, answer: InterviewResponseInput['answer']) {
  const options = (item.question as { options?: Array<{ id: string; label: string }> } | undefined)?.options
  return (answer.selected ?? []).map((id) => options?.find((option) => option.id === id)?.label ?? id).join('; ')
}

describe('reopened interviews after the code presentation migration', () => {
  // A session saved before Knowledge code moved into code fields: the transcript
  // still holds the old one-line program; responses hold option ids only.
  it('shows current code and maps saved answers to the same choices and results', async () => {
    const itemIds = ['knowledge:functions-return-001', 'iq-fe-review-debounce']
    const base = interviews.plan(options)
    const plan: InterviewPlan = { ...base, steps: itemIds.map((itemId, index) => ({ index, sectionId: base.steps[0]!.sectionId, itemId, itemRevision: getInterviewItem(itemId)!.revision, followUps: [] })) }
    const responses = itemIds.map((itemId) => correctAnswer(itemId))
    const evaluations = new Map(await Promise.all(responses.map(async (response) => [response.itemId, await interviews.evaluate(response, true, 'browser', plan)] as const)))
    const transcript = [
      { speaker: 'interviewer' as const, kind: 'question', text: 'What does this print? `function add(a, b) { return a + b; } console.log(add(2, 3));`', itemId: itemIds[0], at: '2026-11-01T10:00:00.000Z' },
      { speaker: 'candidate' as const, kind: 'answer', text: 'let timer; return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms) }', itemId: itemIds[1], at: '2026-11-01T10:01:00.000Z' },
    ]
    const review = interviews.buildReview(plan, responses, evaluations, transcript)

    const [knowledge, debounce] = review.steps
    expect(knowledge!.item.interviewer).toBe('What does this print?')
    expect(knowledge!.item.code?.source).toBe('function add(a, b) {\n  return a + b;\n}\nconsole.log(add("2", 3));')
    expect(knowledge!.item.question).not.toHaveProperty('code')
    for (const step of review.steps) {
      // Content kept its revision, so the saved answer is judged against the same question.
      expect(plan.steps.find((entry) => entry.itemId === step.item.id)!.itemRevision).toBe(step.item.revision)
      expect(step.evaluation.result).toBe('correct')
      expect(chosenLabels(step.item, step.response!.answer)).toBe(step.evaluation.coach!.correctAnswer!.join('; '))
    }
    expect(chosenLabels(knowledge!.item, knowledge!.response!.answer)).toBe('23')
    expect(chosenLabels(debounce!.item, debounce!.response!.answer)).toMatch(/^```js\nlet timer\nreturn \(\.\.\.args\) => \{/)
    expect(review.transcript).toEqual(transcript)
  })
})

describe('saved interview sessions (I05)', () => {
  let userId = ''
  let otherUserId = ''
  let before: Awaited<ReturnType<typeof curriculumCounts>>

  beforeAll(async () => {
    userId = (await db.user.create({ data: { email: `interview-${randomUUID()}@example.test`, passwordHash: 'x', displayName: 'Candidate' } })).id
    otherUserId = (await db.user.create({ data: { email: `interview-${randomUUID()}@example.test`, passwordHash: 'x', displayName: 'Other' } })).id
    before = await curriculumCounts(userId)
  })

  afterAll(async () => {
    await db.interviewSession.deleteMany({ where: { userId: { in: [userId, otherUserId] } } })
    await db.user.deleteMany({ where: { id: { in: [userId, otherUserId] } } })
  })

  it('runs a full mock interview without touching curriculum records', async () => {
    const detail = await interviews.createSession(userId, options)
    expect(detail.session).toMatchObject({ status: 'active', answered: 0, total: detail.script.plan.steps.length })
    for (const step of detail.script.plan.steps) {
      const evaluation = await interviews.recordResponse(userId, detail.session.id, correctAnswer(step.itemId))
      expect(evaluation.coach, 'mock interviews defer coaching to the review').toBeUndefined()
    }
    const duplicate = await interviews.recordResponse(userId, detail.session.id, correctAnswer(detail.script.plan.steps[0]!.itemId))
    expect(duplicate.duplicate).toBe(true)
    await interviews.saveTranscript(userId, detail.session.id, [{ speaker: 'interviewer', kind: 'question', text: 'Hello', at: new Date().toISOString() }], 2)
    const done = await interviews.complete(userId, detail.session.id, [{ speaker: 'interviewer', kind: 'outro', text: 'Thanks', at: new Date().toISOString() }])
    expect(done).toMatchObject({ status: 'completed', summary: { incorrect: 0, skipped: 0 } })
    await expect(interviews.recordResponse(userId, detail.session.id, correctAnswer(detail.script.plan.steps[0]!.itemId))).rejects.toMatchObject({ statusCode: 409 })

    const review = await interviews.review(userId, detail.session.id)
    expect(review.steps.length).toBeGreaterThanOrEqual(detail.script.plan.steps.length)
    expect(review.steps.every((step) => step.evaluation.coach)).toBe(true)
    expect(review.transcript).toHaveLength(1)

    expect(await curriculumCounts(userId)).toEqual(before)
  })

  it('coaches during guided interviews', async () => {
    const detail = await interviews.createSession(userId, { ...options, mode: 'guided' })
    const evaluation = await interviews.recordResponse(userId, detail.session.id, correctAnswer(detail.script.plan.steps[0]!.itemId))
    expect(evaluation.coach).toBeDefined()
  })

  it('accepts responses only for plan items', async () => {
    const detail = await interviews.createSession(userId, options)
    const outside = [...getInterviewContent().items.keys()].find((id) => !detail.script.plan.steps.some((step) => step.itemId === id || step.followUps.some((followUp) => followUp.itemId === id)))!
    await expect(interviews.recordResponse(userId, detail.session.id, correctAnswer(outside))).rejects.toMatchObject({ statusCode: 400 })
  })

  it('keeps sessions private to their owner', async () => {
    const detail = await interviews.createSession(userId, options)
    await expect(interviews.getSession(otherUserId, detail.session.id)).rejects.toMatchObject({ statusCode: 404 })
    await expect(interviews.deleteSession(otherUserId, detail.session.id)).rejects.toMatchObject({ statusCode: 404 })
    await expect(interviews.recordResponse(otherUserId, detail.session.id, correctAnswer(detail.script.plan.steps[0]!.itemId))).rejects.toMatchObject({ statusCode: 404 })
  })

  it('imports a local session after re-evaluating it on the server', async () => {
    const script = interviews.script(interviews.plan(options))
    const responses = script.plan.steps.map((step, index) => index === 0 ? { ...correctAnswer(step.itemId), skipped: true, answer: {} } : correctAnswer(step.itemId))
    const session = await interviews.importLocal(userId, { plan: script.plan, responses, transcript: [], completed: true, startedAt: new Date(Date.now() - 60_000).toISOString() })
    expect(session).toMatchObject({ status: 'completed', summary: { skipped: 1 } })
    const history = await interviews.listSessions(userId)
    expect(history[0]!.id).toBeDefined()
    expect(history.some((entry) => entry.id === session.id)).toBe(true)
    expect(await curriculumCounts(userId)).toEqual(before)
  })

  it('tracks active interview duration monotonically across save, complete, and local import', async () => {
    const detail = await interviews.createSession(userId, options)
    expect(detail.session.activeDurationMs).toBe(0)

    await interviews.saveTranscript(userId, detail.session.id, [], 0, 12_500)
    // Lower duration from a stale tab never rewinds recorded active time.
    await interviews.saveTranscript(userId, detail.session.id, [], 0, 4_000)
    const resumed = await interviews.getSession(userId, detail.session.id)
    expect(resumed.session.activeDurationMs).toBe(12_500)

    const completed = await interviews.complete(userId, detail.session.id, [], 19_000)
    expect(completed.activeDurationMs).toBe(19_000)

    const script = interviews.script(interviews.plan(options))
    const imported = await interviews.importLocal(userId, {
      plan: script.plan,
      responses: [correctAnswer(script.plan.steps[0]!.itemId)],
      transcript: [],
      completed: true,
      activeDurationMs: 42_000,
    })
    expect(imported.activeDurationMs).toBe(42_000)
  })

  it('deletes a session with its responses', async () => {
    const detail = await interviews.createSession(userId, options)
    await interviews.recordResponse(userId, detail.session.id, correctAnswer(detail.script.plan.steps[0]!.itemId))
    await interviews.deleteSession(userId, detail.session.id)
    expect(await db.interviewResponse.count({ where: { sessionId: detail.session.id } })).toBe(0)
  })
})
