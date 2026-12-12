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

/** Submit eligibility — same rule the action dock uses for primary Submit. */
export function submitEligible(input: {
  allPassed: boolean
  freshRun: boolean
  runRequired: boolean
}): boolean {
  return input.allPassed && (!input.runRequired || input.freshRun)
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
    return { key: 'check.needs-run', kind: 'ready', message: 'Run this version first, then check your work.' }
  }
  if (input.executionSuccess) {
    return (
      responseForOutcomes(input.source, input.challenge, input.outcomes, input.freshRun) ?? {
        key: 'check.incomplete',
        kind: 'hint',
        message: 'Not there yet. Compare your code with each part of the goal.',
      }
    )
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
          'Your local checks passed, but server verification did not. Your draft is safe — try Submit again in a moment.',
      },
    }
  }
  if (input.submitFailed && input.authenticated) {
    return {
      status: 'verification-offline',
      teaching: {
        key: 'check.verification-offline',
        kind: 'ready',
        message:
          'Your code looks ready, but rewards need server verification. Check again when the connection returns.',
      },
    }
  }

  const completion = input.submitResult
    ? { newlyCompleted: input.submitResult.newlyCompleted, xpAwarded: input.submitResult.xpJustAwarded }
    : {
        newlyCompleted: input.locallyNew,
        xpAwarded: input.locallyNew ? input.challengeXp : 0,
      }

  return {
    status: 'complete',
    completion,
    recordTransferTelemetry: input.isTransfer,
  }
}

export function transferFailedEvidence(input: {
  challengeId: string
  contentRevision: number
  hintsUsed: number
  attempts: number
}) {
  return {
    challengeId: input.challengeId,
    contentRevision: input.contentRevision,
    kind: 'TRANSFER' as const,
    result: 'FAILED' as const,
    hintsUsed: input.hintsUsed,
    attempts: input.attempts,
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
