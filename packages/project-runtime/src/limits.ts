/** Hard caps for Projects V2 pilot snapshots and evaluation payloads. */
export const PROJECT_LIMITS = {
  maxFiles: 32,
  maxBytesPerFile: 32_768,
  maxTotalBytes: 200_000,
  maxPathLength: 180,
  schemaVersion: 1 as const,
} as const

export type ProjectLimits = typeof PROJECT_LIMITS
