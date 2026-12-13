import { describe, expect, it } from 'vitest'
import {
  allChecksPassed,
  isFreshRun,
  localRewardDecision,
  resolveSubmissionOutcome,
  submitEligible,
  teachingForIncompleteCheck,
  transferSuccessEvidence,
} from './attemptLifecycle'
import type { PublicChallenge } from './workspace.types'

const challenge: PublicChallenge = {
  id: 'variables',
  revision: 1,
  language: 'javascript',
  title: 'Create a Score',
  instruction: 'Create score = 10.',
  starterCode: '',
  skills: ['javascript.variables'],
  guidance: 'guided',
  checks: [{ type: 'variableExists' as const, name: 'score' }],
  reward: { xp: 20 },
  requiresRun: true,
  runtime: {
    environment: 'worker',
    timeoutMs: 2000,
    maxOutputBytes: 16384,
    capabilities: { network: false, storage: false, timers: false, dom: false },
  },
}

const scoreCheck = { type: 'variableExists' as const, name: 'score' }

describe('attempt lifecycle', () => {
  it('treats success runtime matching sourceVersion as a fresh run', () => {
    expect(isFreshRun({ visible: true, status: 'success', sourceVersion: 3 }, 3)).toBe(true)
    expect(isFreshRun({ visible: true, status: 'success', sourceVersion: 2 }, 3)).toBe(false)
    expect(isFreshRun({ visible: true, status: 'error' }, 3)).toBe(false)
  })

  it('gates Submit on passed checks and fresh run when required', () => {
    expect(submitEligible({ allPassed: true, freshRun: true, runRequired: true })).toBe(true)
    expect(submitEligible({ allPassed: true, freshRun: false, runRequired: true })).toBe(false)
    expect(submitEligible({ allPassed: true, freshRun: false, runRequired: false })).toBe(true)
    expect(submitEligible({ allPassed: false, freshRun: true, runRequired: false })).toBe(false)
  })

  it('requires a non-empty all-passed outcome list', () => {
    expect(allChecksPassed([])).toBe(false)
    expect(allChecksPassed([{ check: scoreCheck, status: 'passed', passed: true, label: 'Declare variable score', operation: 'score' }])).toBe(true)
    expect(allChecksPassed([{ check: scoreCheck, status: 'failed', passed: false, label: 'Declare variable score', operation: 'score' }])).toBe(false)
  })

  it('asks for Run before Check when the incomplete path still needs a run', () => {
    const teaching = teachingForIncompleteCheck({
      challenge,
      source: 'const score = 10',
      outcomes: [],
      freshRun: false,
      runRequired: true,
      executionSuccess: true,
    })
    expect(teaching.key).toBe('check.needs-run')
  })

  it('never writes provisional local rewards for authenticated learners', () => {
    expect(localRewardDecision({ authenticated: true, isTransfer: true })).toEqual({
      writeLocalReward: false,
      writeAnonymousTransferEvidence: false,
    })
    expect(localRewardDecision({ authenticated: false, isTransfer: true })).toEqual({
      writeLocalReward: true,
      writeAnonymousTransferEvidence: true,
    })
  })

  it('surfaces server rejection and offline verification without inventing XP', () => {
    expect(
      resolveSubmissionOutcome({
        authenticated: true,
        isTransfer: false,
        locallyNew: false,
        challengeXp: 20,
        submitResult: { authoritative: { complete: false }, newlyCompleted: false, xpJustAwarded: 0 },
        submitFailed: false,
      }).status,
    ).toBe('server-rejected')

    expect(
      resolveSubmissionOutcome({
        authenticated: true,
        isTransfer: false,
        locallyNew: false,
        challengeXp: 20,
        submitFailed: true,
      }).status,
    ).toBe('verification-offline')
  })

  it('keeps anonymous local completion and reports persistence accurately', () => {
    const outcome = resolveSubmissionOutcome({
      authenticated: false,
      isTransfer: true,
      locallyNew: true,
      challengeXp: 20,
      submitFailed: true,
    })
    expect(outcome).toEqual({
      status: 'complete',
      persistence: 'local',
      completion: { newlyCompleted: true, xpAwarded: 20 },
      recordTransferTelemetry: true,
    })

    const failedSave = resolveSubmissionOutcome({
      authenticated: false,
      isTransfer: false,
      locallyNew: false,
      localSaveFailed: true,
      challengeXp: 20,
      submitFailed: false,
    })
    expect(failedSave).toEqual({
      status: 'complete',
      persistence: 'local-failed',
      completion: { newlyCompleted: false, xpAwarded: 0 },
      recordTransferTelemetry: false,
    })
  })

  it('records hinted vs independent transfer success from hintsUsed', () => {
    expect(transferSuccessEvidence({ challengeId: 't', contentRevision: 1, hintsUsed: 0, attempts: 2 }).result).toBe(
      'INDEPENDENT_SUCCESS',
    )
    expect(transferSuccessEvidence({ challengeId: 't', contentRevision: 1, hintsUsed: 1, attempts: 2 }).result).toBe(
      'HINTED_SUCCESS',
    )
  })
})
