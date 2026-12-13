import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { getApiClient, useProject } from '@code-trainer/sdk'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { useCompletionMap } from '../progress/useCompletionMap'
import { usePaneResize } from '../workspace/usePaneResize'
import { CompletionToast } from '../workspace/CompletionToast'
import type { PublicChallenge } from '../workspace/workspace.types'
import { useProjectLayout } from './useProjectLayout'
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
  const consolePane = usePaneResize(240, 72, 360, 'y', { storageKey: 'project-console' })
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
  const [expanded, setExpanded] = useState(false)
  const { root, bounds, filesOpen, guideHidden, previewHidden, setPreference } = useProjectLayout(expanded)
  const setFilesOpen = (value: boolean) => setPreference('filesOpen', value)
  const setGuideHidden = (value: boolean) => setPreference('guideHidden', value)
  const setPreviewHidden = (value: boolean) => setPreference('previewHidden', value)
  const mode = bounds.width < 700 ? 'single' : bounds.width < Math.max(1250, (guideHidden ? 0 : guide.size) + (previewHidden ? 0 : preview.size) + 492) ? 'split' : 'wide'
  const activePanel = mode === 'split' && mobilePanel === 'guide' ? 'code' : mobilePanel
  const returnFocus = useRef<HTMLElement | null>(null)
  const [focus, setFocus] = useState<'editor' | 'preview' | null>(null)
  const focusPanel = (panel: 'editor' | 'preview' | null) => {
    if (panel) returnFocus.current = document.activeElement as HTMLElement
    setFocus(panel)
    if (!panel) requestAnimationFrame(() => returnFocus.current?.focus())
  }
  const closeFiles = () => { setFilesOpen(false); requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>('[aria-controls="project-files"]')?.focus()) }
  const closeOutput = () => { setOutput(null); requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>(`[data-output="${output}"]`)?.focus()) }
  const [confirmReset, setConfirmReset] = useState(false)
  const nextIndex = milestoneIndex + 1 < project.milestones.length ? milestoneIndex + 1 : null
  const complete = milestoneState.phase === 'complete' || controller.isMilestoneComplete(milestone.challengeId)
  const checking = milestoneState.phase === 'checking'

  return (
    <div ref={root} data-layout={mode} style={{ height: bounds.height }} role={expanded ? 'dialog' : undefined} aria-modal={expanded ? true : undefined} aria-label={expanded ? `${project.title} expanded workspace` : undefined} onKeyDown={(event) => {
      if (event.key === 'Escape') {
        if (filesOpen) closeFiles()
        else if (output) closeOutput()
        else if (focus) focusPanel(null)
        else if (expanded) { setExpanded(false); requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>('.project-expand-workspace')?.focus()) }
        else return
        event.preventDefault()
        event.stopPropagation()
      }
      if (expanded && event.key === 'Tab') {
        const items = Array.from(root.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], select, input, [tabindex="0"], iframe') ?? []).filter((item) => item.getClientRects().length && getComputedStyle(item).visibility !== 'hidden' && item.tabIndex >= 0)
        const first = items[0], last = items.at(-1)
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
      }
    }} className={`workspace-page project-workspace-page show-${activePanel}${guideHidden ? ' guide-hidden' : ''}${previewHidden ? ' preview-hidden' : ''}${expanded ? ' is-expanded' : ''}${focus ? ` focus-${focus}` : ''}`}>
      <CompletionToast completion={milestoneState.phase === 'complete' ? milestoneState.completion : undefined} />
      <header className="project-header">
        <Link className="workspace-back" to="/projects">← Projects</Link>
        <div className="project-header__title">
          <h1>{project.title}</h1>
        </div>
        <div className="project-header__actions">
          <button type="button" className="text-button project-expand-workspace" onClick={() => setExpanded(!expanded)}>{expanded ? 'Exit expanded workspace' : 'Expand workspace'}</button>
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
        {focus ? <button type="button" onClick={() => focusPanel(null)}>Restore panels</button> : null}
      <div className="project-mobile-switch" role="tablist" aria-label="Workspace panels">
        {(['guide', 'code', 'preview'] as const).map((panel) => (
          <button key={panel} type="button" role="tab" data-panel={panel} id={`project-view-${panel}`} aria-controls={`project-pane-${panel}`} tabIndex={activePanel === panel ? 0 : -1} onKeyDown={projectTabKeys} aria-selected={activePanel === panel} className={activePanel === panel ? 'is-active' : undefined} onClick={() => { setMobilePanel(panel); setFocus(null) }}>
            {panel === 'guide' ? 'Guide' : panel === 'code' ? 'Code' : 'Preview'}
          </button>
        ))}
      </div>
      </div>
      <main
        className="project-workspace-layout"
        style={{ ['--guide-w' as string]: `${guide.size}px`, ['--files-w' as string]: `${files.size}px`, ['--preview-w' as string]: `${preview.size}px` }}
      >
        <div className="project-pane is-guide" id="project-pane-guide" role="tabpanel" aria-label="Guide"><ProjectGuidePanel controller={controller} onOpen={(path) => {
          controller.openPath(path)
          setMobilePanel('code')
          setFocus(null)
          requestAnimationFrame(() => document.querySelector<HTMLElement>('.project-editor-host .cm-content')?.focus())
        }} /></div>
        <Splitter label="Resize guide" resize={guide} min={240} max={460} />
        <section className="project-pane is-editor project-editor-column" aria-label="Code editor" id="project-pane-code" role="tabpanel">
          <div className="project-editor-toolbar">
            <button type="button" aria-expanded={filesOpen} aria-controls="project-files" onClick={() => filesOpen ? closeFiles() : setFilesOpen(true)}>{filesOpen ? 'Close files' : 'Files'}</button>
            <span className="project-editor-path" title={snapshot.activePath}>{snapshot.activePath}</span>
            <button type="button" onClick={() => focusPanel(focus === 'editor' ? null : 'editor')}>{focus === 'editor' ? 'Restore panels' : 'Expand editor'}</button>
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
            preview={controller.preview}
            status={controller.previewStatus}
            stale={controller.previewStale}
            expanded={focus === 'preview'}
            onExpand={() => focusPanel(focus === 'preview' ? null : 'preview')}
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
          <div id="project-output-results" tabIndex={0} aria-label="Submission results" hidden={output !== 'results'} className="project-results-body" style={{ height: consolePane.size }}><ProjectResults controller={controller} /></div>
          <div id="project-output-console" hidden={output !== 'console'}><ProjectConsole entries={controller.consoleEntries} height={consolePane.size} onClear={controller.clearConsole} /></div>
        </div>
          <div className="action-dock project-action-dock" aria-label="Project actions">
            <div className="project-output-actions">
              <button type="button" className={`text-button${failedCount || blocked || milestoneState.phase === 'feedback' ? ' has-failure' : ''}`} data-output="results" aria-controls="project-output-results" aria-expanded={output === 'results'} onClick={() => setOutput(output === 'results' ? null : 'results')}>Results{resultLabel ? ` · ${resultLabel}` : ''}</button>
              <button type="button" className="text-button" data-output="console" aria-controls="project-output-console" aria-expanded={output === 'console'} onClick={() => setOutput(output === 'console' ? null : 'console')}>Console ({controller.consoleEntries.length}){lastError ? ' · errors' : ''}</button>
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
