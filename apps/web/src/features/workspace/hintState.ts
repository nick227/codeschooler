import type { RevealedHint } from './workspace.types'

/** Insert or update a revealed hint while keeping entries ordered by level. */
export function upsertRevealedHint(hints: RevealedHint[], next: RevealedHint): RevealedHint[] {
  const exists = hints.some((item) => item.level === next.level)
  if (exists) {
    return hints.map((item) => (item.level === next.level ? next : item))
  }
  return [...hints, next].sort((a, b) => a.level - b.level)
}

export function hintErrorMessage(reveal: boolean): string {
  return reveal
    ? 'Could not load the worked solution right now. Try again in a moment.'
    : 'Could not load the next hint right now. Try again in a moment.'
}
