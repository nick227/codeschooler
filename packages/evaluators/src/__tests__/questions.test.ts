import { describe, expect, it } from 'vitest'
import { correctAnswerLabels, keyPointCoverage, matchQuestionAnswer } from '../questions'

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
  it('labels the correct answer', () => {
    expect(correctAnswerLabels(choice)).toEqual(['A', 'C'])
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
