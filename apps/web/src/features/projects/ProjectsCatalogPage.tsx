import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useModeCatalog } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { useCompletionMap } from '../progress/useCompletionMap'
import { isProjectsV2Enabled } from '../projects-v2/projectsV2Flag'
import type { ModeCatalogItem } from '../projects-v2/projectTypes'

type CardStatus = 'not-started' | 'in-progress' | 'completed'

export interface ProjectProgressSummary {
  completed: number
  total: number
  status: CardStatus
  nextMilestone: number
}

/** Milestone progress across a project's challenges (completed milestones count; any draft/attempt means in progress). */
export function summarizeProjectProgress(
  item: Pick<ModeCatalogItem, 'id' | 'challengeId' | 'milestoneChallengeIds' | 'milestoneCount'>,
  stageOf: (challengeId: string) => 'not_started' | 'in_progress' | 'completed',
): ProjectProgressSummary {
  const ids = item.milestoneChallengeIds?.length ? item.milestoneChallengeIds : [item.challengeId ?? item.id]
  const stages = ids.map(stageOf)
  const completed = stages.filter((stage) => stage === 'completed').length
  const total = ids.length
  const firstOpen = stages.findIndex((stage) => stage !== 'completed')
  const status: CardStatus = completed === total ? 'completed' : completed > 0 || stages.some((stage) => stage === 'in_progress') ? 'in-progress' : 'not-started'
  return { completed, total, status, nextMilestone: firstOpen === -1 ? total : firstOpen + 1 }
}

const STATUS_LABEL: Record<CardStatus, string> = { 'not-started': 'Not started', 'in-progress': 'In progress', completed: 'Completed' }
const ACTION_LABEL: Record<CardStatus, string> = { 'not-started': 'Start', 'in-progress': 'Continue', completed: 'Review' }

export function ProjectsCatalogPage() {
  const { getProgress } = useCompletionMap()
  const catalog = useModeCatalog('projects')

  const items = useMemo(() => {
    const list = (catalog.data?.items ?? []) as ModeCatalogItem[]
    // Applications first; authored order otherwise.
    return [...list].sort((left, right) => (left.kind === 'application' ? 0 : 1) - (right.kind === 'application' ? 0 : 1))
  }, [catalog.data])

  if (catalog.isLoading) {
    return <AppShell><div className="page-frame"><LoadingState label="Loading projects…" /></div></AppShell>
  }
  if (!catalog.data) {
    return <AppShell><div className="page-frame"><ErrorState message="The projects catalog could not be loaded." retry={() => void catalog.refetch()} /></div></AppShell>
  }

  return (
    <AppShell>
      <div className="projects-catalog page-frame">
        <header className="projects-catalog__header">
          <h1>Projects</h1>
          <p>Build working applications across several files, with a live preview and milestones that keep your code.</p>
        </header>
        <div className="projects-catalog__grid">
          {items.map((item) => {
            const progress = summarizeProjectProgress(item, (id) => getProgress(id).stage)
            const v2 = isProjectsV2Enabled() && item.kind === 'application'
            const href = v2
              ? `/projects/v2/${item.id}${progress.status === 'in-progress' ? `?milestone=${progress.nextMilestone}` : ''}`
              : `/projects/${item.challengeId ?? item.id}`
            return (
              <article key={item.id} className={`project-card is-${progress.status}`} aria-labelledby={`project-${item.id}`}>
                <div className="project-card__meta">
                  {item.difficulty ? <span className="project-card__difficulty">{item.difficulty}</span> : null}
                  {item.virtualApi ? <span className="project-card__kind is-fullstack">Client + simulated server</span> : null}
                </div>
                <h2 id={`project-${item.id}`}>{item.title}</h2>
                <p>{item.buildSummary ?? item.summary}</p>
                {item.technologies?.length ? (
                  <ul className="project-card__tech" aria-label="Technologies">
                    {item.technologies.map((tech) => <li key={tech}>{tech}</li>)}
                  </ul>
                ) : null}
                <div className="project-card__progress">
                  <div className="project-card__bar" role="progressbar" aria-label={`${item.title} milestones completed`} aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.completed}>
                    <span style={{ width: `${(progress.completed / progress.total) * 100}%` }} />
                  </div>
                  <div className="project-card__footer">
                    <span>{progress.completed} of {progress.total} milestones</span>
                    <span className={`project-card__status is-${progress.status}`}>{STATUS_LABEL[progress.status]}</span>
                  </div>
                </div>
                <Link className={`${progress.status === 'completed' ? 'secondary-button' : 'primary-button'} project-card__action`} to={href}>
                  {ACTION_LABEL[progress.status]}
                </Link>
              </article>
            )
          })}
        </div>
      </div>
    </AppShell>
  )
}
