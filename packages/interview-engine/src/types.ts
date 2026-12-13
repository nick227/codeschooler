// Minimal structural types the orchestrator needs. The SDK's generated
// InterviewScript satisfies them, so this package has no dependencies.

export type InterviewFormat = 'choice' | 'factual' | 'coding' | 'short-response' | 'design'
/** `answered`: an ungraded discussion answer. `unrecognized`: a factual answer we couldn't match (never marked wrong). */
export type InterviewResult = 'correct' | 'partial' | 'incorrect' | 'skipped' | 'answered' | 'unrecognized'
export type Speaker = 'interviewer' | 'coach' | 'candidate' | 'event'

export interface ConversationEntry {
  speaker: Speaker
  kind: string
  text: string
  itemId?: string
  at: string
}

export interface ScriptOption { id: string; label: string }
export interface ScriptQuestion {
  prompt: string
  type: string
  options?: ScriptOption[]
  items?: ScriptOption[]
  left?: ScriptOption[]
  right?: ScriptOption[]
}
export interface ScriptItem {
  id: string
  format: InterviewFormat
  interviewer: string
  question?: ScriptQuestion
  stages?: Array<{ interviewer: string; question: ScriptQuestion }>
  wrapUp?: { interviewer: string }
  challenge?: { title: string; instruction: string }
  clarifications: { clarify: string; example: string; constraints: string }
  hintCount: number
}
export interface ScriptStep {
  index: number
  sectionId: string
  item: ScriptItem
  followUps: Array<{ when: string; line: string; item: ScriptItem }>
}
export interface InterviewScriptLike {
  plan: { seed: string; options: { mode: 'guided' | 'mock'; hints: boolean } }
  blueprint: { title: string; interviewer: { name: string; title: string }; intro: string[]; outro: string[] }
  sections: Array<{ id: string; title: string; intro?: string }>
  conversation: {
    acknowledgements: Record<'mock' | 'correct' | 'partial' | 'incorrect' | 'skipped', string[]> & { answered?: string[]; unrecognized?: string[] }
    repeatPrefix: string
    noMoreHints: string
    hintsOff: string
  }
  steps: ScriptStep[]
}

export interface AnswerLike {
  selected?: string[]
  source?: string
  text?: string
  inputMode?: 'text' | 'voice'
  stageSelections?: string[][]
  /** Browser check results, sent only for anonymous coding answers. */
  checks?: boolean[]
}

export interface CoachingLike {
  explanation?: string
  correctAnswer?: string[]
  /** `covered` is present only on older, keyword-scored answers. */
  keyPoints?: Array<{ point: string; covered?: boolean }>
  misconceptions?: Array<{ statement: string; correction: string }>
  modelAnswer?: string
  stages?: Array<{ correct: boolean; correctAnswer: string[]; explanation: string }>
  checks?: Array<{ label: string; passed: boolean }>
}

export interface EvaluationLike {
  itemId: string
  result: InterviewResult
  score: number
  detail?: { checksPassed?: number; checksTotal?: number; keyPointsCovered?: number; keyPointsTotal?: number; error?: string }
  coach?: CoachingLike
}

export type CandidateRequest = 'repeat' | 'clarify' | 'example' | 'constraints'
