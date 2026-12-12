import { useMemo } from 'react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { Navigate, useParams } from 'react-router-dom'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { allChecksPassed, isFreshRun } from '../workspace/attemptLifecycle'
import { InstructionRail } from '../workspace/InstructionRail'
import { requiresRun } from '../workspace/teachingPolicy'
import { usePaneResize } from '../workspace/usePaneResize'
import { WorkspaceActionDock } from '../workspace/WorkspaceActionDock'
import { WorkspaceHeader } from '../workspace/WorkspaceHeader'
import { CompletionToast } from '../workspace/CompletionToast'
import type { PublicChallenge } from '../workspace/workspace.types'
import { ProjectConsole } from './ProjectConsole'
import { ProjectEditorSurface } from './ProjectEditorSurface'
import { ProjectEditorTabs } from './ProjectEditorTabs'
import { ProjectFileExplorer } from './ProjectFileExplorer'
import { ProjectPreviewPane } from './ProjectPreviewPane'
import { isProjectsV2Enabled, isProjectsV2Pilot } from './projectsV2Flag'
import { TIP_CALCULATOR_MILESTONES } from './tipPilotMeta'
import { useProjectWorkspaceController } from './useProjectWorkspaceController'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

export function ProjectWorkspacePage() {
  const { projectId = '' } = useParams()
  const enabled = isProjectsV2Enabled() && isProjectsV2Pilot(projectId)

  const catalog = useQuery({
    queryKey: ['mode', 'project'],
    enabled,
    queryFn: async () => {
      const response = await fetch(`${API_URL}/modes/projects`, { credentials: 'include' })
      if (!response.ok) throw new Error('Projects catalog unavailable')
      return (await response.json() as { data: { items: Array<{ id: string; title: string }> } }).data
    },
  })

  const challengeQueries = useQueries({
    queries: TIP_CALCULATOR_MILESTONES.map((milestone) => ({
      queryKey: ['challenge', milestone.challengeId],
      enabled,
      queryFn: async () => {
        const response = await fetch(`${API_URL}/challenges/${milestone.challengeId}`)
        if (!response.ok) throw new Error('Challenge unavailable')
        return (await response.json() as { data: PublicChallenge }).data
      },
    })),
  })

  const challengesById = useMemo(() => {
    const map: Record<string, PublicChallenge> = {}
    for (const query of challengeQueries) {
      if (query.data) map[query.data.id] = query.data
    }
    return map
  }, [challengeQueries])

  if (!enabled) return <Navigate to="/projects" replace />

  const loading = catalog.isLoading || challengeQueries.some((query) => query.isLoading)
  const ready = TIP_CALCULATOR_MILESTONES.every((milestone) => challengesById[milestone.challengeId])

  if (loading) {
    return <div className="workspace-loading"><LoadingState label="Preparing project workspace…" /></div>
  }
  if (!ready) {
    return (
      <div className="workspace-loading">
        <ErrorState message="This project could not be loaded." retry={() => challengeQueries.forEach((query) => void query.refetch())} />
      </div>
    )
  }

  return (
    <ProjectWorkspace
      projectTitle={catalog.data?.items.find((item) => item.id === projectId)?.title ?? 'Tip Calculator'}
      challengesById={challengesById}
    />
  )
}

function ProjectWorkspace({
  projectTitle,
  challengesById,
}: {
  projectTitle: string
  challengesById: Record<string, PublicChallenge>
}) {
  const controller = useProjectWorkspaceController(
    [...TIP_CALCULATOR_MILESTONES],
    challengesById,
    TIP_CALCULATOR_MILESTONES[0]!.challengeId,
  )
  const { challenge, state } = controller
  const instructions = usePaneResize(280, 200, 420, 'x')
  const files = usePaneResize(200, 160, 320, 'x')
  const preview = usePaneResize(340, 240, 520, 'x')
  const consolePane = usePaneResize(140, 88, 280, 'y')

  if (!challenge) {
    return <div className="workspace-loading"><ErrorState message="Milestone challenge missing." /></div>
  }

  const freshRun = isFreshRun(state.runtime, state.sourceVersion)
  const allPassed = allChecksPassed(state.outcomes)
  const runRequired = requiresRun(challenge)
  const milestoneIndex = controller.milestones.findIndex((item) => item.challengeId === controller.milestoneChallengeId)
  const nextMilestone = controller.milestones[milestoneIndex + 1]
  const continueTo = nextMilestone
    ? `#milestone-${nextMilestone.challengeId}`
    : '/projects/js-project-tip-calculator/complete'

  return (
    <div className="workspace-page project-workspace-page">
      <CompletionToast completion={state.phase === 'complete' ? state.completion : undefined} />
      <WorkspaceHeader
        title={projectTitle}
        returnTo="/projects"
        backLabel="Projects"
        sectionTitle={challenge.title}
        language="javascript"
        guidance="Application"
      />
      <div className="project-milestone-bar" role="tablist" aria-label="Milestones">
        {controller.milestones.map((milestone, index) => (
          <button
            key={milestone.id}
            type="button"
            role="tab"
            className={milestone.challengeId === controller.milestoneChallengeId ? 'is-active' : undefined}
            aria-selected={milestone.challengeId === controller.milestoneChallengeId}
            onClick={() => controller.selectMilestone(milestone.challengeId)}
          >
            <span>{index + 1}</span>
            {milestone.title}
          </button>
        ))}
        <button type="button" className="project-reset" onClick={controller.resetProject}>
          Reset project
        </button>
      </div>
      <main
        className="project-workspace-layout"
        style={{
          gridTemplateColumns: `${instructions.size}px 6px ${files.size}px 6px minmax(0, 1fr) 6px ${preview.size}px`,
        }}
      >
        <InstructionRail
          challenge={challenge}
          state={state}
          onHint={() => void controller.requestHint()}
          onReveal={() => void controller.requestHint(true)}
        />
        <div
          className="workspace-splitter"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize instructions"
          onPointerDown={instructions.onPointerDown}
        />
        <ProjectFileExplorer
          paths={controller.filePaths}
          activePath={controller.snapshot.activePath}
          onOpen={controller.openPath}
          onCreateFile={controller.createFile}
          onCreateFolder={controller.createFolder}
          onRename={controller.renamePath}
          onDelete={controller.deletePath}
        />
        <div
          className="workspace-splitter"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize files"
          onPointerDown={files.onPointerDown}
        />
        <section className="project-editor-column" aria-label="Project editor">
          <ProjectEditorTabs
            openPaths={controller.snapshot.openPaths}
            activePath={controller.snapshot.activePath}
            onSelect={controller.openPath}
            onClose={controller.closePath}
          />
          <div className="editor-frame">
            <ProjectEditorSurface
              path={controller.snapshot.activePath}
              source={state.source}
              diagnostic={state.observation.state === 'invalid' ? state.observation.diagnostic : undefined}
              onChange={controller.changeActiveFile}
              onRun={() => void controller.run()}
              onCheck={() => void controller.check()}
            />
          </div>
          <div
            className="workspace-splitter is-horizontal"
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize console"
            onPointerDown={consolePane.onPointerDown}
          />
          <ProjectConsole
            logs={state.runtime.logs ?? []}
            status={state.runtime.status}
            height={consolePane.size}
          />
          <WorkspaceActionDock
            state={state}
            freshRun={freshRun}
            allPassed={allPassed}
            runRequired={runRequired}
            continueTo={continueTo}
            onRun={() => void controller.run()}
            onCheck={() => void controller.check()}
          />
          {state.phase === 'complete' && nextMilestone ? (
            <button
              type="button"
              className="primary-button project-next-milestone"
              onClick={() => controller.selectMilestone(nextMilestone.challengeId)}
            >
              Continue to {nextMilestone.title}
            </button>
          ) : null}
        </section>
        <div
          className="workspace-splitter"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize preview"
          onPointerDown={preview.onPointerDown}
        />
        <div className="project-preview-column">
          <div className="project-preview-actions">
            <button type="button" className="secondary-button" onClick={controller.refreshPreview}>
              Refresh preview
            </button>
          </div>
          <ProjectPreviewPane
            srcDoc={controller.previewDoc}
            status={controller.previewStatus}
            message={controller.previewMessage}
          />
        </div>
      </main>
    </div>
  )
}
