import { sfx } from '../../audio'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { getApiClient, useCommunityEntry, useProject, type CommunityEntrySummary } from '@code-trainer/sdk'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { useCompletionMap } from '../progress/useCompletionMap'
import { usePaneResize } from '../workspace/usePaneResize'
import { CompletionToast } from '../workspace/CompletionToast'
import type { PublicChallenge } from '../workspace/workspace.types'
import { useProjectLayout } from './useProjectLayout'
import { useDetachedPreview } from './useDetachedPreview'
import { projectTabKeys } from './projectTabKeys'
import { ProjectResults } from './ProjectResults'
import { ProjectConsole } from './ProjectConsole'
import { ProjectEditorSurface } from './ProjectEditorSurface'
import { ProjectEditorTabs } from './ProjectEditorTabs'
import { ProjectFileExplorer } from './ProjectFileExplorer'
import { ProjectGuidePanel } from './ProjectGuidePanel'
import { ProjectPreviewPane } from './ProjectPreviewPane'
import type { PublicProject } from './projectTypes'
import { useProjectWorkspaceController, type ProjectWorkspaceController } from './useProjectWorkspaceController'
import { CommunityComments } from '../community/CommunityComments'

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
        <ErrorState message="This project's checks could not be loaded." retry={() => challengeQueries.forEach((query) => void query.refetch())} />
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
  const { project, milestone, milestoneState, snapshot } = controller
  const guide = usePaneResize(440, 280, 720, 'x', { storageKey: 'project-guide' })
  const files = usePaneResize(260, 160, 340, 'x', { storageKey: 'project-files' })
  const preview = usePaneResize(380, 260, 900, 'x', { invert: true, storageKey: 'project-preview' })
  const consolePane = usePaneResize(240, 72, 360, 'y', { storageKey: 'project-console' })
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>('guide')
  const [output, setOutput] = useState<'results' | 'console' | null>(null)
  const [revealTarget, setRevealTarget] = useState<{ path: string; line: number; seq: number } | null>(null)
  const [selectedCommunityEntry, setSelectedCommunityEntry] = useState<CommunityEntrySummary | null>(null)
  const [activeCommunityPath, setActiveCommunityPath] = useState<string | null>(null)
  const communityDetail = useCommunityEntry(selectedCommunityEntry?.id)
  const communitySnapshot = communityDetail.data?.snapshot
  const communityFiles = communitySnapshot && 'files' in communitySnapshot ? communitySnapshot.files : null
  const communityEntryFile = communitySnapshot && 'entryFile' in communitySnapshot ? communitySnapshot.entryFile : null
  const communityFile = communityFiles?.find((file) => file.path === activeCommunityPath)
    ?? communityFiles?.find((file) => file.path === communityEntryFile)
    ?? communityFiles?.[0]
  const communityUsername = communityDetail.data?.author?.username ?? selectedCommunityEntry?.author?.username

  const selectCommunityEntry = (entry: CommunityEntrySummary) => {
    setSelectedCommunityEntry(entry)
    setActiveCommunityPath(null)
    setMobilePanel('code')
  }

  // Auto-refresh is always on.
  useEffect(() => {
    if (!controller.autoRun) controller.setAutoRun(true)
  }, [controller])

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
  }, [lastError, milestoneState.phase])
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
  const [inlinePreviewOpen, setInlinePreviewOpen] = useState(false)
  const detached = useDetachedPreview({
    projectId: project.id,
    projectTitle: project.title,
    active: previewMode === 'detached',
    preview: controller.preview,
    onMessage: controller.onPreviewMessage,
    onLoaded: controller.onPreviewLoaded,
    onClose: () => setPreviewMode('hidden'),
  })

  const handlePreviewButton = () => {
    if (previewMode === 'detached') {
      detached.focusWindow()
      return
    }
    if (inlinePreviewOpen) {
      setInlinePreviewOpen(false)
      return
    }
    const opened = detached.openWindow()
    if (opened) {
      setPreviewMode('detached')
    } else {
      setInlinePreviewOpen(true)
    }
  }

  const showInlinePreview = inlinePreviewOpen || (bounds.width < 700 && mobilePanel === 'preview')
  const previewHidden = !showInlinePreview
  const mode = bounds.width < 700 ? 'single' : bounds.width < Math.max(1200, guide.size + (previewHidden ? 0 : preview.size) + 460) ? 'split' : 'wide'
  const activePanel = mode === 'split' && mobilePanel === 'guide' ? 'code' : mobilePanel
  const closeFiles = () => { setFilesOpen(false); requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>('[aria-controls="project-files"]')?.focus()) }
  const closeOutput = () => { setOutput(null); requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>(`[data-output="${output}"]`)?.focus()) }
  const complete = milestoneState.phase === 'complete' && project.milestones.every((m) => controller.isMilestoneComplete(m.challengeId))
  const checking = milestoneState.phase === 'checking'

  return (
    <div
      ref={root}
      data-layout={mode}
      style={{ height: bounds.height }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          if (filesOpen) closeFiles()
          else if (output) closeOutput()
          else return
          event.preventDefault()
          event.stopPropagation()
        }
      }}
      className={`workspace-page project-workspace-page show-${activePanel}${previewHidden ? ' preview-hidden' : ''}`}
    >
      <CompletionToast completion={milestoneState.phase === 'complete' ? milestoneState.completion : undefined} />
      <header className="project-header">
        <div className="project-header__title">
          <h1>{project.title}</h1>
        </div>
        <div className="project-header__actions">
          <button
            type="button"
            className="secondary-button project-preview-button"
            onClick={handlePreviewButton}
          >
            {previewMode === 'detached' ? 'Reload Browser' : inlinePreviewOpen ? 'Hide Browser' : 'Open Browser'}
          </button>
        </div>
      </header>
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
            onSelectCommunityEntry={selectCommunityEntry}
            selectedCommunityEntryId={selectedCommunityEntry?.id}
          />
        </div>
        <Splitter label="Resize guide" resize={guide} min={280} max={720} />
        <section className="project-pane is-editor project-editor-column" aria-label="Code editor" id="project-pane-code" role="tabpanel">
          {selectedCommunityEntry ? (
            <>
              <header className="community-stage-toolbar">
                {communityUsername
                  ? <Link to={`/${communityUsername}`}>@{communityUsername}</Link>
                  : <span>Learner</span>}
                <button type="button" onClick={() => setSelectedCommunityEntry(null)}>Exit</button>
              </header>
              {communityDetail.isLoading ? <p className="community-stage-message" role="status">Loading solution…</p> : null}
              {communityDetail.isError ? (
                <div className="community-stage-message" role="alert">
                  <p>This solution could not be loaded.</p>
                  <button type="button" onClick={() => void communityDetail.refetch()}>Try again</button>
                </div>
              ) : null}
              {!communityDetail.isLoading && !communityDetail.isError && communityFile ? (
                <>
                  <div className="project-editor-tabs" role="tablist" aria-label="Shared project files">
                    {communityFiles?.map((file) => (
                      <div key={file.path} className={`project-editor-tab${file.path === communityFile.path ? ' is-active' : ''}`} title={file.path}>
                        <button
                          type="button"
                          role="tab"
                          aria-controls="project-source"
                          aria-selected={file.path === communityFile.path}
                          tabIndex={file.path === communityFile.path ? 0 : -1}
                          onKeyDown={projectTabKeys}
                          onClick={() => setActiveCommunityPath(file.path)}
                        >
                          {file.path}
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="editor-frame" role="tabpanel" id="project-source" aria-label={`Source for ${communityFile.path}`}>
                    <ProjectEditorSurface
                      key={`community-${selectedCommunityEntry.id}`}
                      path={communityFile.path}
                      source={communityFile.content}
                      externalVersion={0}
                      diagnostic={null}
                      onChange={() => {}}
                      onRun={() => {}}
                      onCheck={() => {}}
                      readOnly
                    />
                  </div>
                  <div className="community-stage-comments">
                    <CommunityComments
                      key={selectedCommunityEntry.id}
                      entryId={selectedCommunityEntry.id}
                      commentCount={communityDetail.data?.commentCount ?? selectedCommunityEntry.commentCount}
                      initiallyOpen
                    />
                  </div>
                </>
              ) : null}
              {!communityDetail.isLoading && !communityDetail.isError && !communityFile ? (
                <p className="community-stage-message" role="alert">This entry has no project files.</p>
              ) : null}
            </>
          ) : (
            <>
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
                  diagnostics={controller.diagnostics}
                  revealTarget={revealTarget}
                  onChange={controller.changeActiveFile}
                  onRun={() => { sfx.emit('project.run'); controller.run() }}
                  onCheck={() => { sfx.emit('project.submit'); void controller.check() }}
                />
              </div>
              {controller.diagnostic ? (
                <p className="project-diagnostic" role="status">
                  {snapshot.activePath}:{controller.diagnostic.line}:{controller.diagnostic.column} — {controller.diagnostic.message}
                </p>
              ) : null}
            </>
          )}
        </section>
        <Splitter label="Resize preview" resize={preview} min={260} max={900} />
        <div className="project-pane is-preview" id="project-pane-preview" role="tabpanel" aria-label="Preview">
          <ProjectPreviewPane
            projectTitle={project.title}
            preview={previewMode === 'detached' ? null : controller.preview}
            status={controller.previewStatus}
            stale={controller.previewStale}
            onMessage={controller.onPreviewMessage}
            onLoaded={controller.onPreviewLoaded}
          />
        </div>
      </main>
      {!selectedCommunityEntry ? <div className="project-bottom">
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
              onClick={() => { sfx.emit('project.run'); controller.run() }}
            >
              <span aria-hidden="true">▶</span> Run
            </button>
            <button
              type="button"
              className={`action-btn ${complete ? 'secondary-button' : 'primary-button'}`}
              title="Submit project checks (Ctrl+Shift+Enter / ⌘+Shift+Enter)"
              aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
              onClick={() => { sfx.emit('project.submit'); void controller.check() }}
              disabled={checking}
            >
              {checking ? 'Submitting…' : complete ? 'Submit again' : 'Submit'}
            </button>
          </div>
        </div>
      </div> : null}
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
