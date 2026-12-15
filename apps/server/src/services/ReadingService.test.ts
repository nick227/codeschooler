import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@code-trainer/db'
import { expectedSelection } from '@code-trainer/evaluators'
import { getQuestionPrivate } from '@code-trainer/learning-engine'
import { KnowledgeService } from './KnowledgeService'
import { ReadingService } from './ReadingService'

describe('ReadingService', () => {
  const reading = new ReadingService()
  const knowledge = new KnowledgeService()
  const lessonId = 'http-methods-and-status'
  let userId = ''

  beforeAll(async () => {
    const user = await db.user.create({ data: { email: `reading-${randomUUID()}@example.test`, passwordHash: 'x', displayName: 'Reader' } })
    userId = user.id
  })

  afterAll(async () => {
    await db.readingProgress.deleteMany({ where: { userId } })
    await db.learningEvidence.deleteMany({ where: { userId } })
    await db.questionAttempt.deleteMany({ where: { userId } })
    await db.masteryRecord.deleteMany({ where: { userId } })
    await db.user.delete({ where: { id: userId } })
  })

  it('records visits and position, and keeps the earliest visit and read times across devices', async () => {
    await reading.record(userId, lessonId, { revision: 2, visits: 1, at: '2026-12-01T10:00:00.000Z' })
    await reading.record(userId, lessonId, { revision: 2, position: 'methods', at: '2026-12-01T10:05:00.000Z' })
    // A stale update from another device moves the first visit earlier but nothing else back.
    await reading.record(userId, lessonId, { revision: 2, at: '2026-12-01T09:00:00.000Z' })
    await reading.record(userId, lessonId, { revision: 2, read: true, at: '2026-12-01T10:20:00.000Z' })
    const merged = await reading.record(userId, lessonId, { revision: 2, visits: 2, read: true, at: '2026-12-01T09:30:00.000Z' })
    expect(merged).toMatchObject({ position: 'methods', visits: 3, firstVisitedAt: '2026-12-01T09:00:00.000Z', readAt: '2026-12-01T09:30:00.000Z' })
    const unread = await reading.record(userId, lessonId, { revision: 2, read: false })
    expect(unread.readAt).toBeUndefined()
  })

  it('rejects unknown lessons and sections', async () => {
    await expect(reading.record(userId, 'no-such-lesson', { revision: 1 })).rejects.toMatchObject({ statusCode: 404 })
    await expect(reading.record(userId, lessonId, { revision: 1, position: 'nowhere' })).rejects.toMatchObject({ statusCode: 400 })
  })

  it('lists every lesson opened, most recently read first, and drops lessons that no longer exist', async () => {
    await reading.record(userId, 'urls-queries-and-routing', { revision: 2, visits: 1, position: 'anatomy' })
    await db.readingProgress.create({ data: { userId, lessonId: 'retired-lesson', lessonRevision: 1, visits: 1, firstVisitedAt: new Date(), lastVisitedAt: new Date() } })
    const items = await reading.list(userId)
    expect(items.map((item) => item.lessonId)).toEqual(['urls-queries-and-routing', lessonId])
    expect(items[0]).toMatchObject({ position: 'anatomy', visits: 1 })
  })

  it('reports understanding from answers only, including corrections', async () => {
    const before = await reading.progress(userId, lessonId)
    expect(before.reading?.visits).toBe(3)
    expect(before.completed).toBe(false)
    expect(before.questions.every((question) => question.status === 'unanswered')).toBe(true)

    const questionId = 'http-method-intent-002'
    await knowledge.submit(userId, { questionId, selectedOptionIds: ['wrong'], attemptId: randomUUID(), durationMs: 1 })
    let state = (await reading.progress(userId, lessonId)).questions.find((question) => question.questionId === questionId)
    expect(state).toMatchObject({ status: 'incorrect', attempts: 1, corrected: false })

    await knowledge.submit(userId, { questionId, selectedOptionIds: expectedSelection(getQuestionPrivate(questionId)!.question), attemptId: randomUUID(), durationMs: 1 })
    state = (await reading.progress(userId, lessonId)).questions.find((question) => question.questionId === questionId)
    expect(state).toMatchObject({ status: 'correct', attempts: 2, corrected: true })
    // The correct answer comes back with its explanation, so revisiting shows it again.
    expect(state?.review?.selected).toEqual(expectedSelection(getQuestionPrivate(questionId)!.question))
    expect(state?.review?.explanation.length).toBeGreaterThan(10)
    // A later wrong pick changes neither the status nor what is restored.
    await knowledge.submit(userId, { questionId, selectedOptionIds: ['wrong'], attemptId: randomUUID(), durationMs: 1 })
    state = (await reading.progress(userId, lessonId)).questions.find((question) => question.questionId === questionId)
    expect(state).toMatchObject({ status: 'correct', review: { selected: expectedSelection(getQuestionPrivate(questionId)!.question) } })
  })
})
