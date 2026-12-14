import type { Challenge } from '@code-trainer/content-schema'

/** Project a Challenge into the config payload stored on ContentRevision rows. */
export function challengeToRevisionConfig(challenge: Challenge): Record<string, unknown> {
  return {
    checks: challenge.checks,
    hints: challenge.hints,
    guidance: challenge.guidance,
    reward: challenge.reward,
    ...(challenge.evidence ? { evidence: challenge.evidence } : {}),
    ...(challenge.references ? { references: challenge.references } : {}),
    ...(challenge.examples ? { examples: challenge.examples } : {}),
  }
}
