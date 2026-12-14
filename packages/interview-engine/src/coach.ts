import type { EvaluationLike, ScriptItem } from './types'

/**
 * The Coach teaches from the candidate's performance: explanations, correct
 * answers, key points covered or missed, misconceptions, model answers and
 * check results. It never asks interview questions or changes the plan.
 *
 * `authoredCoach` turns authored material returned by the server into
 * messages. A future AI Coach implements the same interface (docs/25 §7).
 */
export interface CoachProvider {
  /** Short in-session coaching for Guided interviews. */
  afterAnswer(item: ScriptItem, evaluation: EvaluationLike): string | undefined
  /** Review-time discussion: answer a candidate's request about one question. */
  discuss(item: ScriptItem, evaluation: EvaluationLike, topic: CoachTopic): string
}

export type CoachTopic = 'why' | 'stronger' | 'study'

const sentence = (text: string) => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`)

export function coachSummary(evaluation: EvaluationLike): string {
  const coach = evaluation.coach
  if (!coach) return ''
  const parts: string[] = []
  if (evaluation.result === 'skipped') parts.push('You skipped this question. Coaching notes are in the activity panel.')
  else if (evaluation.result === 'answered') parts.push('Response recorded. Key discussion points are in the activity panel.')
  else if (evaluation.result === 'unrecognized') parts.push("Couldn't match this answer automatically. Review the coaching notes in the activity panel.")
  else if (evaluation.result === 'correct') parts.push('Solid answer. See the activity panel for coaching notes.')
  else if (evaluation.result === 'partial') parts.push('Partly right. Check the activity panel to see what was missed.')
  else parts.push('Not quite. Review the explanation in the activity panel.')
  if (coach.checks?.length) parts.push(`${coach.checks.filter((check) => check.passed).length} of ${coach.checks.length} checks passed.`)
  if (coach.keyPoints?.length && coach.keyPoints.some((point) => point.covered !== undefined)) {
    const covered = coach.keyPoints.filter((point) => point.covered).length
    parts.push(`Covered ${covered} of ${coach.keyPoints.length} key points.`)
  }
  return parts.join(' ')
}

export const authoredCoach: CoachProvider = {
  afterAnswer: (_item, evaluation) => (evaluation.coach ? coachSummary(evaluation) : undefined),
  discuss: (_item, evaluation, topic) => {
    const coach = evaluation.coach ?? {}
    if (topic === 'why') {
      if (coach.stages?.length) return coach.stages.map((stage, index) => `Step ${index + 1}: ${stage.correctAnswer.join('; ')}. ${sentence(stage.explanation)}`).join(' ')
      if (coach.explanation) return `${coach.correctAnswer?.length ? `The answer is ${coach.correctAnswer.join('; ')}. ` : ''}${sentence(coach.explanation)}`
      if (coach.keyPoints?.length) return `A strong answer covers: ${coach.keyPoints.map((point) => point.point).join('; ')}.`
      return 'There is no extra explanation for this one.'
    }
    if (topic === 'stronger') {
      if (coach.modelAnswer) return coach.modelAnswer
      if (coach.checks?.length) return `Work through the failing checks one at a time: ${coach.checks.filter((check) => !check.passed).map((check) => check.label).join('; ') || 'all checks passed'}. The Learn challenge has the full hint ladder.`
      return coach.explanation ? sentence(coach.explanation) : 'Your answer matched the expected one.'
    }
    const misconceptions = coach.misconceptions?.map((entry) => `${sentence(entry.statement)} ${sentence(entry.correction)}`) ?? []
    return misconceptions.length
      ? `Watch out for a common misconception: ${misconceptions.join(' ')}`
      : 'See the recommendations at the top of this review for where to practise this subject.'
  },
}
