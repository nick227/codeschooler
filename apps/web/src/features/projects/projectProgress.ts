import type { ProgressStage } from '../progress/progressStatus'
import type { ModeCatalogItem } from '../projects-v2/projectTypes'

export interface ProjectProgressSummary {
  completed: number
  total: number
  stage: ProgressStage
  /** 1-based milestone to resume at. */
  nextMilestone: number
}

/** Milestone progress across a project's challenges (completed milestones count; any draft/attempt means in progress). */
export function summarizeProjectProgress(
  item: Pick<ModeCatalogItem, 'id' | 'challengeId' | 'milestoneChallengeIds'>,
  stageOf: (challengeId: string) => ProgressStage,
): ProjectProgressSummary {
  const ids = item.milestoneChallengeIds?.length ? item.milestoneChallengeIds : [item.challengeId ?? item.id]
  const stages = ids.map(stageOf)
  const completed = stages.filter((stage) => stage === 'completed').length
  const total = ids.length
  const firstOpen = stages.findIndex((stage) => stage !== 'completed')
  const stage: ProgressStage = completed === total
    ? 'completed'
    : completed > 0 || stages.some((value) => value === 'in_progress') ? 'in_progress' : 'not_started'
  return { completed, total, stage, nextMilestone: firstOpen === -1 ? total : firstOpen + 1 }
}

export const PROJECT_ACTION: Record<ProgressStage, string> = { not_started: 'Start', in_progress: 'Continue', completed: 'Review' }

const BASELINE_TECH = new Set(['html', 'css', 'javascript'])

/** Compact row metadata: difficulty, milestone progress and the distinctive technologies. */
export function projectRowMeta(item: Pick<ModeCatalogItem, 'difficulty' | 'technologies' | 'virtualApi'>, progress: ProjectProgressSummary): string {
  const noun = progress.total === 1 ? 'milestone' : 'milestones'
  const milestones = progress.stage === 'in_progress'
    ? `${progress.completed} of ${progress.total} ${noun}`
    : `${progress.total} ${noun}`
  const tech = (item.technologies ?? []).filter((name) => !BASELINE_TECH.has(name.toLowerCase()))
  const stack = item.virtualApi ? 'client + simulated server' : undefined
  const difficulty = item.difficulty ? item.difficulty[0]!.toUpperCase() + item.difficulty.slice(1) : undefined
  return [difficulty, milestones, stack, tech.slice(0, 3).join(', ') || undefined].filter(Boolean).join(' · ')
}

export function projectHref(item: Pick<ModeCatalogItem, 'id'>, progress: ProjectProgressSummary): string {
  return `/projects/v2/${item.id}${progress.stage === 'in_progress' ? `?milestone=${progress.nextMilestone}` : ''}`
}
