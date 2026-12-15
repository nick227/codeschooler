import { useMemo } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useProject } from '@code-trainer/sdk'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { useCompletionMap } from '../progress/useCompletionMap'
import { summarizeProjectProgress } from '../projects/projectProgress'
import type { PublicProject } from './projectTypes'

export function ProjectIntroPage() {
  const { projectId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const requestedMilestone = searchParams.get('milestone')
  const project = useProject(projectId)
  const { getProgress } = useCompletionMap()

  if (requestedMilestone) {
    return <Navigate to={`/projects/v2/${projectId}/workspace?milestone=${encodeURIComponent(requestedMilestone)}`} replace />
  }

  if (project.isLoading) {
    return <div className="page-frame"><LoadingState label="Loading project…" /></div>
  }
  if (!project.data) {
    return <div className="page-frame"><ErrorState message="This project could not be loaded." retry={() => void project.refetch()} /></div>
  }
  if (project.data.kind !== 'application' || !project.data.application) {
    return <div className="page-frame"><ErrorState message="This project is not available." /></div>
  }

  return <ProjectIntroView project={project.data} getProgress={getProgress} />
}

function ProjectIntroView({ project, getProgress }: {
  project: PublicProject
  getProgress: (challengeId: string) => { stage: 'not_started' | 'in_progress' | 'completed' }
}) {
  const application = project.application!
  const progress = useMemo(
    () => summarizeProjectProgress(
      { id: project.id, milestoneChallengeIds: project.milestones.map((m) => m.challengeId) },
      (id) => getProgress(id).stage,
    ),
    [getProgress, project.id, project.milestones],
  )

  const workspaceHref = `/projects/v2/${project.id}/workspace${progress.stage === 'in_progress' ? `?milestone=${progress.nextMilestone}` : ''}`

  return (
    <div className="page-frame project-intro-page">
      <div className="project-intro-card">
        <header className="project-intro-header">
          <h1>{project.title}</h1>
          <p className="project-intro-summary">{project.description}</p>
          <p className="project-intro-meta">{application.technologies.join(' · ')} · {application.difficulty}</p>
        </header>

        {application.outcomes.length > 0 && (
          <section className="project-intro-section" aria-label="What you will learn">
            <h2>What you will learn</h2>
            <ul className="project-requirements">
              {application.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}
            </ul>
          </section>
        )}

        <div className="project-intro-actions">
          <Link className="action-btn primary-button project-intro-start" to={workspaceHref}>
            Start Project
          </Link>
        </div>
      </div>
    </div>
  )
}
