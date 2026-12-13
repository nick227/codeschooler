import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { db } from '@code-trainer/db'
import { selectPersonalQuestions, type InterviewPlan } from '@code-trainer/learning-engine'
import { AiGateway, loadAiConfig, MockProvider } from '../ai'
import { InterviewService } from '../services/InterviewService'
import { ConsultationService } from './ConsultationService'
import { resumes } from './ResumeService'

// Résumé uploads start the extraction worker; under the full parallel suite that can exceed the 5 s default.
vi.setConfig({ testTimeout: 20_000 })

// Résumé-informed interviews (docs/27 §8, A07): zero requests at session
// start, a versioned snapshot in the plan, and redaction when the résumé goes.
const RESUME = `Riley Example
riley@example.com
Full Stack Developer, Example Health (2021 - present)
Built a patient booking app in TypeScript and React used by 40 clinics.
Responsible for the Node.js API and PostgreSQL database.`

const users: string[] = []
afterAll(async () => { await db.user.deleteMany({ where: { id: { in: users } } }) })

const interviews = new InterviewService()
const options = { blueprintId: 'interview-full-stack-javascript', seniority: 'mid', length: 'standard', mode: 'mock', hints: true } as const

async function analysedCandidate() {
  const user = await db.user.create({ data: { email: `personal-${randomUUID()}@test.local`, passwordHash: 'x', displayName: 'Personal test' } })
  users.push(user.id)
  await db.aiConsent.create({ data: { userId: user.id, scope: 'resume' } })
  await resumes.upload(user.id, { filename: 'cv.txt', contentType: 'text/plain', data: Buffer.from(RESUME).toString('base64') })
  const provider = new MockProvider()
  const gateway = new AiGateway(loadAiConfig({ AI_ENABLED: 'true', AI_PROVIDER: 'mock' }), provider, () => new Date(Date.UTC(2096, 1, 1)))
  await new ConsultationService(() => gateway).analyze(user.id)
  expect(provider.calls).toHaveLength(1)
  return user.id
}

describe('résumé question selection', () => {
  const candidate = (text: string, tags: Partial<{ languages: string[]; technologies: string[]; subjects: string[] }> = {}) => ({ text, evidence: 'e', languages: [], technologies: [], subjects: [], ...tags })

  it('applies the interview scope and length cap', () => {
    const picked = selectPersonalQuestions({ ...options, length: 'short' }, [candidate('Python?', { languages: ['python'] }), candidate('Node?', { technologies: ['nodejs'] }), candidate('General?')])
    expect(picked).toEqual([{ id: 'rq-1', text: 'Node?', evidence: 'e' }])
    expect(selectPersonalQuestions({ ...options, length: 'long' }, [candidate('A'), candidate('B'), candidate('C'), candidate('D')])).toHaveLength(3)
  })

  it('respects the subjects chosen for a custom interview', () => {
    const custom = { ...options, blueprintId: 'interview-custom', subjects: ['testing'] }
    const picked = selectPersonalQuestions(custom, [candidate('Databases?', { subjects: ['databases'] }), candidate('Tests?', { subjects: ['testing'] }), candidate('Untagged?')])
    expect(picked.map((question) => question.text)).toEqual(['Tests?', 'Untagged?'])
  })
})

describe('résumé-informed interviews', () => {
  it('needs a stored analysis and makes no request at session start', async () => {
    const user = await db.user.create({ data: { email: `personal-${randomUUID()}@test.local`, passwordHash: 'x', displayName: 'No analysis' } })
    users.push(user.id)
    await expect(interviews.createSession(user.id, { ...options, personalize: true })).rejects.toMatchObject({ statusCode: 400 })
  })

  it('opens with a "Your experience" section from the snapshot, ungraded, then the usual plan', async () => {
    const userId = await analysedCandidate()
    const before = await db.aiRequest.count({ where: { userId } })
    const detail = await interviews.createSession(userId, { ...options, personalize: true })
    expect(await db.aiRequest.count({ where: { userId } })).toBe(before)

    const plan = (await db.interviewSession.findUniqueOrThrow({ where: { id: detail.session.id } })).plan as unknown as InterviewPlan
    expect(plan.options.personalize).toBe(true)
    expect(plan.personal).toMatchObject({ resumeVersion: 1, questions: [{ id: 'rq-1' }] })
    expect(plan.personal!.intro).toContain('Full Stack Developer, Example Health')
    expect(plan.steps[0]).toMatchObject({ index: 0, sectionId: 'your-experience', itemId: 'rq-1' })
    expect(plan.steps.slice(1).every((step, index) => step.index === index + 1 && !step.itemId.startsWith('rq-'))).toBe(true)
    expect(detail.script.sections[0]).toMatchObject({ id: 'your-experience', title: 'Your experience' })
    expect(detail.script.steps[0]!.item).toMatchObject({ format: 'short-response', interviewer: plan.personal!.questions[0]!.text })
    expect(JSON.stringify(detail.script)).not.toContain('riley@example.com')

    const evaluation = await interviews.recordResponse(userId, detail.session.id, { itemId: 'rq-1', answer: { text: 'I owned the booking API and its tests.' }, hintsUsed: 0, durationMs: 1000, skipped: false })
    expect(evaluation).toMatchObject({ result: 'answered', evaluatedBy: 'ungraded', score: 0 })
    expect(interviews.hint('rq-1', 1).hint).toMatch(/concrete example/)
    const review = await interviews.review(userId, detail.session.id)
    expect(review.steps[0]).toMatchObject({ sectionTitle: 'Your experience', evaluation: { result: 'answered' } })
    expect(review.steps[0]!.evaluation.coach?.guidance?.purpose).toMatch(/claims hold up/)
  })

  it('keeps a saved interview unchanged when the résumé is replaced, and redacts it when the résumé is deleted', async () => {
    const userId = await analysedCandidate()
    const detail = await interviews.createSession(userId, { ...options, personalize: true })
    const question = detail.script.steps[0]!.item.interviewer
    await interviews.saveTranscript(userId, detail.session.id, [{ role: 'interviewer', kind: 'question', text: question, at: 1 } as never, { role: 'candidate', kind: 'answer', text: 'My answer', at: 2 } as never])
    await interviews.recordResponse(userId, detail.session.id, { itemId: 'rq-1', answer: { text: 'My answer' }, hintsUsed: 0, durationMs: 1000, skipped: false })

    await resumes.upload(userId, { filename: 'cv2.txt', contentType: 'text/plain', data: Buffer.from(`${RESUME}\nNew line about Kubernetes work.`).toString('base64') })
    expect((await interviews.getSession(userId, detail.session.id)).script.steps[0]!.item.interviewer).toBe(question)

    await resumes.delete(userId)
    const after = await interviews.getSession(userId, detail.session.id)
    expect(after.script.steps[0]!.item.interviewer).toBe('Removed with your résumé')
    expect(after.script.sections[0]!.intro).toBe('Removed with your résumé')
    expect(after.transcript.map((entry) => entry.text)).toEqual(['Removed with your résumé', 'My answer'])
    expect(JSON.stringify(after)).not.toContain('Example Health')
    expect(after.responses[0]).toMatchObject({ itemId: 'rq-1' })
  })

  it('refuses personalized plans held by the browser', async () => {
    const plan = interviews.plan(options)
    const forged = { ...plan, personal: { resumeVersion: 1, intro: 'x', questions: [{ id: 'rq-1', text: 'q', evidence: 'e' }] } }
    expect(() => interviews.validatePlan(forged)).toThrow()
    expect(() => interviews.validatePlan({ ...plan, options: { ...plan.options, personalize: true } })).toThrow()
  })
})
