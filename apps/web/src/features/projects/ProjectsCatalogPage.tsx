import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { useCompletionMap } from '../progress/useCompletionMap'
import { isProjectsV2Enabled } from '../projects-v2/projectsV2Flag'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

interface ProjectCatalogItem {
  id: string
  title: string
  summary: string
  challengeId?: string
  kind?: 'application' | 'legacy'
  difficulty?: 'beginner' | 'easy' | 'medium' | 'hard'
  technologies?: string[]
  milestoneCount?: number
  buildSummary?: string
}

export function ProjectsCatalogPage() {
  const { getProgress } = useCompletionMap()
  const catalog = useQuery({
    queryKey: ['mode', 'project'],
    queryFn: async () => {
      const response = await fetch(`${API_URL}/modes/projects`, { credentials: 'include' })
      if (!response.ok) throw new Error('Projects catalog unavailable')
      return (await response.json() as { data: { items: ProjectCatalogItem[] } }).data
    },
  })

  const items = useMemo(() => {
    const list = catalog.data?.items ?? []
    return [...list].sort((left, right) => {
      const leftApp = left.kind === 'application' ? 0 : 1
      const rightApp = right.kind === 'application' ? 0 : 1
      if (leftApp !== rightApp) return leftApp - rightApp
      return left.title.localeCompare(right.title)
    })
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
          <p>Build working applications with multiple files, live previews, and milestones that keep your code.</p>
        </header>
        <div className="projects-catalog__grid">
          {items.map((item) => {
            const challengeKey = item.challengeId ?? item.id
            const progress = getProgress(challengeKey)
            const v2 = isProjectsV2Enabled() && item.kind === 'application'
            const href = v2 ? `/projects/v2/${item.id}` : `/projects/${item.challengeId ?? item.id}`
            const started = progress.stage !== 'not_started'
            return (
              <article key={item.id} className={`project-card is-${progress.stage}`}>
                <div className="project-card__meta">
                  <span className={`project-card__kind is-${item.kind ?? 'legacy'}`}>
                    {item.kind === 'application' ? 'Application' : 'Exercise'}
                  </span>
                  {item.difficulty ? <span className="project-card__difficulty">{item.difficulty}</span> : null}
                </div>
                <h2>{item.title}</h2>
                <p>{item.buildSummary ?? item.summary}</p>
                {item.technologies?.length ? (
                  <ul className="project-card__tech">
                    {item.technologies.map((tech) => <li key={tech}>{tech}</li>)}
                  </ul>
                ) : null}
                <div className="project-card__footer">
                  <span>{item.milestoneCount ?? 1} milestones</span>
                  <span className={`project-card__status is-${progress.stage}`}>
                    {progress.stage === 'completed' ? 'Completed' : started ? 'In progress' : 'Not started'}
                  </span>
                </div>
                <Link className="primary-button project-card__action" to={href}>
                  {started ? 'Continue' : 'Start'}
                </Link>
              </article>
            )
          })}
        </div>
      </div>
    </AppShell>
  )
}
