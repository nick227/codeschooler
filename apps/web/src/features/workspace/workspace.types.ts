import type { Diagnostic, ExecutionResult, ParseResult, SourceObservation } from '@code-trainer/language-javascript'
import type { CheckOutcome } from '@code-trainer/evaluators'
import type { components } from '@code-trainer/sdk'

/** Wire Challenge shape from OpenAPI — keep in sync via sdk:generate. */
export type PublicChallenge = components['schemas']['Challenge']
export type PublicCheck = components['schemas']['ChallengeCheck']

export type WorkspacePhase = 'editing' | 'observing' | 'running' | 'checking' | 'feedback' | 'complete'

export interface TeachingResponse {
  key: string
  kind: 'acknowledgement' | 'diagnostic' | 'hint' | 'ready' | 'complete'
  message: string
}

export interface WorkspaceViewState {
  phase: WorkspacePhase
  source: string
  sourceVersion: number
  parseResult: ParseResult
  observation: SourceObservation
  outcomes: CheckOutcome[]
  runtime: {
    visible: boolean
    status: 'idle' | 'running' | 'success' | 'error'
    result?: ExecutionResult
    logs?: string[]
    sourceVersion?: number
  }
  teaching?: TeachingResponse
  hintLevel: number
  hintsUsed: number
  saveStatus: 'idle' | 'saved' | 'error'
  completion?: { newlyCompleted: boolean; xpAwarded: number }
}

export function diagnosticKey(diagnostic?: Diagnostic): string {
  if (!diagnostic) return ''
  return `${diagnostic.line}:${diagnostic.column}:${diagnostic.raw}`
}
