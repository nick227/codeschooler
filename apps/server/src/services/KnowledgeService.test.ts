import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@code-trainer/db'
import { expectedSelection } from '@code-trainer/evaluators'
import { getKnowledgeLesson, getQuestionPrivate, getQuizSet } from '@code-trainer/learning-engine'
import { lessonQuestionIds } from '@code-trainer/content-schema'
import { KnowledgeService } from './KnowledgeService'

describe('KnowledgeService', () => {
  const service = new KnowledgeService()
  let userId = ''

  beforeAll(async () => {
    const user = await db.user.create({ data: { email: `knowledge-${randomUUID()}@example.test`, passwordHash: 'x', displayName: 'Learner' } })
    userId = user.id
  })

  afterAll(async () => {
    await db.learningEvidence.deleteMany({ where: { userId } })
    await db.questionAttempt.deleteMany({ where: { userId } })
    await db.masteryRecord.deleteMany({ where: { userId } })
    await db.user.delete({ where: { id: userId } })
  })

  it('reveals the correct selection, in request format, after an answer', () => {
    const graded = service.grade({ questionId: 'http-status-class-001', selectedOptionIds: ['s200:client'], attemptId: 'grade-only-1', durationMs: 1 })
    expect(graded.correct).toBe(false)
    expect(graded.expected).toEqual(['s200:success', 's404:client', 's503:server', 's301:redirect'])
  })

  it('grades a whole quiz in parallel when its questions share skills', async () => {
    const quiz = getQuizSet('http-status-comparison')!
    const attempt = randomUUID()
    const results = await Promise.all(quiz.questions.map((question) => service.submit(userId, {
      questionId: question.id, selectedOptionIds: ['wrong'], attemptId: `${attempt}:${question.id}`, durationMs: 1,
    })))
    expect(results).toHaveLength(quiz.questions.length)

    const skillUses = new Map<string, number>()
    for (const skill of quiz.questions.flatMap((question) => question.skills)) skillUses.set(skill, (skillUses.get(skill) ?? 0) + 1)
    const mastery = await db.masteryRecord.findMany({ where: { userId } })
    expect(new Map(mastery.map((record) => [record.skillId, record.evidenceCount]))).toEqual(skillUses)
  })

  it('keeps the highest mastery score when a later answer is wrong', async () => {
    const question = getQuizSet('http-status-comparison')!.questions.find((entry) => entry.id === 'http-method-intent-002')!
    await service.submit(userId, { questionId: question.id, selectedOptionIds: ['get'], attemptId: randomUUID(), durationMs: 1 })
    await service.submit(userId, { questionId: question.id, selectedOptionIds: ['post'], attemptId: randomUUID(), durationMs: 1 })
    const record = await db.masteryRecord.findUniqueOrThrow({ where: { userId_skillId: { userId, skillId: question.skills[0]! } } })
    expect(record.masteryScore).toBe(1)
  })

  it('counts a quiz complete only when every answer matches the current question revision', async () => {
    const quiz = getQuizSet('http-status-comparison')!
    const learner = await db.user.create({ data: { email: `knowledge-rev-${randomUUID()}@example.test`, passwordHash: 'x', displayName: 'Reviser' } })
    try {
      const record = (questionId: string, contentRevision: number) => db.learningEvidence.create({ data: {
        userId: learner.id, clientEventId: `question:${randomUUID()}`, challengeId: questionId, contentRevision,
        kind: 'CONCEPT_CHECK', result: 'INDEPENDENT_SUCCESS', hintsUsed: 0, attempts: 1, occurredAt: new Date(), verified: true,
      } })
      const [changed, ...rest] = quiz.questions
      for (const question of rest) await record(question.id, question.revision)
      await record(changed!.id, changed!.revision - 1)
      expect(await service.listCompletedKnowledgeIds(learner.id)).not.toContain(quiz.id)
      await record(changed!.id, changed!.revision)
      expect(await service.listCompletedKnowledgeIds(learner.id)).toContain(quiz.id)
    } finally {
      await db.learningEvidence.deleteMany({ where: { userId: learner.id } })
      await db.user.delete({ where: { id: learner.id } })
    }
  })

  it('completes a lesson from its own questions, wherever they were answered', async () => {
    const topic = getKnowledgeLesson('http-choosing-status')!
    const learner = await db.user.create({ data: { email: `knowledge-topic-${randomUUID()}@example.test`, passwordHash: 'x', displayName: 'Reader' } })
    try {
      const [last, ...rest] = [...lessonQuestionIds(topic)].reverse()
      for (const questionId of rest) {
        const correct = expectedSelection(getQuestionPrivate(questionId)!.question)
        await service.submit(learner.id, { questionId, selectedOptionIds: correct, attemptId: randomUUID(), durationMs: 1 })
      }
      expect(await service.listCompletedKnowledgeIds(learner.id)).not.toContain(topic.id)
      const final = getQuestionPrivate(last!)!.question
      await db.learningEvidence.create({ data: {
        userId: learner.id, clientEventId: `question:${randomUUID()}`, challengeId: final.id, contentRevision: final.revision,
        kind: 'CONCEPT_CHECK', result: 'INDEPENDENT_SUCCESS', hintsUsed: 0, attempts: 1, occurredAt: new Date(), verified: true,
      } })
      expect(await service.listCompletedKnowledgeIds(learner.id)).toContain(topic.id)
      // A folded quiz set completes once its questions are answered, whichever modules now teach them,
      // so earlier progress and new progress agree.
      const folded = getQuizSet('http-status-comparison')!
      for (const question of folded.questions) {
        await service.submit(learner.id, { questionId: question.id, selectedOptionIds: expectedSelection(question), attemptId: randomUUID(), durationMs: 1 })
      }
      expect(await service.listCompletedKnowledgeIds(learner.id)).toContain('http-status-comparison')
    } finally {
      await db.learningEvidence.deleteMany({ where: { userId: learner.id } })
      await db.questionAttempt.deleteMany({ where: { userId: learner.id } })
      await db.masteryRecord.deleteMany({ where: { userId: learner.id } })
      await db.user.delete({ where: { id: learner.id } })
    }
  })
})
