const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

export interface CheckedAnswer {
  questionId: string
  correct: boolean
  explanation: string
  /** The correct selection; if a server omits it, the review only marks right or wrong. */
  expected?: string[]
  /** Answer-specific notes for the learner's choices and the correct ones. */
  feedback?: Record<string, string>
}

/** Why an answer could not be graded: the server failed, or it could not be reached. */
export class AnswerCheckError extends Error {
  constructor(readonly reason: 'server' | 'offline') {
    super(reason === 'server' ? 'answer check failed on the server' : 'answer check could not reach the server')
  }
}

/**
 * Grades one Knowledge answer. Signed-in answers are recorded as evidence by
 * the server; anonymous answers are graded without being stored.
 */
export async function checkKnowledgeAnswer(input: {
  questionId: string
  selected: string[]
  attemptId: string
  durationMs: number
}): Promise<CheckedAnswer> {
  let response: Response
  try {
    response = await fetch(`${API_URL}/knowledge/answers`, {
      method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ questionId: input.questionId, selectedOptionIds: input.selected, attemptId: input.attemptId, durationMs: input.durationMs, hintsUsed: 0 }),
    })
  } catch {
    throw new AnswerCheckError('offline')
  }
  if (!response.ok) throw new AnswerCheckError('server')
  const body = await response.json() as { data: { correct: boolean; explanation: string; expected?: string[]; feedback?: Record<string, string> } }
  return { questionId: input.questionId, correct: body.data.correct, explanation: body.data.explanation, expected: body.data.expected, feedback: body.data.feedback }
}

export function answerCheckMessage(error: unknown) {
  return error instanceof AnswerCheckError && error.reason === 'server'
    ? 'Something went wrong on our side while checking this answer. Choose it again to retry.'
    : 'We couldn’t reach the server to check this answer. Check your connection, then choose it again.'
}

/** A correct answer to show again when the learner comes back: their selection and its explanation. */
export interface RestoredAnswer { selected: string[]; result: CheckedAnswer }

const CORRECT_KEY = 'code-trainer:knowledge-correct:v1'

function correctAnswers(): Record<string, RestoredAnswer> {
  try { return JSON.parse(localStorage.getItem(CORRECT_KEY) ?? '{}') as Record<string, RestoredAnswer> } catch { return {} }
}

/** The last correct answer given on this device, at this revision of the question. */
export function readCorrectAnswer(questionId: string, revision: number): RestoredAnswer | undefined {
  return correctAnswers()[`${questionId}@${revision}`]
}

export function rememberCorrectAnswer(questionId: string, revision: number, answer: RestoredAnswer) {
  try {
    localStorage.setItem(CORRECT_KEY, JSON.stringify({ ...correctAnswers(), [`${questionId}@${revision}`]: answer }))
  } catch { /* storage full or blocked: the answer simply isn't restored next time */ }
}
