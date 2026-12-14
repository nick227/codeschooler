import { describe, expect, it } from 'vitest'
import { answerFeedback, correctAnswerLabels, expectedSelection, keyPointCoverage, matchQuestionAnswer } from '../questions'

describe('matchQuestionAnswer', () => {
  const choice = { type: 'multiple-select' as const, prompt: 'p', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }], answer: { correctOptionIds: ['a', 'c'], explanation: 'e' } }
  it('ignores selection order for choices and requires the exact set', () => {
    expect(matchQuestionAnswer(choice, ['c', 'a'])).toBe(true)
    expect(matchQuestionAnswer(choice, ['a'])).toBe(false)
    expect(matchQuestionAnswer(choice, ['a', 'b', 'c'])).toBe(false)
  })
  it('handles true-false, ordering and matching', () => {
    expect(matchQuestionAnswer({ answer: { value: false, explanation: 'e' } }, ['false'])).toBe(true)
    expect(matchQuestionAnswer({ answer: { orderedItemIds: ['x', 'y'], explanation: 'e' } }, ['y', 'x'])).toBe(false)
    expect(matchQuestionAnswer({ answer: { pairs: [{ leftId: 'l', rightId: 'r' }, { leftId: 'm', rightId: 's' }], explanation: 'e' } }, ['m:s', 'l:r'])).toBe(true)
  })
  it('accepts matching pairs whatever order the author listed them in', () => {
    const matching = { answer: { pairs: [{ leftId: 's200', rightId: 'ok' }, { leftId: 's503', rightId: 'server' }, { leftId: 's301', rightId: 'redirect' }], explanation: 'e' } }
    expect(matchQuestionAnswer(matching, ['s200:ok', 's301:redirect', 's503:server'])).toBe(true)
    expect(matchQuestionAnswer(matching, expectedSelection(matching))).toBe(true)
  })
  it('accepts the revealed answer for every authored Knowledge and Interview question', async () => {
    const { getInterviewContent, listQuizSets } = await import('@code-trainer/learning-engine')
    const questions = [
      ...listQuizSets().flatMap((quiz) => quiz.questions),
      ...[...getInterviewContent().items.values()].flatMap((item) => 'answer' in item && item.answer ? [item] : []),
    ]
    const rejected = questions.filter((question) => !matchQuestionAnswer(question as never, expectedSelection(question as never))).map((question) => question.id)
    expect(rejected).toEqual([])
  })
  it('labels the correct answer', () => {
    expect(correctAnswerLabels(choice)).toEqual(['A', 'C'])
  })
})

describe('answerFeedback', () => {
  it('explains the learner’s choice and, when it is wrong, the correct one', () => {
    const question = { answer: { correctOptionIds: ['get'], explanation: 'e', feedback: { get: 'reads', post: 'creates', put: 'replaces' } } }
    expect(answerFeedback(question, ['post'])).toEqual({ post: 'creates', get: 'reads' })
    expect(answerFeedback(question, ['get'])).toEqual({ get: 'reads' })
  })
  it('explains every row of a matching question and both sides of true-false', () => {
    expect(answerFeedback({ answer: { pairs: [{ leftId: 'a', rightId: 'x' }, { leftId: 'b', rightId: 'y' }], explanation: 'e', feedback: { a: 'A', b: 'B' } } }, ['a:y', 'b:x'])).toEqual({ a: 'A', b: 'B' })
    expect(answerFeedback({ answer: { value: false, explanation: 'e', feedback: { true: 'no', false: 'yes' } } }, ['true'])).toEqual({ true: 'no', false: 'yes' })
  })
  it('is empty when nothing is authored', () => {
    expect(answerFeedback({ answer: { correctOptionIds: ['a'], explanation: 'e' } }, ['b'])).toEqual({})
  })
})

describe('keyPointCoverage', () => {
  const points = [{ point: 'bubbling', terms: ['bubbl', 'event.target'] }, { point: 'one listener', terms: ['parent'] }]
  it('matches terms case-insensitively as words or prefixes inside words', () => {
    expect(keyPointCoverage('Events BUBBLE up, so check event.target', points)).toEqual([true, false])
    expect(keyPointCoverage('Attach it to the Parent.', points)).toEqual([false, true])
  })
  it('does not match across unrelated words', () => {
    expect(keyPointCoverage('', points)).toEqual([false, false])
  })
})

describe('authored interview answers', () => {
  // Legacy keyword terms still explain older sessions, so keep them consistent. Items without terms (behavioral) are ungraded only.
  it('every model answer satisfies its own key-point terms', async () => {
    const { getInterviewContent } = await import('@code-trainer/learning-engine')
    const uncovered: string[] = []
    for (const item of getInterviewContent().items.values()) {
      const pairs = item.format === 'short-response' ? [[item.keyPoints!, item.modelAnswer!] as const] : item.format === 'design' ? [[item.wrapUp!.keyPoints, item.wrapUp!.modelAnswer] as const] : []
      for (const [points, answer] of pairs) {
        keyPointCoverage(answer, points).forEach((covered, index) => { if (!covered && points[index]!.terms.length) uncovered.push(`${item.id}: ${points[index]!.point}`) })
      }
    }
    expect(uncovered).toEqual([])
  })
})
