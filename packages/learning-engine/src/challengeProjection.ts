import type { Challenge } from '@code-trainer/content-schema'
import { getChallenge } from './queries'

/**
 * Frozen learner-safe Challenge allowlist (docs/adr/0002).
 * New public fields require explicit approval — do not widen silently.
 */
export const LEARNER_SAFE_CHALLENGE_ALLOWLIST = [
  'id',
  'revision',
  'language',
  'title',
  'instruction',
  'examples',
  'starterCode',
  'skills',
  'references',
  'level',
  'difficultyScore',
  'tags',
  'guidance',
  'checks',
  'reward',
  'requiresRun',
  'runtime',
  'evidence',
] as const

export type LearnerSafeChallengeField = (typeof LEARNER_SAFE_CHALLENGE_ALLOWLIST)[number]

/**
 * Interview-safe Challenge allowlist: omits Learn-mode `references` so interview
 * candidates solve problems without study lookup cards.
 */
export const INTERVIEW_SAFE_CHALLENGE_ALLOWLIST = LEARNER_SAFE_CHALLENGE_ALLOWLIST.filter(
  (field): field is Exclude<LearnerSafeChallengeField, 'references'> => field !== 'references',
)

/** Public Challenge projection — never includes hints or authoring fixtures. */
export type LearnerSafeChallenge = Omit<Challenge, 'hints' | 'authoring'>

/** Interview Challenge projection — never includes hints, authoring, or Learn references. */
export type InterviewSafeChallenge = Omit<LearnerSafeChallenge, 'references'>

function projectAllowlist(
  challenge: Challenge,
  allowlist: readonly LearnerSafeChallengeField[],
  omitReferences = false,
): Record<string, unknown> {
  const projected: Record<string, unknown> = {}
  for (const field of allowlist) {
    if (omitReferences && field === 'references') continue
    const value = challenge[field]
    if (value !== undefined) projected[field] = value
  }
  return projected
}

/** Strip answer-ladder and authoring fixtures; keep only allowlisted fields. */
export function toLearnerSafeChallenge(challenge: Challenge): LearnerSafeChallenge {
  const suppressReferences = challenge.evidence?.role === 'transfer'
  return projectAllowlist(challenge, LEARNER_SAFE_CHALLENGE_ALLOWLIST, suppressReferences) as LearnerSafeChallenge
}

/** Strip answer-ladder, authoring fixtures, and Learn references for interview sessions. */
export function toInterviewSafeChallenge(challenge: Challenge): InterviewSafeChallenge {
  return projectAllowlist(challenge, INTERVIEW_SAFE_CHALLENGE_ALLOWLIST, true) as InterviewSafeChallenge
}

export function getChallengePublic(id: string): LearnerSafeChallenge | undefined {
  const challenge = getChallenge(id)
  if (!challenge) return undefined
  return toLearnerSafeChallenge(challenge)
}
