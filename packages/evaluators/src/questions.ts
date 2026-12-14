import type { Question, InterviewQuestion } from '@code-trainer/content-schema'

type AnyQuestion = Pick<Question, 'answer'> | Pick<InterviewQuestion, 'answer'>

/**
 * Shared Judgment for selection questions (Knowledge and Interview).
 * `selected` holds option ids; 'true'/'false' for true-false; item ids in
 * order for ordering; 'leftId:rightId' pairs for matching.
 */
export function matchQuestionAnswer(question: AnyQuestion, selected: readonly string[]): boolean {
  const answer = question.answer as Question['answer']
  let expected: string[]
  let orderMatters = false
  if ('correctOptionIds' in answer) expected = [...answer.correctOptionIds].sort()
  else if ('value' in answer) expected = [String(answer.value)]
  else if ('orderedItemIds' in answer) { expected = answer.orderedItemIds; orderMatters = true }
  else expected = answer.pairs.map((pair) => `${pair.leftId}:${pair.rightId}`).sort()
  const actual = orderMatters ? [...selected] : [...selected].sort()
  return expected.length === actual.length && expected.every((value, index) => value === actual[index])
}

/**
 * The correct answer in the same shape `matchQuestionAnswer` accepts, so a
 * review screen can mark the right options after the learner has answered.
 */
export function expectedSelection(question: AnyQuestion): string[] {
  const answer = question.answer as Question['answer']
  if ('correctOptionIds' in answer) return [...answer.correctOptionIds]
  if ('value' in answer) return [String(answer.value)]
  if ('orderedItemIds' in answer) return [...answer.orderedItemIds]
  return answer.pairs.map((pair) => `${pair.leftId}:${pair.rightId}`)
}

/**
 * The authored notes a learner should read after answering: one for each
 * choice they picked and each correct choice (so a wrong answer also explains
 * the right one), or every row of a matching question. Empty when the
 * question has no answer-specific feedback.
 */
export function answerFeedback(question: AnyQuestion, selected: readonly string[]): Record<string, string> {
  const answer = question.answer as Question['answer'] & { feedback?: Record<string, string> }
  const notes = answer.feedback ?? {}
  const keys = 'pairs' in answer
    ? answer.pairs.map((pair) => pair.leftId)
    : 'orderedItemIds' in answer ? [] : [...new Set([...selected, ...expectedSelection(question)])]
  return Object.fromEntries(keys.flatMap((key) => notes[key] ? [[key, notes[key]!] as const] : []))
}

/** Labels of the correct answer, for review and coaching. */
export function correctAnswerLabels(question: InterviewQuestion | Question): string[] {
  const answer = question.answer as Question['answer']
  if ('value' in answer) return [answer.value ? 'True' : 'False']
  if ('correctOptionIds' in answer && 'options' in question) {
    return answer.correctOptionIds.map((id) => question.options.find((option) => option.id === id)?.label ?? id)
  }
  if ('orderedItemIds' in answer && 'items' in question) {
    return answer.orderedItemIds.map((id) => question.items.find((item) => item.id === id)?.label ?? id)
  }
  if ('pairs' in answer && 'left' in question) {
    return answer.pairs.map((pair) => `${question.left.find((l) => l.id === pair.leftId)?.label ?? pair.leftId} → ${question.right.find((r) => r.id === pair.rightId)?.label ?? pair.rightId}`)
  }
  return []
}

export interface KeyPointLike { point: string; terms: readonly string[] }

function normalise(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9+#.=']+/g, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * Deterministic key-point coverage for short written or spoken answers.
 * A point counts as mentioned when any of its terms appears at the start of a
 * word, so stems such as `bubbl` match 'bubbles' and 'bubbling'.
 * This is an educational signal, not a grade.
 */
export function keyPointCoverage(text: string, keyPoints: readonly KeyPointLike[]): boolean[] {
  const haystack = ` ${normalise(text)}`
  return keyPoints.map((keyPoint) => keyPoint.terms.some((term) => haystack.includes(` ${normalise(term)}`)))
}
