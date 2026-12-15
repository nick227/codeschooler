import { db } from '@code-trainer/db'
import { KnowledgeService } from './KnowledgeService'
import { getQuestionPrivate, getKnowledgeLesson } from '@code-trainer/learning-engine'
import { lessonQuestionIds } from '@code-trainer/content-schema'

export interface ReadingInput {
  revision: number
  position?: string
  visits?: number
  read?: boolean
  at?: string
}

interface ReadingRow {
  lessonId: string; lessonRevision: number; position: string | null; visits: number
  firstVisitedAt: Date; lastVisitedAt: Date; readAt: Date | null
}

function toReading(row: ReadingRow) {
  return {
    lessonId: row.lessonId,
    revision: row.lessonRevision,
    ...(row.position ? { position: row.position } : {}),
    visits: row.visits,
    firstVisitedAt: row.firstVisitedAt.toISOString(),
    lastVisitedAt: row.lastVisitedAt.toISOString(),
    ...(row.readAt ? { readAt: row.readAt.toISOString() } : {}),
  }
}

/**
 * Reading activity in Knowledge lessons (docs/33). It answers "where was I"
 * and "have I read this", never "do I understand this": understanding comes
 * only from answered questions (LearningEvidence), so nothing here touches
 * evidence, mastery, XP or completion.
 */
export class ReadingService {
  private lessonOr404(lessonId: string) {
    const lesson = getKnowledgeLesson(lessonId)
    if (!lesson) throw { statusCode: 404, message: 'Knowledge lesson not found' }
    return lesson
  }

  /**
   * Visits add, the newest position wins, and the earliest read time is kept,
   * so the same call records a page view, a scroll position, a "mark as read"
   * or a whole device's record merged after signing in.
   */
  async record(userId: string, lessonId: string, input: ReadingInput) {
    const lesson = this.lessonOr404(lessonId)
    if (input.position && !lesson.sections.some((section) => section.id === input.position)) {
      throw { statusCode: 400, message: 'Unknown section' }
    }
    const now = new Date()
    const parsed = input.at ? new Date(input.at) : now
    const at = Number.isNaN(parsed.getTime()) || parsed > now ? now : parsed
    const visits = input.visits ?? 0
    const existing = await db.readingProgress.findUnique({ where: { userId_lessonId: { userId, lessonId } } })
    if (!existing) {
      const created = await db.readingProgress.upsert({
        where: { userId_lessonId: { userId, lessonId } },
        create: {
          userId, lessonId, lessonRevision: input.revision, position: input.position ?? null, visits,
          firstVisitedAt: at, lastVisitedAt: at, readAt: input.read ? at : null,
        },
        update: { visits: { increment: visits } },
      })
      return toReading(created)
    }
    const newer = at >= existing.lastVisitedAt
    const readAt = input.read === undefined ? existing.readAt
      : input.read ? (existing.readAt && existing.readAt < at ? existing.readAt : at)
      : null
    const updated = await db.readingProgress.update({
      where: { id: existing.id },
      data: {
        visits: { increment: visits },
        lessonRevision: newer ? input.revision : existing.lessonRevision,
        ...(newer && input.position ? { position: input.position } : {}),
        firstVisitedAt: at < existing.firstVisitedAt ? at : existing.firstVisitedAt,
        lastVisitedAt: newer ? at : existing.lastVisitedAt,
        readAt,
      },
    })
    return toReading(updated)
  }

  /** Every lesson this learner has opened, most recently read first. Lessons since removed are left out. */
  async list(userId: string) {
    const rows = await db.readingProgress.findMany({ where: { userId }, orderBy: { lastVisitedAt: 'desc' } })
    return rows.filter((row) => getKnowledgeLesson(row.lessonId)).map(toReading)
  }

  /** Reading plus each question's state at its current revision, from answer evidence. */
  async progress(userId: string, lessonId: string) {
    const lesson = this.lessonOr404(lessonId)
    const questionIds = lessonQuestionIds(lesson)
    const [reading, evidence, attempts] = await Promise.all([
      db.readingProgress.findUnique({ where: { userId_lessonId: { userId, lessonId } } }),
      db.learningEvidence.findMany({
        where: { userId, kind: 'CONCEPT_CHECK', verified: true, challengeId: { in: questionIds }, clientEventId: { startsWith: 'question:' } },
        select: { challengeId: true, contentRevision: true, result: true },
        orderBy: { occurredAt: 'asc' },
      }),
      db.questionAttempt.findMany({
        where: { userId, correct: true, questionId: { in: questionIds } },
        select: { questionId: true, selectedOptionIds: true },
        orderBy: { createdAt: 'desc' },
      }),
    ])
    const grader = new KnowledgeService()
    const questions = questionIds.map((questionId) => {
      const revision = getQuestionPrivate(questionId)?.question.revision
      const results = evidence.filter((entry) => entry.challengeId === questionId && entry.contentRevision === revision).map((entry) => entry.result !== 'FAILED')
      const firstCorrect = results.indexOf(true)
      const status = firstCorrect >= 0 ? 'correct' as const : results.length ? 'incorrect' as const : 'unanswered' as const
      return {
        questionId,
        status,
        attempts: results.length,
        corrected: firstCorrect > 0,
        ...(status === 'correct' ? reviewOf(grader, questionId, attempts) : {}),
      }
    })
    return {
      lessonId,
      ...(reading ? { reading: toReading(reading) } : {}),
      questions,
      completed: questions.length > 0 && questions.every((question) => question.status === 'correct'),
    }
  }
}

/**
 * The learner's latest correct selection, re-graded against the question as it
 * is now, so a correct answer shows again with its explanation when they return.
 * A selection that no longer matches (the answer changed) is not restored.
 */
function reviewOf(grader: KnowledgeService, questionId: string, attempts: Array<{ questionId: string; selectedOptionIds: unknown }>) {
  for (const attempt of attempts) {
    if (attempt.questionId !== questionId || !Array.isArray(attempt.selectedOptionIds)) continue
    const selected = attempt.selectedOptionIds.filter((id): id is string => typeof id === 'string')
    const graded = grader.grade({ questionId, selectedOptionIds: selected, attemptId: '', durationMs: 0 })
    if (!graded.correct) continue
    return { review: { selected, explanation: graded.explanation, expected: graded.expected, feedback: graded.feedback } }
  }
  return {}
}
