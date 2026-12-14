import { authoredCoach, type CoachProvider } from './coach'
import { authoredInterviewer, CANDIDATE_REQUEST_TEXT, describeAnswer, type InterviewerDialogue } from './interviewer'
import type { AnswerLike, CandidateRequest, ConversationEntry, EvaluationLike, InterviewScriptLike, ScriptItem, Speaker } from './types'

/**
 * Pure interview orchestrator (docs/25 §0). (state, event) → state, appending
 * to the chronological conversation record. Evaluation, hints, speech and AI
 * are effects performed by the caller; their results come back as events.
 */
export type InterviewPhase = 'not-started' | 'asking' | 'evaluating' | 'answered' | 'complete'

export interface CurrentItem { itemId: string; stepIndex: number; followUp: boolean }

export interface InterviewState {
  phase: InterviewPhase
  current?: CurrentItem
  transcript: ConversationEntry[]
  evaluations: Record<string, EvaluationLike>
  answers: Record<string, AnswerLike>
  hintsUsed: Record<string, number>
  askedAt: Record<string, string>
}

export type InterviewEvent =
  | { type: 'start'; at: string }
  | { type: 'request'; request: CandidateRequest; at: string }
  | { type: 'hint'; hint: { text: string; remaining: number } | 'none' | 'off'; at: string }
  | { type: 'activity'; text: string; at: string }
  /** An authored interviewer line from the activity itself (design stages, wrap-up). */
  | { type: 'interviewer-line'; text: string; at: string }
  | { type: 'submit'; answer: AnswerLike; at: string }
  | { type: 'skip'; at: string }
  | { type: 'evaluated'; evaluation: EvaluationLike; at: string }
  | { type: 'evaluation-failed'; message: string; at: string }
  | { type: 'next'; at: string }
  /** The candidate ends the interview early; unanswered items stay unanswered. */
  | { type: 'end'; at: string }

export interface Dialogue { interviewer: InterviewerDialogue; coach: CoachProvider }
export const authoredDialogue: Dialogue = { interviewer: authoredInterviewer, coach: authoredCoach }

export function initialInterviewState(): InterviewState {
  return { phase: 'not-started', transcript: [], evaluations: {}, answers: {}, hintsUsed: {}, askedAt: {} }
}

export function itemFor(script: InterviewScriptLike, current: CurrentItem | undefined): ScriptItem | undefined {
  if (!current) return undefined
  const step = script.steps[current.stepIndex]
  if (!step) return undefined
  if (!current.followUp) return step.item
  return step.followUps.find((followUp) => followUp.item.id === current.itemId)?.item
}

/** Does a follow-up condition hold for this evaluation and answer? */
export function conditionHolds(when: string, evaluation: EvaluationLike, answer: AnswerLike | undefined): boolean {
  if (when.startsWith('selected:')) return (answer?.selected ?? []).includes(when.slice('selected:'.length))
  switch (when) {
    case 'answered': return evaluation.result !== 'skipped'
    case 'passed': return evaluation.result === 'correct'
    case 'failed': return evaluation.result === 'incorrect' || evaluation.result === 'partial'
    default: return evaluation.result === when
  }
}

export function progressOf(script: InterviewScriptLike, state: InterviewState) {
  const total = script.steps.length
  if (state.phase === 'complete') return { number: total, total, followUp: false }
  return { number: Math.min(total, (state.current?.stepIndex ?? 0) + 1), total, followUp: Boolean(state.current?.followUp) }
}

function entry(speaker: Speaker, kind: string, text: string, at: string, itemId?: string): ConversationEntry {
  return { speaker, kind, text, at, ...(itemId ? { itemId } : {}) }
}

function askStep(script: InterviewScriptLike, state: InterviewState, stepIndex: number, at: string, dialogue: Dialogue): InterviewState {
  const step = script.steps[stepIndex]
  if (!step) {
    return {
      ...state,
      phase: 'complete',
      current: undefined,
      transcript: [...state.transcript, ...dialogue.interviewer.outro(script).map((line) => entry('interviewer', 'outro', line, at))],
    }
  }
  const previous = state.current ? script.steps[state.current.stepIndex] : undefined
  const transcript = [...state.transcript]
  if (!previous || previous.sectionId !== step.sectionId) {
    const intro = dialogue.interviewer.sectionIntro(script, step.sectionId)
    if (intro) transcript.push(entry('interviewer', 'transition', intro, at))
  }
  transcript.push(entry('interviewer', 'question', dialogue.interviewer.ask(step.item), at, step.item.id))
  return {
    ...state,
    phase: 'asking',
    current: { itemId: step.item.id, stepIndex, followUp: false },
    transcript,
    askedAt: { ...state.askedAt, [step.item.id]: at },
  }
}

export function reduceInterview(script: InterviewScriptLike, state: InterviewState, event: InterviewEvent, dialogue: Dialogue = authoredDialogue): InterviewState {
  const guided = script.plan.options.mode === 'guided'
  const item = itemFor(script, state.current)
  switch (event.type) {
    case 'start': {
      if (state.phase !== 'not-started') return state
      const intro = dialogue.interviewer.intro(script).map((line) => entry('interviewer', 'intro', line, event.at))
      return askStep(script, { ...state, transcript: [...state.transcript, ...intro] }, 0, event.at, dialogue)
    }
    case 'request': {
      if (!item || (state.phase !== 'asking' && state.phase !== 'answered')) return state
      return {
        ...state,
        transcript: [
          ...state.transcript,
          entry('candidate', `request-${event.request}`, CANDIDATE_REQUEST_TEXT[event.request], event.at, item.id),
          entry('interviewer', event.request === 'repeat' ? 'question' : 'clarification', dialogue.interviewer.respond(item, event.request, script), event.at, item.id),
        ],
      }
    }
    case 'hint': {
      if (!item || state.phase !== 'asking') return state
      const used = typeof event.hint === 'object' ? (state.hintsUsed[item.id] ?? 0) + 1 : state.hintsUsed[item.id] ?? 0
      return {
        ...state,
        hintsUsed: { ...state.hintsUsed, [item.id]: used },
        transcript: [
          ...state.transcript,
          entry('candidate', 'request-hint', CANDIDATE_REQUEST_TEXT.hint, event.at, item.id),
          entry('interviewer', 'hint', dialogue.interviewer.hint(script, event.hint), event.at, item.id),
        ],
      }
    }
    case 'activity': {
      if (!item || state.phase === 'complete' || state.phase === 'not-started') return state
      return { ...state, transcript: [...state.transcript, entry('event', 'activity', event.text, event.at, item.id)] }
    }
    case 'interviewer-line': {
      if (!item || state.phase !== 'asking') return state
      return { ...state, transcript: [...state.transcript, entry('interviewer', 'question', event.text, event.at, item.id)] }
    }
    case 'submit': {
      if (!item || state.phase !== 'asking') return state
      const transcript = item.format === 'coding'
        ? state.transcript
        : [...state.transcript, entry('candidate', 'answer', describeAnswer(item, event.answer), event.at, item.id)]
      return {
        ...state,
        phase: 'evaluating',
        answers: { ...state.answers, [item.id]: event.answer },
        transcript,
      }
    }
    case 'skip': {
      if (!item || state.phase !== 'asking') return state
      return {
        ...state,
        phase: 'evaluating',
        answers: { ...state.answers, [item.id]: {} },
        transcript: [...state.transcript, entry('candidate', 'skip', CANDIDATE_REQUEST_TEXT.skip, event.at, item.id)],
      }
    }
    case 'evaluation-failed': {
      if (!item || state.phase !== 'evaluating') return state
      const last = state.transcript.at(-1)
      const transcript = last && last.speaker === 'candidate' && last.itemId === item.id && (last.kind === 'answer' || last.kind === 'skip')
        ? state.transcript.slice(0, -1)
        : state.transcript
      return { ...state, phase: 'asking', transcript }
    }
    case 'evaluated': {
      if (!item || state.phase !== 'evaluating' || event.evaluation.itemId !== item.id) return state
      const transcript = [...state.transcript, entry('interviewer', 'acknowledgement', dialogue.interviewer.acknowledge(script, event.evaluation, guided), event.at, item.id)]
      if (guided) {
        const coaching = dialogue.coach.afterAnswer(item, event.evaluation)
        if (coaching) transcript.push(entry('coach', 'coaching', coaching, event.at, item.id))
      }
      return { ...state, phase: 'answered', evaluations: { ...state.evaluations, [item.id]: event.evaluation }, transcript }
    }
    case 'end': {
      if (state.phase === 'complete' || state.phase === 'not-started' || state.phase === 'evaluating') return state
      return {
        ...state,
        phase: 'complete',
        current: undefined,
        transcript: [...state.transcript, entry('event', 'ended', 'The candidate ended the interview early.', event.at), ...dialogue.interviewer.outro(script).map((line) => entry('interviewer', 'outro', line, event.at))],
      }
    }
    case 'next': {
      if (state.phase !== 'answered' || !state.current) return state
      const step = script.steps[state.current.stepIndex]!
      if (!state.current.followUp) {
        const evaluation = state.evaluations[state.current.itemId]
        const followUp = evaluation && step.followUps.find((candidate) => conditionHolds(candidate.when, evaluation, state.answers[state.current!.itemId]))
        if (followUp) {
          return {
            ...state,
            phase: 'asking',
            current: { itemId: followUp.item.id, stepIndex: state.current.stepIndex, followUp: true },
            askedAt: { ...state.askedAt, [followUp.item.id]: event.at },
            transcript: [...state.transcript, entry('interviewer', 'follow-up', dialogue.interviewer.followUp(followUp.line, followUp.item), event.at, followUp.item.id)],
          }
        }
      }
      return askStep(script, state, state.current.stepIndex + 1, event.at, dialogue)
    }
  }
}

/** Rebuild state from a saved session (another device, or after reload without local state). */
export function resumeInterviewState(
  script: InterviewScriptLike,
  saved: { transcript: ConversationEntry[]; responses: Array<{ itemId: string; answer: AnswerLike; hintsUsed: number; evaluation: EvaluationLike }>; currentIndex: number; completed: boolean },
): InterviewState {
  const state = initialInterviewState()
  state.transcript = [...saved.transcript]
  for (const response of saved.responses) {
    state.evaluations[response.itemId] = response.evaluation
    state.answers[response.itemId] = response.answer
    state.hintsUsed[response.itemId] = response.hintsUsed
  }
  if (saved.completed) return { ...state, phase: 'complete' }
  if (saved.transcript.length === 0 && saved.responses.length === 0) return state
  const stepIndex = Math.min(saved.currentIndex, script.steps.length - 1)
  const step = script.steps[stepIndex]
  if (!step) return { ...state, phase: 'complete' }
  // Resume on the latest unanswered item of the current step: the main item, or its asked follow-up.
  const askedFollowUp = step.followUps.find((followUp) => saved.transcript.some((line) => line.itemId === followUp.item.id))
  const itemId = askedFollowUp ? askedFollowUp.item.id : step.item.id
  const current = { itemId, stepIndex, followUp: Boolean(askedFollowUp) }
  const answered = Boolean(state.evaluations[itemId])
  const transcript = saved.transcript.some((line) => line.itemId === itemId && line.kind !== 'answer')
    ? state.transcript
    : [...state.transcript, entry('interviewer', 'question', authoredInterviewer.ask(askedFollowUp?.item ?? step.item), new Date().toISOString(), itemId)]
  return { ...state, transcript, current, phase: answered ? 'answered' : 'asking' }
}
