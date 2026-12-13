import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { getApiClient, useProject } from '@code-trainer/sdk'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { useCompletionMap } from '../progress/useCompletionMap'
import { usePaneResize } from '../workspace/usePaneResize'
import { CompletionToast } from '../workspace/CompletionToast'
import type { PublicChallenge } from '../workspace/workspace.types'
import { ProjectResults } from './ProjectResults'
import { ProjectConsole } from './ProjectConsole'
import { ProjectEditorSurface } from './ProjectEditorSurface'
import { ProjectEditorTabs } from './ProjectEditorTabs'
import { ProjectFileExplorer } from './ProjectFileExplorer'
import { ProjectMilestones } from './ProjectMilestones'
import { ProjectGuidePanel } from './ProjectGuidePanel'
import { ProjectPreviewPane } from './ProjectPreviewPane'
import type { PublicProject } from './projectTypes'
import { useProjectWorkspaceController, type ProjectWorkspaceController } from './useProjectWorkspaceController'

export function ProjectWorkspacePage() {
  const { projectId = '' } = useParams()
  const project = useProject(projectId)
  const { getProgress } = useCompletionMap()
  const milestones = project.data?.milestones ?? []
  const challengeQueries = useQueries({
    queries: milestones.map((milestone) => ({
      queryKey: ['challenge', milestone.challengeId],
      queryFn: async () => {
        const { data, error } = await getApiClient().GET('/challenges/{challengeId}', { params: { path: { challengeId: milestone.challengeId } } })
        if (error || !data) throw new Error('Challenge unavailable')
        return data.data as unknown as PublicChallenge
      },
    })),
  })
  const challengesById = useMemo(() => {
    const map: Record<string, PublicChallenge> = {}
    for (const query of challengeQueries) if (query.data) map[query.data.id] = query.data
    return map
  }, [challengeQueries])

  if (project.isLoading || challengeQueries.some((query) => query.isLoading)) {
    return <div className="workspace-loading"><LoadingState label="Preparing project workspace…" /></div>
  }
  if (!project.data) {
    return <div className="workspace-loading"><ErrorState message="This project could not be loaded." retry={() => void project.refetch()} /></div>
  }
  if (project.data.kind !== 'application' || !project.data.application) {
    // The content gate only ships application projects; never bounce to a removed route.
    return <div className="workspace-loading"><ErrorState message="This project is not available in the workspace." /></div>
  }
  if (milestones.some((milestone) => !challengesById[milestone.challengeId])) {
    return (
      <div className="workspace-loading">
        <ErrorState message="This project's milestones could not be loaded." retry={() => challengeQueries.forEach((query) => void query.refetch())} />
      </div>
    )
  }
  const isComplete = (challengeId: string) => getProgress(challengeId).stage === 'completed'
  return <ProjectWorkspace key={project.data.id} project={project.data} challengesById={challengesById} isComplete={isComplete} />
}

function ProjectWorkspace({ project, challengesById, isComplete }: {
  project: PublicProject
  challengesById: Record<string, PublicChallenge>
  isComplete: (challengeId: string) => boolean
}) {
  const [params] = useSearchParams()
  const requested = Number(params.get('milestone'))
  const firstOpen = project.milestones.findIndex((milestone) => !isComplete(milestone.challengeId))
  const initialIndex = Number.isInteger(requested) && requested >= 1 && requested <= project.milestones.length
    ? requested - 1
    : firstOpen === -1 ? project.milestones.length - 1 : firstOpen
  const controller = useProjectWorkspaceController(project, challengesById, initialIndex, isComplete)
  return <ProjectWorkspaceLayout controller={controller} />
}

type MobilePanel = 'guide' | 'code' | 'preview'

function ProjectWorkspaceLayout({ controller }: { controller: ProjectWorkspaceController }) {
  const { project, milestone, milestoneIndex, milestoneState, snapshot } = controller
  const guide = usePaneResize(320, 240, 460, 'x', { storageKey: 'project-guide' })
  const files = usePaneResize(280, 160, 340, 'x', { storageKey: 'project-files' })
  const preview = usePaneResize(380, 260, 900, 'x', { invert: true, storageKey: 'project-preview' })
  const consolePane = usePaneResize(150, 72, 360, 'y', { storageKey: 'project-console' })
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>('code')
  const [output, setOutput] = useState<'results' | 'console' | null>(null)
  const previousCheck = useRef('')
  const lastError = controller.consoleEntries.filter((entry) => entry.level === 'error').at(-1)?.id
  useEffect(() => {
    if (lastError && milestoneState.phase !== 'checking' && milestoneState.phase !== 'feedback') setOutput('console')
  }, [lastError])
  useEffect(() => {
    if (previousCheck.current === `${milestone.id}:checking` && ['feedback', 'complete'].includes(milestoneState.phase)) setOutput('results')
    previousCheck.current = `${milestone.id}:${milestoneState.phase}`
  }, [milestone.id, milestoneState.phase])
  const failedCount = milestoneState.outcomes.filter((outcome) => !outcome.passed).length
  const resultLabel = milestoneState.phase === 'checking' ? 'Submitting…' : failedCount ? `${failedCount} failed` : milestoneState.phase === 'complete' ? 'Passed' : milestoneState.phase === 'feedback' ? 'Needs attention' : milestoneState.outcomes.length ? 'Previous checks' : ''
  const [filesOpen, setFilesOpen] = useState(false)
  const [guideHidden, setGuideHidden] = useState(false)
  const [previewHidden, setPreviewHidden] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [focus, setFocus] = useState<'editor' | 'preview' | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const nextIndex = milestoneIndex + 1 < project.milestones.length ? milestoneIndex + 1 : null
  const complete = milestoneState.phase === 'complete' || controller.isMilestoneComplete(milestone.challengeId)
  const checking = milestoneState.phase === 'checking'

  return (
    <div className={`workspace-page project-workspace-page show-${mobilePanel}${guideHidden ? ' guide-hidden' : ''}${previewHidden ? ' preview-hidden' : ''}${expanded ? ' is-expanded' : ''}${focus ? ` focus-${focus}` : ''}`}>
      <CompletionToast completion={milestoneState.phase === 'complete' ? milestoneState.completion : undefined} />
      <header className="project-header">
        <Link className="workspace-back" to="/projects">← Projects</Link>
        <div className="project-header__title">
          <h1>{project.title}</h1>
        </div>
        <div className="project-header__actions">
          <button type="button" className="text-button" onClick={() => setExpanded(!expanded)}>{expanded ? 'Exit expanded workspace' : 'Expand workspace'}</button>
          <SyncBadge status={controller.syncStatus} authenticated={controller.authenticated} />
          {controller.hasRecovery ? (
            <button type="button" className="text-button" onClick={controller.restoreRecovery} title="Swap in the version saved before your last reset, delete or sync">Restore previous</button>
          ) : null}
          {confirmReset ? (
            <span className="project-header__confirm" role="alertdialog" aria-label="Reset project?">
              Reset every file to the starter?
              <button type="button" className="text-button danger-text" onClick={() => { setConfirmReset(false); controller.resetProject() }}>Reset</button>
              <button type="button" className="text-button" onClick={() => setConfirmReset(false)}>Cancel</button>
            </span>
          ) : (
            <button type="button" className="text-button" onClick={() => setConfirmReset(true)}>Reset project</button>
          )}
        </div>
      </header>
      {controller.notice ? (
        <div className={`project-notice is-${controller.notice.kind}`} role="status">
          <span>{controller.notice.message}</span>
          <button type="button" className="text-button" onClick={controller.dismissNotice} aria-label="Dismiss notice">Dismiss</button>
        </div>
      ) : null}
      <ProjectMilestones controller={controller} />
      <div className="project-view-controls" aria-label="Workspace views">
        <div className="project-panel-toggles">
          <button type="button" aria-pressed={!guideHidden} onClick={() => setGuideHidden(!guideHidden)}>{guideHidden ? 'Show guide' : 'Hide guide'}</button>
          <button type="button" aria-pressed={!previewHidden} onClick={() => setPreviewHidden(!previewHidden)}>{previewHidden ? 'Show preview' : 'Hide preview'}</button>
        </div>
        {focus ? <button type="button" onClick={() => setFocus(null)}>Restore panels</button> : null}
      <div className="project-mobile-switch" role="tablist" aria-label="Workspace panels">
        {(['guide', 'code', 'preview'] as const).map((panel) => (
          <button key={panel} type="button" role="tab" aria-selected={mobilePanel === panel} className={mobilePanel === panel ? 'is-active' : undefined} onClick={() => { setMobilePanel(panel); setFocus(null) }}>
            {panel === 'guide' ? 'Guide' : panel === 'code' ? 'Code' : 'Preview'}
          </button>
        ))}
      </div>
      </div>
      <main
        className="project-workspace-layout"
        style={{ ['--guide-w' as string]: `${guide.size}px`, ['--files-w' as string]: `${files.size}px`, ['--preview-w' as string]: `${preview.size}px` }}
      >
        <div className="project-pane is-guide"><ProjectGuidePanel controller={controller} onOpen={(path) => {
          controller.openPath(path)
          setMobilePanel('code')
          setFocus(null)
          requestAnimationFrame(() => document.querySelector<HTMLElement>('.project-editor-host .cm-content')?.focus())
        }} /></div>
        <Splitter label="Resize guide" resize={guide} />
        <section className="project-pane is-editor project-editor-column" aria-label="Code editor">
          <div className="project-editor-toolbar">
            <button type="button" aria-expanded={filesOpen} aria-controls="project-files" onClick={() => setFilesOpen(!filesOpen)}>{filesOpen ? 'Close files' : 'Files'}</button>
            <span className="project-editor-path" title={snapshot.activePath}>{snapshot.activePath}</span>
            <button type="button" onClick={() => setFocus(focus === 'editor' ? null : 'editor')}>{focus === 'editor' ? 'Restore panels' : 'Expand editor'}</button>
          </div>
        <div className="project-files-drawer" id="project-files" hidden={!filesOpen}>
          <ProjectFileExplorer
            paths={controller.filePaths}
            directories={controller.directories}
            activePath={snapshot.activePath}
            modifiedPaths={controller.modifiedPaths}
            focusPaths={milestone.focusPaths}
            starterPaths={controller.starterPaths}
            onOpen={controller.openPath}
            onCreate={controller.createEntry}
            onRename={controller.renameEntry}
            onDelete={controller.deleteEntry}
            onResetFile={controller.resetFile}
          />
        </div>
          <ProjectEditorTabs
            openPaths={snapshot.openPaths}
            activePath={snapshot.activePath}
            modifiedPaths={controller.modifiedPaths}
            onSelect={controller.openPath}
            onClose={controller.closePath}
          />
          <div className="editor-frame">
            <ProjectEditorSurface
              path={snapshot.activePath}
              source={controller.activeSource}
              externalVersion={controller.fileVersion}
              diagnostic={controller.diagnostic}
              onChange={controller.changeActiveFile}
              onRun={() => controller.run()}
              onCheck={() => void controller.check()}
            />
          </div>
          {controller.diagnostic ? (
            <p className="project-diagnostic" role="status">
              {snapshot.activePath}:{controller.diagnostic.line}:{controller.diagnostic.column} — {controller.diagnostic.message}
            </p>
          ) : null}
        </section>
        <Splitter label="Resize preview" resize={preview} />
        <div className="project-pane is-preview">
          <ProjectPreviewPane
            preview={controller.preview}
            status={controller.previewStatus}
            stale={controller.previewStale}
            expanded={focus === 'preview'}
            onExpand={() => setFocus(focus === 'preview' ? null : 'preview')}
            virtualApi={controller.definition.capabilities.virtualApi}
            autoRun={controller.autoRun}
            onToggleAutoRun={controller.setAutoRun}
            onRun={() => controller.run()}
            onMessage={controller.onPreviewMessage}
            onLoaded={controller.onPreviewLoaded}
          />
        </div>
      </main>
      <div className="project-bottom">
        <div className="project-output" hidden={!output}>
          <div className="workspace-splitter is-horizontal" role="separator" aria-orientation="horizontal" aria-label="Resize output" aria-valuemin={72} aria-valuemax={360} aria-valuenow={consolePane.size} tabIndex={0} onPointerDown={consolePane.onPointerDown} onKeyDown={consolePane.onKeyDown} />
          <div className="project-output-heading"><strong>{output === 'results' ? 'Results' : 'Console'}</strong><button type="button" className="text-button" onClick={() => setOutput(null)}>Close output</button></div>
          <div hidden={output !== 'results'} className="project-results-body" style={{ height: consolePane.size }}><ProjectResults controller={controller} /></div>
          <div hidden={output !== 'console'}><ProjectConsole entries={controller.consoleEntries} height={consolePane.size} onClear={controller.clearConsole} /></div>
        </div>
          <div className="action-dock project-action-dock" aria-label="Project actions">
            <div className="project-output-actions">
              <button type="button" className={`text-button${failedCount || milestoneState.phase === 'feedback' ? ' has-failure' : ''}`} aria-expanded={output === 'results'} onClick={() => setOutput(output === 'results' ? null : 'results')}>Results{resultLabel ? ` · ${resultLabel}` : ''}</button>
              <button type="button" className="text-button" aria-expanded={output === 'console'} onClick={() => setOutput(output === 'console' ? null : 'console')}>Console ({controller.consoleEntries.length}){lastError ? ' · errors' : ''}</button>
              <span className="sr-only" role="status">{resultLabel}</span>
            </div>
            <div className="primary-actions">
              <button type="button" className="action-btn secondary-button" onClick={() => controller.run()}>
                <span aria-hidden="true">▶</span> Run
              </button>
              <button type="button" className={`action-btn ${complete ? 'secondary-button' : 'primary-button'}`} onClick={() => void controller.check()} disabled={checking}>
                {checking ? 'Submitting…' : complete ? 'Submit again' : 'Submit'}
              </button>
              {nextIndex !== null ? (
                <button type="button" className={`action-btn ${complete ? 'primary-button' : 'secondary-button'}`} disabled={!complete} onClick={() => controller.selectMilestone(nextIndex)} title={complete ? undefined : 'Pass this milestone to continue'} aria-label={complete ? 'Next milestone' : 'Next milestone — pass this milestone first'}>
                  Next <span aria-hidden="true">→</span>
                </button>
              ) : (
                <Link className={`action-btn ${complete ? 'primary-button' : 'secondary-button'}`} to="/projects" aria-disabled={!complete} onClick={(event) => { if (!complete) event.preventDefault() }}>
                  Finish <span aria-hidden="true">→</span>
                </Link>
              )}
            </div>
          </div>
      </div>
    </div>
  )
}

function Splitter({ label, resize }: { label: string; resize: ReturnType<typeof usePaneResize> }) {
  return (
    <div
      className="workspace-splitter project-splitter"
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(resize.size)}
      tabIndex={0}
      onPointerDown={resize.onPointerDown}
      onKeyDown={resize.onKeyDown}
    />
  )
}

function SyncBadge({ status, authenticated }: { status: string; authenticated: boolean }) {
  if (!authenticated) return <span className="project-sync is-local" title="Sign in to keep this project in your account">Saved on this device</span>
  const label = status === 'synced' ? 'Saved to your account' : status === 'syncing' ? 'Saving…' : status === 'offline' ? 'Offline — saved on this device' : status === 'error' ? 'Sync failed — saved on this device' : 'Saved on this device'
  return <span className={`project-sync is-${status}`} aria-live="polite">{label}</span>
}
