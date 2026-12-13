export type CatalogMode = 'project' | 'interview' | 'knowledge'

export function learnSectionCompletePath(trackId: string, sectionId: string) {
  return `/learn/${trackId}/${sectionId}/complete`
}

export function learnChallengePath(trackId: string, sectionId: string, challengeId: string) {
  return `/learn/${trackId}/${sectionId}/${challengeId}`
}

export function learnSectionPath(trackId: string, sectionId: string) {
  return `/learn/${trackId}/${sectionId}`
}

export function resolveLearnContinue(input: {
  trackId: string
  sectionId: string
  challengeIds: string[]
  challengeId: string | undefined
}) {
  const index = input.challengeId ? input.challengeIds.indexOf(input.challengeId) : -1
  const nextChallengeId = index >= 0 ? input.challengeIds[index + 1] : undefined
  if (nextChallengeId) {
    return learnChallengePath(input.trackId, input.sectionId, nextChallengeId)
  }
  return learnSectionCompletePath(input.trackId, input.sectionId)
}

export function nextLearnSectionId(sectionIds: string[], sectionId: string) {
  const index = sectionIds.indexOf(sectionId)
  if (index < 0) return undefined
  return sectionIds[index + 1]
}

export function modeRouteBase(mode: CatalogMode) {
  return mode === 'project' ? 'projects' : mode
}

export function modeCompletePath(mode: CatalogMode, itemId: string) {
  return `/${modeRouteBase(mode)}/${itemId}/complete`
}

export function modeItemWorkspacePath(mode: CatalogMode, item: { id: string; challengeId?: string; kind?: string }) {
  if (mode === 'knowledge') return `/knowledge/quiz/${item.id}`
  if (mode === 'project') {
    try {
      const disabled =
        import.meta.env.VITE_PROJECTS_V2 === 'false' ||
        globalThis.localStorage?.getItem('code-trainer:projects-v2') === '0'
      if (!disabled && (item.kind === 'application' || item.id.startsWith('js-project-'))) {
        return `/projects/v2/${item.id}`
      }
    } catch {
      // Fall through to legacy project challenge route.
    }
  }
  return `/${modeRouteBase(mode)}/${item.challengeId ?? item.id}`
}

export function nextModeItemId(itemIds: string[], itemId: string) {
  const index = itemIds.indexOf(itemId)
  if (index < 0) return undefined
  return itemIds[index + 1]
}
