import type { Diagnostic, ExecutionResult, ParseResult, SourceObservation } from '@code-trainer/language-javascript'
import type { TypeDiagnostic } from '@code-trainer/language-typescript'
import type { CheckOutcome } from '@code-trainer/evaluators'
import type { components } from '@code-trainer/sdk'

/** Wire Challenge shape from OpenAPI — keep in sync via sdk:generate. */
export type PublicChallenge = components['schemas']['Challenge']
export type PublicCheck = components['schemas']['ChallengeCheck']

export type WorkspacePhase = 'editing' | 'running' | 'checking' | 'feedback' | 'complete'

export interface TeachingResponse {
  key: string
  kind: 'acknowledgement' | 'diagnostic' | 'hint' | 'ready' | 'complete'
  message: string
}

export interface RevealedHint {
  level: number
  message: string
}

export type EvaluationState =
  | { status: 'idle'; seq: number }
  | { status: 'running'; action: 'run' | 'submit'; seq: number }
  | { status: 'blocked-syntax'; action: 'run' | 'submit'; sourceVersion: number; diagnostic: Diagnostic; seq: number }
  | {
      status: 'blocked-runtime'
      action: 'run' | 'submit'
      sourceVersion: number
      error: { message: string; raw: string; timedOut?: boolean }
      logs: string[]
      outputTruncated?: boolean
      seq: number
    }
  | { status: 'evaluated'; action: 'run' | 'submit'; sourceVersion: number; durationMs: number; seq: number }

export interface SubmissionBannerState {
  kind:
    | 'run-passed'
    | 'run-failed'
    | 'submit-failed'
    | 'submit-needs-run'
    | 'submit-saved-account'
    | 'submit-saved-local'
    | 'submit-save-failed'
    | 'submit-server-rejected'
    | 'submit-offline'
    | 'blocked'
  title: string
  detail?: string
  seq: number
}

export interface WorkspaceViewState {
  phase: WorkspacePhase
  source: string
  sourceVersion: number
  parseResult: ParseResult
  observation: SourceObservation
  /** TypeScript only: compiler errors for the current source, shown in the editor. */
  typeDiagnostics?: TypeDiagnostic[]
  outcomes: CheckOutcome[]
  evaluation: EvaluationState
  submission?: SubmissionBannerState
  runtime: {
    visible: boolean
    status: 'idle' | 'running' | 'success' | 'error' | 'syntax-error'
    result?: ExecutionResult
    diagnostic?: Diagnostic
    logs?: string[]
    sourceVersion?: number
  }
  teaching?: TeachingResponse
  hintLevel: number
  hintsUsed: number
  hints: RevealedHint[]
  hintPending: boolean
  hintError?: string
  saveStatus: 'idle' | 'saved' | 'error'
  completion?: { newlyCompleted: boolean; xpAwarded: number }
}

export function diagnosticKey(diagnostic?: Diagnostic): string {
  if (!diagnostic) return ''
  return `${diagnostic.line}:${diagnostic.column}:${diagnostic.raw}`
}
