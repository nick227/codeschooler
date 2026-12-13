import { getChallengeContext, listTracks } from './queries'

/**
 * Legacy content that moved out of Projects (P16) or Interview (Learn
 * consolidation). Historical rows in the database keep their original ids;
 * this module answers "where does that id live now?".
 *
 * - Moved challenges keep their id and are found in Learn directly.
 * - Aliased challenges were near-copies of an existing Learn challenge; the
 *   copy was retired instead of duplicated, and the id points at the original.
 */

/** Retired legacy challenge id → the Learn challenge that teaches the same thing. */
export const LEGACY_CHALLENGE_ALIASES: Readonly<Record<string, string>> = {
  'js-project-test-assert-001': 'js-test-assert-080',
  'js-project-test-mock-002': 'js-test-mock-082',
  'js-project-cache-kv-001': 'js-data-kv-089',
  'js-project-cache-select-003': 'js-data-select-090',
  'js-project-cache-memo-002': 'js-perf-memo-094',
}

/** Retired thin projects → the Learn section that now holds their lessons. */
export const LEGACY_PROJECT_HOMES: Readonly<Record<string, string>> = {
  'js-project-status-panel': 'dom-and-browser',
  'js-project-data-cache': 'databases-and-data',
  'js-project-test-harness': 'testing-fundamentals',
}

export function resolveChallengeAlias(id: string): string {
  return LEGACY_CHALLENGE_ALIASES[id] ?? id
}

/** Legacy ids whose historical completion stands in for `targetId`. */
export function legacyAliasesFor(targetId: string): string[] {
  return Object.entries(LEGACY_CHALLENGE_ALIASES)
    .filter(([, target]) => target === targetId)
    .map(([legacy]) => legacy)
}

export interface LearnLocation {
  trackId: string
  sectionId: string
  challengeId?: string
}

function trackForSection(sectionId: string): string | undefined {
  return listTracks().find((track) => track.sectionIds.includes(sectionId))?.id
}

/** Where a legacy (or current) challenge or project id lives in Learn, if anywhere. */
export function resolveLearnLocation(id: string): LearnLocation | undefined {
  const challengeId = resolveChallengeAlias(id)
  const context = getChallengeContext(challengeId)
  if (context) {
    const trackId = trackForSection(context.section.id)
    if (trackId) return { trackId, sectionId: context.section.id, challengeId }
  }
  const sectionId = LEGACY_PROJECT_HOMES[id]
  if (sectionId) {
    const trackId = trackForSection(sectionId)
    if (trackId) return { trackId, sectionId }
  }
  return undefined
}
