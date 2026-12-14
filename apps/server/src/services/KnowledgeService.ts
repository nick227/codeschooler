import { answerFeedback, expectedSelection, matchQuestionAnswer } from '@code-trainer/evaluators'
import { db, Prisma } from '@code-trainer/db'
import { getQuestionPrivate, listKnowledgeLessons, listQuizSets } from '@code-trainer/learning-engine'
import { lessonQuestionIds, type Question } from '@code-trainer/content-schema'
import { recordMasteryEvidenceForSkills, withLockRetry } from './mastery'

export interface AnswerInput {
  questionId: string
  selectedOptionIds: string[]
  attemptId: string
  durationMs: number
  hintsUsed?: number
}

export class KnowledgeService {
  grade(input: AnswerInput) {
    const found = getQuestionPrivate(input.questionId)
    if (!found) throw { statusCode: 404, message: 'Question not found' }
    return { correct: answerMatches(found.question, input.selectedOptionIds), explanation: found.question.answer.explanation, expected: expectedSelection(found.question), feedback: answerFeedback(found.question, input.selectedOptionIds), duplicate: false }
  }

  /**
   * Catalog ids (quiz sets and Knowledge lessons) the learner has completed.
   * Each is complete when every one of its questions has a correct answer at
   * the question's current revision. A question's revision is bumped when its
   * answer changes, so answers given to an earlier version no longer count;
   * wording-only edits keep the revision and keep the learner's completion.
   * A lesson only references questions, so an answer counts the same whether
   * it was given in a lesson's embedded check, its reinforcement questions or
   * an older quiz set. Reading a lesson never completes it (ReadingService).
   * Every graded answer writes verified evidence carrying the question
   * revision (see submit).
   */
  async listCompletedKnowledgeIds(userId: string): Promise<string[]> {
    const evidence = await db.learningEvidence.findMany({
      where: {
        userId, kind: 'CONCEPT_CHECK', verified: true,
        result: { in: ['INDEPENDENT_SUCCESS', 'HINTED_SUCCESS'] },
        clientEventId: { startsWith: 'question:' },
      },
      select: { challengeId: true, contentRevision: true },
    })
    const passed = new Set(evidence.map((entry) => `${entry.challengeId}@${entry.contentRevision}`))
    const isPassed = (questionId: string) => {
      const found = getQuestionPrivate(questionId)
      return Boolean(found && passed.has(`${questionId}@${found.question.revision}`))
    }
    const sets = listQuizSets()
      .filter((quiz) => quiz.questions.length > 0 && quiz.questions.every((question) => isPassed(question.id)))
      .map((quiz) => quiz.id)
    const lessons = listKnowledgeLessons()
      .filter((lesson) => lessonQuestionIds(lesson).every(isPassed))
      .map((lesson) => lesson.id)
    return [...sets, ...lessons]
  }

  async submit(userId: string, input: AnswerInput) {
    const found = getQuestionPrivate(input.questionId)
    if (!found) throw { statusCode: 404, message: 'Question not found' }
    const existing = await db.questionAttempt.findUnique({
      where: { userId_attemptId: { userId, attemptId: input.attemptId } },
    })
    if (existing) {
      if (existing.questionId !== input.questionId) throw { statusCode: 409, message: 'Attempt ID already used' }
      return { correct: existing.correct, explanation: found.question.answer.explanation, expected: expectedSelection(found.question), feedback: answerFeedback(found.question, input.selectedOptionIds), duplicate: true }
    }

    const correct = answerMatches(found.question, input.selectedOptionIds)
    const result = correct ? (input.hintsUsed ?? 0) === 0 ? 'INDEPENDENT_SUCCESS' : 'HINTED_SUCCESS' : 'FAILED'
    await withLockRetry(() => db.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.questionAttempt.create({
        data: {
          userId, attemptId: input.attemptId, questionId: input.questionId, quizSetId: found.quizSet.id,
          selectedOptionIds: input.selectedOptionIds, correct, hintsUsed: input.hintsUsed ?? 0, durationMs: input.durationMs,
        },
      })
      await tx.learningEvidence.create({
        data: {
          userId, clientEventId: `question:${input.attemptId}`, challengeId: input.questionId,
          contentRevision: found.question.revision, kind: 'CONCEPT_CHECK', result,
          hintsUsed: input.hintsUsed ?? 0, attempts: 1, occurredAt: new Date(), verified: true,
        },
      })
      const score = correct ? ((input.hintsUsed ?? 0) === 0 ? 1 : 0.8) : 0
      await recordMasteryEvidenceForSkills(tx, userId, found.question.skills, score)
    }))
    return { correct, explanation: found.question.answer.explanation, expected: expectedSelection(found.question), feedback: answerFeedback(found.question, input.selectedOptionIds), duplicate: false }
  }
}

function answerMatches(question: Question, selected: string[]) {
  return matchQuestionAnswer(question, selected)
}
