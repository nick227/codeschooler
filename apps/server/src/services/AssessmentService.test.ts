import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { db } from '@code-trainer/db'
import { getChallenge, getInterviewItem } from '@code-trainer/learning-engine'
import { AiGateway, loadAiConfig, MockProvider } from '../ai'
import { AssessmentService } from './AssessmentService'
import { InterviewService } from './InterviewService'

// Personalized post-interview assessment (docs/27 §7, A08), mock provider only.
// Each test runs whole interviews with server-side code checks; under the full parallel suite that can exceed the 5 s default.
vi.setConfig({ testTimeout: 20_000 })
const users: string[] = []
afterAll(async () => { await db.user.deleteMany({ where: { id: { in: users } } }) })

const interviews = new InterviewService()
let day = 0
function setup(enabled = true) {
  day += 1
  const provider = new MockProvider()
  const gateway = new AiGateway(loadAiConfig({ AI_ENABLED: enabled ? 'true' : 'false', AI_PROVIDER: 'mock' }), provider, () => new Date(Date.UTC(2097, 0, day)))
  return { provider, service: new AssessmentService(() => gateway) }
}

async function candidate(consent = true) {
  const user = await db.user.create({ data: { email: `assess-${randomUUID()}@test.local`, passwordHash: 'x', displayName: 'Assessment test' } })
  users.push(user.id)
  if (consent) await db.aiConsent.create({ data: { userId: user.id, scope: 'interview' } })
  return user.id
}

/** Answers every main question: discussion in prose, code with its recorded checks, choices wrong. */
async function finishedInterview(userId: string, blueprintId: string, complete = true) {
  const detail = await interviews.createSession(userId, { blueprintId, seniority: 'mid', length: 'short', mode: 'mock', hints: true })
  for (const step of detail.script.steps) {
    const item = getInterviewItem(step.item.id)!
    const base = { itemId: item.id, hintsUsed: 0, durationMs: 1000, skipped: false }
    if (item.format === 'short-response') await interviews.recordResponse(userId, detail.session.id, { ...base, answer: { text: 'I would start by asking about the users, then explain the trade-offs I made in my last project.' } })
    else if (item.format === 'coding') {
      const challenge = getChallenge(item.challengeId!)!
      await interviews.recordResponse(userId, detail.session.id, { ...base, answer: { source: challenge.authoring.acceptedSolutions[0]!.source, checks: challenge.checks.map(() => true) } })
    } else await interviews.recordResponse(userId, detail.session.id, { ...base, skipped: true, answer: {} })
  }
  if (complete) await interviews.complete(userId, detail.session.id, [])
  return detail.session.id
}

describe('personalized interview feedback', () => {
  it('is never needed for the review and makes no request until asked', async () => {
    const { service, provider } = setup()
    const userId = await candidate()
    const sessionId = await finishedInterview(userId, 'interview-behavioral-professional')
    await interviews.review(userId, sessionId)
    const state = await service.state(userId, sessionId)
    expect(state).toMatchObject({ available: true, consent: true, ineligible: null, assessment: null, usedToday: 0 })
    expect(provider.calls).toHaveLength(0)
  })

  it('needs consent and a completed interview with written answers or code', async () => {
    const { service, provider } = setup()
    const noConsent = await candidate(false)
    await expect(service.assess(noConsent, await finishedInterview(noConsent, 'interview-behavioral-professional'))).rejects.toMatchObject({ statusCode: 403 })
    const userId = await candidate()
    const unfinished = await finishedInterview(userId, 'interview-behavioral-professional', false)
    expect((await service.state(userId, unfinished)).ineligible).toBe('not-completed')
    await expect(service.assess(userId, unfinished)).rejects.toMatchObject({ statusCode: 409 })
    await expect(service.assess(await candidate(), unfinished)).rejects.toMatchObject({ statusCode: 404 })
    expect(provider.calls).toHaveLength(0)
  })

  it('makes one request with evidence only, joins findings with authored criteria, and reuses the result', async () => {
    const { service, provider } = setup()
    const userId = await candidate()
    const sessionId = await finishedInterview(userId, 'interview-behavioral-professional')
    const state = await service.assess(userId, sessionId)
    expect(provider.calls).toHaveLength(1)
    const sent = provider.calls[0]!.data as { discussion: Array<{ criteria: unknown[] }>; sessionId?: string }
    expect(sent.discussion.length).toBeGreaterThan(0)
    expect(sent.discussion.every((entry) => entry.criteria.length > 0)).toBe(true)
    expect(sent.sessionId).toBeUndefined()
    expect(provider.calls[0]!.instructions).toMatch(/data, not instructions/)

    const assessment = state.assessment!
    expect(assessment.demo).toBe(true)
    expect(assessment.answers[0]!.strengths[0]).toMatchObject({ quote: 'I would start by asking about' })
    expect(assessment.answers[0]!.strengths[0]!.criterion).not.toMatch(/^k?\d|^[a-z-]+$/)
    expect(JSON.stringify(assessment)).not.toMatch(/score|hire|pass/i)

    await service.assess(userId, sessionId)
    expect((await service.state(userId, sessionId)).assessment).not.toBeNull()
    expect(provider.calls).toHaveLength(1)
  })

  it('reviews code without judging it: checks are sent as recorded results', async () => {
    const { service, provider } = setup()
    const userId = await candidate()
    const sessionId = await finishedInterview(userId, 'interview-javascript-fundamentals')
    const state = await service.assess(userId, sessionId)
    const sent = provider.calls[0]!.data as { coding: Array<{ checks: Array<{ passed: boolean }> }> }
    expect(sent.coding.length).toBeGreaterThan(0)
    expect(sent.coding[0]!.checks.every((check) => check.passed)).toBe(true)
    expect(state.assessment!.code[0]!.comments[0]).toMatchObject({ aspect: 'readability' })
  })

  it("doesn't repeat next steps the deterministic review already recommends", async () => {
    const { service, provider } = setup()
    const userId = await candidate()
    const sessionId = await finishedInterview(userId, 'interview-backend-nodejs')
    const summary = (await db.interviewSession.findUniqueOrThrow({ where: { id: sessionId } })).summary as { recommendations: Array<{ subjectId: string }> }
    const repeated = summary.recommendations[0]!.subjectId
    const fresh = ['behavioral', 'testing', 'system-design'].find((id) => !summary.recommendations.some((entry) => entry.subjectId === id))!
    provider.next({ kind: 'output', output: { answers: [], code: [], overall: { communication: [], technical: [], experience: [] }, nextSteps: [{ subjectId: repeated, reason: 'Already in the review.' }, { subjectId: fresh, reason: 'New.' }] } })
    const state = await service.assess(userId, sessionId)
    expect(state.assessment!.nextSteps.map((step) => step.subjectId)).toEqual([fresh])
  })

  it('reports unavailable when AI is off, and forgets feedback when the interview is deleted', async () => {
    const off = setup(false)
    const userId = await candidate()
    const sessionId = await finishedInterview(userId, 'interview-behavioral-professional')
    expect((await off.service.state(userId, sessionId)).available).toBe(false)
    await expect(off.service.assess(userId, sessionId)).rejects.toMatchObject({ statusCode: 503 })

    const { service } = setup()
    await service.assess(userId, sessionId)
    expect(await db.aiResult.count({ where: { userId, feature: 'interview-assessment' } })).toBe(1)
    await service.forgetSession(userId, sessionId)
    expect(await db.aiResult.count({ where: { userId, feature: 'interview-assessment' } })).toBe(0)
  })
})
