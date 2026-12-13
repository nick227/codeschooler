import type { AnswerLike, CandidateRequest, EvaluationLike, InterviewScriptLike, ScriptItem } from './types'

/**
 * The Interviewer conducts the interview: introductions, questions,
 * clarifications, hints, acknowledgements, transitions, follow-ups and the
 * conclusion. It never reveals answers or grades in a mock interview.
 *
 * `AuthoredInterviewer` speaks authored lines only. A future AI provider can
 * implement the same interface to rephrase lines or generate follow-ups
 * inside the orchestrator's turn boundary (docs/25 §0).
 */
export interface InterviewerDialogue {
  intro(script: InterviewScriptLike): string[]
  sectionIntro(script: InterviewScriptLike, sectionId: string): string | undefined
  ask(item: ScriptItem): string
  respond(item: ScriptItem, request: CandidateRequest, script: InterviewScriptLike): string
  hint(script: InterviewScriptLike, hint: { text: string; remaining: number } | 'none' | 'off'): string
  acknowledge(script: InterviewScriptLike, evaluation: EvaluationLike, guided: boolean): string
  followUp(line: string, item: ScriptItem): string
  outro(script: InterviewScriptLike): string[]
}

export const CANDIDATE_REQUEST_TEXT: Record<CandidateRequest | 'hint' | 'skip', string> = {
  repeat: 'Could you repeat the question?',
  clarify: 'Could you clarify what you are looking for?',
  example: 'Could you give me an example?',
  constraints: 'Are there any constraints I should know about?',
  hint: 'Could I have a hint?',
  skip: "I'd like to skip this one.",
}

/** Deterministic pick from a list, stable for a seed and key. */
export function pick(list: readonly string[], seed: string, key: string): string {
  let h = 2166136261
  const text = `${seed}:${key}`
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) }
  return list[(h >>> 0) % list.length] ?? ''
}

export function questionText(item: ScriptItem): string {
  if (item.format === 'design' && item.stages?.[0]) return `${item.interviewer} ${item.stages[0].interviewer}`
  return item.interviewer
}

export const authoredInterviewer: InterviewerDialogue = {
  intro: (script) => script.blueprint.intro,
  sectionIntro: (script, sectionId) => script.sections.find((section) => section.id === sectionId)?.intro,
  ask: (item) => questionText(item),
  respond: (item, request, script) => {
    if (request === 'repeat') return `${script.conversation.repeatPrefix} ${questionText(item)}`
    return item.clarifications[request === 'clarify' ? 'clarify' : request]
  },
  hint: (script, hint) => {
    if (hint === 'off') return script.conversation.hintsOff
    if (hint === 'none') return script.conversation.noMoreHints
    return hint.text
  },
  acknowledge: (script, evaluation, guided) => {
    const acks = script.conversation.acknowledgements
    if (evaluation.result === 'skipped') return pick(acks.skipped, script.plan.seed, evaluation.itemId)
    if (!guided) return pick(acks.mock, script.plan.seed, evaluation.itemId)
    return pick(acks[evaluation.result] ?? acks.mock, script.plan.seed, evaluation.itemId)
  },
  followUp: (line, item) => `${line} ${questionText(item)}`,
  outro: (script) => script.blueprint.outro,
}

/** How the candidate's answer reads in the conversation record. */
export function describeAnswer(item: ScriptItem, answer: AnswerLike): string {
  const label = (ids: readonly string[] | undefined, options: Array<{ id: string; label: string }> | undefined) =>
    (ids ?? []).map((id) => options?.find((option) => option.id === id)?.label ?? (id === 'true' ? 'True' : id === 'false' ? 'False' : id)).join('; ')
  if (item.format === 'choice' && item.question) {
    const question = item.question
    if (question.type === 'matching') return (answer.selected ?? []).map((pair) => {
      const [left, right] = pair.split(':')
      return `${question.left?.find((option) => option.id === left)?.label ?? left} → ${question.right?.find((option) => option.id === right)?.label ?? right}`
    }).join('; ')
    return label(answer.selected, question.options ?? question.items) || '(no answer)'
  }
  if (item.format === 'coding') {
    const lines = (answer.source ?? '').split('\n').filter((line) => line.trim()).length
    return `Submitted code (${lines} line${lines === 1 ? '' : 's'}).`
  }
  if (item.format === 'design') {
    const choices = (item.stages ?? []).map((stage, index) => label(answer.stageSelections?.[index], stage.question.options)).filter(Boolean)
    return [...choices, answer.text ?? ''].filter(Boolean).join(' · ')
  }
  return answer.text?.trim() || '(no answer)'
}
