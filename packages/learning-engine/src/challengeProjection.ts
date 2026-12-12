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
  'starterCode',
  'skills',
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

/** Public Challenge projection — never includes hints or authoring fixtures. */
export type LearnerSafeChallenge = Omit<Challenge, 'hints' | 'authoring'>

/** Strip answer-ladder and authoring fixtures; keep only allowlisted fields. */
export function toLearnerSafeChallenge(challenge: Challenge): LearnerSafeChallenge {
  const projected: Record<string, unknown> = {}
  for (const field of LEARNER_SAFE_CHALLENGE_ALLOWLIST) {
    const value = challenge[field]
    if (value !== undefined) projected[field] = value
  }
  return projected as LearnerSafeChallenge
}

export function getChallengePublic(id: string): LearnerSafeChallenge | undefined {
  const challenge = getChallenge(id)
  if (!challenge) return undefined
  return toLearnerSafeChallenge(challenge)
}
