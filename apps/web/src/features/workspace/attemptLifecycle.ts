import { formatSnapshot } from '@code-trainer/language-javascript'
import type { CheckOutcome } from '@code-trainer/evaluators'
import { responseForOutcomes } from './teachingPolicy'
import type { PublicChallenge, TeachingResponse, WorkspaceViewState } from './workspace.types'

export function isFreshRun(
  runtime: WorkspaceViewState['runtime'],
  sourceVersion: number,
): boolean {
  return runtime.status === 'success' && runtime.sourceVersion === sourceVersion
}

export function allChecksPassed(outcomes: CheckOutcome[]): boolean {
  return outcomes.length > 0 && outcomes.every((outcome) => outcome.passed)
}

/** Submit eligibility — same rule used to gate completion on Run-first challenges. */
export function submitEligible(input: {
  allPassed: boolean
  freshRun: boolean
  runRequired: boolean
}): boolean {
  return input.allPassed && (!input.runRequired || input.freshRun)
}

export function summarizeOutcomesCounts(outcomes: CheckOutcome[]): string {
  const passed = outcomes.filter((o) => o.status === 'passed').length
  const failed = outcomes.filter((o) => o.status === 'failed').length
  const errors = outcomes.filter((o) => o.status === 'error').length
  if (failed === 0 && errors === 0) {
    return `${passed} of ${outcomes.length} ${outcomes.length === 1 ? 'test' : 'tests'} passed`
  }
  const parts = [`${passed} passed`]
  if (failed > 0) parts.push(`${failed} failed`)
  if (errors > 0) parts.push(`${errors} ${errors === 1 ? 'error' : 'errors'}`)
  return parts.join(' · ')
}

export function summarizeFirstFailure(outcomes: CheckOutcome[]): string | undefined {
  const first = outcomes.find((o) => !o.passed)
  if (!first) return undefined
  if (first.status === 'error' && first.error) {
    return `${first.operation} threw ${first.error.message}`
  }
  if (first.detail) return first.detail
  if (first.expected && first.actual) {
    return `${first.operation}: expected ${formatSnapshot(first.expected, { compact: true, maxLength: 48 })}, received ${formatSnapshot(first.actual, { compact: true, maxLength: 48 })}.`
  }
  return `${first.label} failed.`
}

export function teachingForIncompleteCheck(input: {
  challenge: PublicChallenge
  source: string
  outcomes: CheckOutcome[]
  freshRun: boolean
  runRequired: boolean
  executionSuccess: boolean
  executionErrorMessage?: string
}): TeachingResponse {
  if (input.runRequired) {
    return { key: 'check.needs-run', kind: 'ready', message: 'Run this version first, then submit your work.' }
  }
  if (input.executionSuccess) {
    const specific = responseForOutcomes(input.source, input.challenge, input.outcomes, input.freshRun)
    if (specific) return specific
    const counts = summarizeOutcomesCounts(input.outcomes)
    const first = summarizeFirstFailure(input.outcomes)
    return {
      key: 'check.incomplete',
      kind: 'hint',
      message: first ? `${counts}. ${first}` : `${counts}. Review the failing test details below.`,
    }
  }
  return {
    key: 'check.runtime-error',
    kind: 'diagnostic',
    message: input.executionErrorMessage ?? 'This program could not be checked yet.',
  }
}

export type LocalRewardDecision = {
  /** Authenticated browsers never write provisional local XP. */
  writeLocalReward: boolean
  /** Anonymous transfer success evidence before/without server. */
  writeAnonymousTransferEvidence: boolean
}

export function localRewardDecision(input: {
  authenticated: boolean
  isTransfer: boolean
}): LocalRewardDecision {
  return {
    writeLocalReward: !input.authenticated,
    writeAnonymousTransferEvidence: input.isTransfer && !input.authenticated,
  }
}

export type SubmissionOutcome =
  | { status: 'server-rejected'; teaching: TeachingResponse }
  | { status: 'verification-offline'; teaching: TeachingResponse }
  | {
      status: 'complete'
      persistence: 'account' | 'local' | 'local-failed'
      completion: { newlyCompleted: boolean; xpAwarded: number }
      recordTransferTelemetry: boolean
    }

/**
 * Map local Judgment + Submission response into the next workspace outcome.
 * Accounting stays on the server; this only orchestrates client presentation.
 */
export function resolveSubmissionOutcome(input: {
  authenticated: boolean
  isTransfer: boolean
  locallyNew: boolean
  localSaveFailed?: boolean
  challengeXp: number
  submitResult?: {
    authoritative: { complete: boolean }
    newlyCompleted: boolean
    xpJustAwarded: number
  } | null
  submitFailed: boolean
}): SubmissionOutcome {
  if (input.submitResult && !input.submitResult.authoritative.complete) {
    return {
      status: 'server-rejected',
      teaching: {
        key: 'check.server-rejected',
        kind: 'diagnostic',
        message:
          'Your local checks passed, but server verification did not. Your draft is safe — review and submit again.',
      },
    }
  }
  if (input.authenticated && (input.submitFailed || !input.submitResult)) {
    return {
      status: 'verification-offline',
      teaching: {
        key: 'check.verification-offline',
        kind: 'ready',
        message:
          'Your tests pass, but progress could not be saved to your account right now. Submit again when connected.',
      },
    }
  }

  const completion = input.submitResult
    ? { newlyCompleted: input.submitResult.newlyCompleted, xpAwarded: input.submitResult.xpJustAwarded }
    : {
        newlyCompleted: input.locallyNew,
        xpAwarded: input.locallyNew ? input.challengeXp : 0,
      }

  const persistence: 'account' | 'local' | 'local-failed' = input.authenticated
    ? 'account'
    : input.localSaveFailed
      ? 'local-failed'
      : 'local'

  return {
    status: 'complete',
    persistence,
    completion,
    recordTransferTelemetry: input.isTransfer,
  }
}

export function transferSuccessEvidence(input: {
  challengeId: string
  contentRevision: number
  hintsUsed: number
  attempts: number
}) {
  return {
    challengeId: input.challengeId,
    contentRevision: input.contentRevision,
    kind: 'TRANSFER' as const,
    result: (input.hintsUsed === 0 ? 'INDEPENDENT_SUCCESS' : 'HINTED_SUCCESS') as
      | 'INDEPENDENT_SUCCESS'
      | 'HINTED_SUCCESS',
    hintsUsed: input.hintsUsed,
    attempts: input.attempts,
  }
}
