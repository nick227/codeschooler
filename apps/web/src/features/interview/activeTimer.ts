import type { InterviewPhase } from '@code-trainer/interview-engine'

export const MAX_ACTIVE_TICK_GAP_MS = 5_000

export function isActiveInterviewPhase(phase: InterviewPhase): boolean {
  return phase === 'asking' || phase === 'evaluating' || phase === 'answered'
}

/**
 * Advance active interview time by `deltaMs` only when positive and within `maxGapMs`.
 * Gaps larger than `maxGapMs` (such as OS sleep or returning from a hidden tab) are excluded.
 */
export function advanceActiveDuration(currentMs: number, deltaMs: number, maxGapMs = MAX_ACTIVE_TICK_GAP_MS): number {
  const base = Number.isFinite(currentMs) ? Math.max(0, currentMs) : 0
  if (!Number.isFinite(deltaMs) || deltaMs <= 0 || deltaMs > maxGapMs) return base
  return base + deltaMs
}

export function formatActiveDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}
