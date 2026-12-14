import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { getApiClient, useProject } from '@code-trainer/sdk'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { useCompletionMap } from '../progress/useCompletionMap'
import { usePaneResize } from '../workspace/usePaneResize'
import { CompletionToast } from '../workspace/CompletionToast'
import type { PublicChallenge } from '../workspace/workspace.types'
import { useProjectLayout, type PreviewMode } from './useProjectLayout'
import { useDetachedPreview } from './useDetachedPreview'
import { projectTabKeys } from './projectTabKeys'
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
  const guide = usePaneResize(420, 280, 680, 'x', { storageKey: 'project-guide' })
  const files = usePaneResize(260, 160, 340, 'x', { storageKey: 'project-files' })
  const preview = usePaneResize(380, 260, 900, 'x', { invert: true, storageKey: 'project-preview' })
  const consolePane = usePaneResize(240, 72, 360, 'y', { storageKey: 'project-console' })
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>('guide')
  const [output, setOutput] = useState<'results' | 'console' | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [revealTarget, setRevealTarget] = useState<{ path: string; line: number; seq: number } | null>(null)
  const openInEditor = (path: string, line?: number) => {
    controller.openPath(path)
    setMobilePanel('code')
    if (line) setRevealTarget((current) => ({ path, line, seq: (current?.seq ?? 0) + 1 }))
    else requestAnimationFrame(() => document.querySelector<HTMLElement>('.project-editor-host .cm-content')?.focus())
  }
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
  const blocked = milestoneState.evaluationStatus === 'blocked-runtime'
  const resultLabel = milestoneState.phase === 'checking'
    ? 'Submitting…'
    : blocked
      ? 'Blocked'
      : failedCount
        ? `${failedCount} failed${milestoneState.isStale ? ' (outdated)' : ''}`
        : milestoneState.phase === 'complete'
          ? 'Passed'
          : milestoneState.phase === 'feedback'
            ? 'Needs attention'
            : milestoneState.outcomes.length
              ? (milestoneState.isStale ? 'Previous checks (outdated)' : 'Previous checks')
              : ''

  const { root, bounds, filesOpen, previewMode, setFilesOpen, setPreviewMode } = useProjectLayout(false)
  const detached = useDetachedPreview({
    projectId: project.id,
    projectTitle: project.title,
    active: previewMode === 'detached',
    preview: controller.preview,
    onMessage: controller.onPreviewMessage,
    onLoaded: controller.onPreviewLoaded,
    onClose: () => setPreviewMode('docked'),
  })
  const handlePreviewModeChange = (next: PreviewMode | 'focus') => {
    if (next === 'focus') {
      const focused = detached.focusWindow()
      setPreviewMode(focused ? 'detached' : 'docked')
      return
    }
    if (next === 'detached') {
      const opened = detached.openWindow()
      setPreviewMode(opened ? 'detached' : 'docked')
      return
    }
    setPreviewMode(next)
  }
  const previewHidden = previewMode === 'hidden' || previewMode === 'detached'
  const previewFull = previewMode === 'full'
  const mode = bounds.width < 700 ? 'single' : bounds.width < Math.max(1200, guide.size + (previewHidden ? 0 : preview.size) + 460) ? 'split' : 'wide'
  const activePanel = mode === 'split' && mobilePanel === 'guide' ? 'code' : mobilePanel
  const closeFiles = () => { setFilesOpen(false); requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>('[aria-controls="project-files"]')?.focus()) }
  const closeOutput = () => { setOutput(null); requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>(`[data-output="${output}"]`)?.focus()) }
  const [confirmReset, setConfirmReset] = useState(false)
  const nextIndex = milestoneIndex + 1 < project.milestones.length ? milestoneIndex + 1 : null
  const complete = milestoneState.phase === 'complete' || controller.isMilestoneComplete(milestone.challengeId)
  const checking = milestoneState.phase === 'checking'

  return (
    <div
      ref={root}
      data-layout={mode}
      style={{ height: bounds.height }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          if (helpOpen) setHelpOpen(false)
          else if (filesOpen) closeFiles()
          else if (output) closeOutput()
          else return
          event.preventDefault()
          event.stopPropagation()
        }
      }}
      className={`workspace-page project-workspace-page show-${activePanel}${previewHidden ? ' preview-hidden' : ''}${previewFull ? ' preview-full' : ''}`}
    >
      <CompletionToast completion={milestoneState.phase === 'complete' ? milestoneState.completion : undefined} />
      <header className="project-header">
        <Link className="workspace-back" to={`/projects/v2/${project.id}`}>← Overview</Link>
        <div className="project-header__title">
          <h1>{project.title}</h1>
        </div>
        <ProjectMilestones controller={controller} />
        <div className="project-header__actions">
          <SyncBadge status={controller.syncStatus} authenticated={controller.authenticated} />
          <label className="project-preview-select">
            <span>Preview</span>
            <select
              aria-label="Preview"
              value={previewMode}
              onChange={(event) => handlePreviewModeChange(event.target.value as PreviewMode | 'focus')}
            >
              <option value="docked">Docked</option>
              <option value="detached">Separate window</option>
              {previewMode === 'detached' ? <option value="focus">Bring window to front</option> : null}
              <option value="full">Full width</option>
              <option value="hidden">Hidden</option>
            </select>
          </label>
          <button
            type="button"
            className="text-button"
            aria-expanded={helpOpen}
            aria-controls="project-workspace-help"
            onClick={() => setHelpOpen((open) => !open)}
          >
            Help
          </button>
          {controller.hasRecovery ? (
            <button type="button" className="text-button" onClick={controller.restoreRecovery} title="Restore the version saved before your last reset, delete or sync">
              Restore previous
            </button>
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
      {helpOpen ? (
        <div id="project-workspace-help" className="project-help-banner" role="region" aria-label="Using the workspace">
          <p>
            Read the milestone <strong>Instructions</strong> on the left, edit files from <strong>Files</strong>, use <strong>Run</strong> to update the live <strong>Preview</strong>, and <strong>Submit</strong> to check your work. You can browse milestones, <strong>Hints</strong>, and <strong>Solution</strong> freely at any time.
          </p>
          <button type="button" className="text-button" onClick={() => setHelpOpen(false)}>Got it</button>
        </div>
      ) : null}
      {controller.notice ? (
        <div className={`project-notice is-${controller.notice.kind}`} role="status">
          <span>{controller.notice.message}</span>
          <button type="button" className="text-button" onClick={controller.dismissNotice} aria-label="Dismiss notice">Dismiss</button>
        </div>
      ) : null}
      <div className="project-mobile-switch" role="tablist" aria-label="Workspace panels">
        {(['guide', 'code', 'preview'] as const).map((panel) => (
          <button
            key={panel}
            type="button"
            role="tab"
            data-panel={panel}
            id={`project-view-${panel}`}
            aria-controls={`project-pane-${panel}`}
            tabIndex={activePanel === panel ? 0 : -1}
            onKeyDown={projectTabKeys}
            aria-selected={activePanel === panel}
            className={activePanel === panel ? 'is-active' : undefined}
            onClick={() => setMobilePanel(panel)}
          >
            {panel === 'guide' ? 'Guide' : panel === 'code' ? 'Code' : 'Preview'}
          </button>
        ))}
      </div>
      <main
        className="project-workspace-layout"
        style={{ ['--guide-w' as string]: `${guide.size}px`, ['--files-w' as string]: `${files.size}px`, ['--preview-w' as string]: `${preview.size}px` }}
      >
        <div className="project-pane is-guide" id="project-pane-guide" role="tabpanel" aria-label="Guide">
          <ProjectGuidePanel
            controller={controller}
            onLoadSolution={() => setMobilePanel('code')}
            onOpen={openInEditor}
          />
        </div>
        <Splitter label="Resize guide" resize={guide} min={280} max={680} />
        <section className="project-pane is-editor project-editor-column" aria-label="Code editor" id="project-pane-code" role="tabpanel">
          <div className="project-editor-toolbar">
            <button type="button" aria-expanded={filesOpen} aria-controls="project-files" onClick={() => filesOpen ? closeFiles() : setFilesOpen(true)}>
              {filesOpen ? 'Close files' : 'Files'}
            </button>
            <span className="project-editor-path" title={snapshot.activePath}>{snapshot.activePath}</span>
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
            <Splitter label="Resize files" resize={files} min={160} max={340} />
          </div>
          <ProjectEditorTabs
            openPaths={snapshot.openPaths}
            activePath={snapshot.activePath}
            modifiedPaths={controller.modifiedPaths}
            onSelect={controller.openPath}
            onClose={controller.closePath}
          />
          <div className="editor-frame" role="tabpanel" id="project-source" aria-label={`Source for ${snapshot.activePath}`}>
            <ProjectEditorSurface
              path={snapshot.activePath}
              source={controller.activeSource}
              externalVersion={controller.fileVersion}
              diagnostic={controller.diagnostic}
              revealTarget={revealTarget}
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
        <Splitter label="Resize preview" resize={preview} min={260} max={900} />
        <div className="project-pane is-preview" id="project-pane-preview" role="tabpanel" aria-label="Preview">
          <ProjectPreviewPane
            projectTitle={project.title}
            preview={previewMode === 'detached' ? null : controller.preview}
            status={controller.previewStatus}
            stale={controller.previewStale}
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
          <div className="project-output-heading"><strong>{output === 'results' ? 'Results' : 'Console'}</strong><button type="button" className="text-button" onClick={closeOutput}>Close output</button></div>
          <div id="project-output-results" tabIndex={0} aria-label="Submission results" hidden={output !== 'results'} className="project-results-body" style={{ height: consolePane.size }}><ProjectResults controller={controller} onOpen={openInEditor} /></div>
          <div id="project-output-console" hidden={output !== 'console'}><ProjectConsole entries={controller.consoleEntries} height={consolePane.size} onClear={controller.clearConsole} /></div>
        </div>
        <div className="action-dock project-action-dock" aria-label="Project actions">
          <div className="project-output-actions">
            <button type="button" className={`text-button${failedCount || blocked || milestoneState.phase === 'feedback' ? ' has-failure' : ''}`} data-output="results" aria-controls="project-output-results" aria-expanded={output === 'results'} onClick={() => setOutput(output === 'results' ? null : 'results')}>
              Results{resultLabel ? ` · ${resultLabel}` : ''}
            </button>
            <button type="button" className="text-button" data-output="console" aria-controls="project-output-console" aria-expanded={output === 'console'} onClick={() => setOutput(output === 'console' ? null : 'console')}>
              Console ({controller.consoleEntries.length}){lastError ? ' · errors' : ''}
            </button>
            <span className="sr-only" role="status">{resultLabel}</span>
          </div>
          <div className="primary-actions">
            <button
              type="button"
              className="action-btn secondary-button"
              title="Run app preview (Ctrl+Enter / ⌘+Enter)"
              aria-keyshortcuts="Control+Enter Meta+Enter"
              onClick={() => controller.run()}
            >
              <span aria-hidden="true">▶</span> Run
            </button>
            <button
              type="button"
              className={`action-btn ${complete ? 'secondary-button' : 'primary-button'}`}
              title="Submit project checks (Ctrl+Shift+Enter / ⌘+Shift+Enter)"
              aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
              onClick={() => void controller.check()}
              disabled={checking}
            >
              {checking ? 'Submitting…' : complete ? 'Submit again' : 'Submit'}
            </button>
            {nextIndex !== null ? (
              <button type="button" className={`action-btn ${complete ? 'primary-button' : 'secondary-button'}`} onClick={() => controller.selectMilestone(nextIndex)} aria-label="Next milestone">
                Next <span aria-hidden="true">→</span>
              </button>
            ) : (
              <Link className={`action-btn ${complete ? 'primary-button' : 'secondary-button'}`} to="/projects">
                Finish <span aria-hidden="true">→</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function Splitter({ label, resize, min, max }: { label: string; resize: ReturnType<typeof usePaneResize>; min: number; max: number }) {
  return (
    <div
      className="workspace-splitter project-splitter"
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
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
