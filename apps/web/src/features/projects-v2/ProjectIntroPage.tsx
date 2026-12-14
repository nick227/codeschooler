import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { buildPreview, VirtualFileSystem } from '@code-trainer/project-runtime'
import { useProject } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { useCompletionMap } from '../progress/useCompletionMap'
import { summarizeProjectProgress } from '../projects/projectProgress'
import type { PublicProject } from './projectTypes'
import { toRuntimeDefinition } from './useProjectWorkspaceController'

function describeFileRole(path: string): string {
  if (path === '/index.html') return 'Page markup and layout'
  if (path.startsWith('/server/')) return 'Simulated HTTP API routes'
  if (path.startsWith('/data/') || path.endsWith('.json')) return 'Sample application data'
  if (path.endsWith('.css')) return 'Styles and visual layout'
  if (path.endsWith('main.js') || path.endsWith('app.js')) return 'DOM wiring and event handlers'
  if (path.endsWith('.js') || path.endsWith('.ts')) return 'Application module'
  return 'Project file'
}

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
    return <AppShell><div className="page-frame"><LoadingState label="Loading project…" /></div></AppShell>
  }
  if (!project.data) {
    return <AppShell><div className="page-frame"><ErrorState message="This project could not be loaded." retry={() => void project.refetch()} /></div></AppShell>
  }
  if (project.data.kind !== 'application' || !project.data.application) {
    return <AppShell><div className="page-frame"><ErrorState message="This project is not available." /></div></AppShell>
  }

  return <ProjectIntroView project={project.data} getProgress={getProgress} />
}

function ProjectIntroView({ project, getProgress }: {
  project: PublicProject
  getProgress: (challengeId: string) => { stage: 'not_started' | 'in_progress' | 'completed' }
}) {
  const application = project.application!
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [runSeq, setRunSeq] = useState(0)

  const progress = useMemo(
    () => summarizeProjectProgress(
      { id: project.id, milestoneChallengeIds: project.milestones.map((m) => m.challengeId) },
      (id) => getProgress(id).stage,
    ),
    [getProgress, project.id, project.milestones],
  )

  const definition = useMemo(() => toRuntimeDefinition(project), [project])

  const previewHtml = useMemo(() => {
    try {
      void runSeq
      const previewSourceFiles = application.previewFiles?.length ? application.previewFiles : application.files
      const vfs = new VirtualFileSystem(previewSourceFiles)
      return buildPreview(vfs, {
        htmlPath: definition.entry.html,
        cssPaths: definition.entry.css,
        jsEntryPath: definition.entry.js,
        serverEntryPath: definition.entry.server,
        virtualApi: definition.capabilities.virtualApi,
      }).html
    } catch {
      return ''
    }
  }, [application.files, application.previewFiles, definition, runSeq])

  useEffect(() => {
    const frame = frameRef.current
    if (!frame || !previewHtml) return
    frame.srcdoc = previewHtml
  }, [previewHtml])

  const primaryLabel = progress.stage === 'in_progress'
    ? 'Continue'
    : progress.stage === 'completed'
      ? 'Open workspace'
      : 'Start project'
  const workspaceHref = `/projects/v2/${project.id}/workspace${progress.stage === 'in_progress' ? `?milestone=${progress.nextMilestone}` : ''}`
  const visibleFiles = application.files.filter((file) => !file.path.startsWith('/__checks__/'))

  return (
    <AppShell>
      <div className="page-frame project-intro-page">
        <header className="project-intro-header">
          <Link className="workspace-back" to="/projects">← Projects</Link>
          <div className="project-intro-hero">
            <div className="project-intro-hero__copy">
              <h1>{project.title}</h1>
              <p className="project-intro-summary">{project.description}</p>
              <p className="project-intro-meta">{application.technologies.join(' · ')} · {application.difficulty}</p>
            </div>
            <div className="project-intro-hero__actions">
              <Link className="action-btn primary-button project-intro-start" to={workspaceHref}>
                {primaryLabel} →
              </Link>
            </div>
          </div>
        </header>

        <div className="project-intro-grid">
          <div className="project-intro-details">
            {application.outcomes.length > 0 && (
              <section className="project-intro-section" aria-label="What you will build">
                <h2>What you will build</h2>
                <ul className="project-requirements">
                  {application.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}
                </ul>
              </section>
            )}

            <section className="project-intro-section" aria-label="Milestones">
              <h2>Milestones</h2>
              <ol className="project-intro-roadmap">
                {project.milestones.map((milestone, index) => {
                  const done = getProgress(milestone.challengeId).stage === 'completed'
                  return (
                    <li key={milestone.id}>
                      <Link to={`/projects/v2/${project.id}/workspace?milestone=${index + 1}`} className={done ? 'is-done' : undefined}>
                        <span className="project-intro-roadmap__num" aria-hidden="true">{done ? '✓' : index + 1}</span>
                        <span>{milestone.title}</span>
                      </Link>
                    </li>
                  )
                })}
              </ol>
            </section>

            <section className="project-intro-section" aria-label="Application files">
              <h2>Application files</h2>
              <ul className="project-intro-files">
                {visibleFiles.map((file) => (
                  <li key={file.path}>
                    <code>{file.path}</code>
                    <span>{describeFileRole(file.path)}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="project-intro-section project-intro-orientation" aria-label="Using the workspace">
              <h2>Using the workspace</h2>
              <p>
                Read each milestone&apos;s instructions, edit files in the code editor, use <strong>Run</strong> to update the live preview, and <strong>Submit</strong> to check your work. Hints and complete Solutions are always available if you want to study how the application works.
              </p>
            </section>
          </div>

          <section className="project-intro-preview" aria-label="Working application preview">
            <div className="project-intro-preview__bar">
              <span>Application preview</span>
              <button type="button" className="text-button" onClick={() => setRunSeq((n) => n + 1)}>Reload</button>
            </div>
            <iframe
              ref={frameRef}
              title={`${project.title} preview`}
              className="project-preview__frame"
              sandbox="allow-scripts allow-forms"
              referrerPolicy="no-referrer"
            />
          </section>
        </div>
      </div>
    </AppShell>
  )
}
