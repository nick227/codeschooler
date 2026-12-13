import { DEFAULT_FACTUAL_MATCH, FACTUAL_NUMBER, normalizeFactual, type FactualAnswer, type FactualMatch } from '@code-trainer/content-schema'

export { normalizeFactual }

// Shared Judgment for short factual answers (docs/27 §3.2).
//
// Conservative by design: only the steps below, each authored or safe. No
// fuzzy matching, edit distance or natural-language parsing. Programming
// punctuation (===, ?., [], =>) is never stripped or folded.

export type FactualOutcome = 'correct' | 'incorrect' | 'unrecognized'

export interface FactualJudgment {
  outcome: FactualOutcome
  /** The authored value that matched, if any. */
  matched?: string
  /** Authored feedback for a known wrong answer. */
  feedback?: string
}

function same(a: string, b: string, numeric: boolean): boolean {
  if (a === b) return true
  return numeric && FACTUAL_NUMBER.test(a) && FACTUAL_NUMBER.test(b) && Number(a) === Number(b)
}

export function matchFactualAnswer(text: string, answer: Pick<FactualAnswer, 'accepted' | 'incorrect'> & { match?: Partial<FactualMatch> }): FactualJudgment {
  const match = { ...DEFAULT_FACTUAL_MATCH, ...answer.match }
  const given = normalizeFactual(text, match)
  if (!given) return { outcome: 'unrecognized' }
  const accepted = answer.accepted.find((value) => same(given, normalizeFactual(value, match), match.numeric))
  if (accepted !== undefined) return { outcome: 'correct', matched: accepted }
  const wrong = answer.incorrect.find((entry) => same(given, normalizeFactual(entry.value, match), match.numeric))
  if (wrong) return { outcome: 'incorrect', matched: wrong.value, ...(wrong.feedback ? { feedback: wrong.feedback } : {}) }
  return { outcome: 'unrecognized' }
}
