import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { WorkspaceTabs } from './WorkspaceTabs'
import type { RailTab } from './InstructionRail'
import { CompletionToast } from './CompletionToast'
import { DiagnosticsDock } from './DiagnosticsDock'
import { EditorSurface, type EditorHandle } from './EditorSurface'
import { InstructionRail } from './InstructionRail'
import { MobileCodingRow } from './MobileCodingRow'
import { usePaneResize } from './usePaneResize'
import { useWorkspaceController } from './useWorkspaceController'
import { WorkspaceActionDock } from './WorkspaceActionDock'
import { WorkspaceHeader } from './WorkspaceHeader'
import type { PublicChallenge } from './workspace.types'

function guidanceLabel(guidance: PublicChallenge['guidance']): string {
  if (guidance === 'independent') return 'Independent'
  if (guidance === 'supported') return 'Supported'
  return 'Guided'
}

export function ChallengeWorkspace({
  challenge,
  trackId,
  sectionId,
  backLabel = 'Learn',
  sectionTitle,
  position,
  continueTo,
  previousTo,
  returnToOverride,
}: {
  challenge: PublicChallenge
  trackId: string
  sectionId: string
  backLabel?: string
  sectionTitle?: string
  position?: string
  continueTo?: string
  previousTo?: string
  returnToOverride?: string
}) {
  const editor = useRef<EditorHandle>(null)
  const controller = useWorkspaceController(challenge)
  const { state } = controller
  const returnTo = returnToOverride ?? `/learn/${trackId}/${sectionId}`
  const rail = usePaneResize(600, 300, 1100, 'x', { storageKey: 'learn-instructions' })
  const dock = usePaneResize(310, 140, 520, 'y', { storageKey: 'workspace-diagnostics-dock' })
  const [dockCollapsed, setDockCollapsed] = useState(true)
  const [tab, setTab] = useState<RailTab>('problem')
  const [readingTab, setReadingTab] = useState<RailTab>('problem')
  const selectTab = (next: RailTab) => {
    setTab(next)
    if (next !== 'code') setReadingTab(next)
    if (next === 'solution') void controller.requestHint(true)
  }


  useEffect(() => {
    if (tab === 'solution' && !state.hintPending && !state.hintError && !state.hints.some((hint) => hint.level === 4)) void controller.requestHint(true)
  }, [tab, state.hintPending, state.hintError, state.hints, controller.requestHint])

  const invalidDiagnostic = state.observation.state === 'invalid' ? state.observation.diagnostic : undefined

  return (
    <div className={`workspace-page learn-workspace show-${tab}`}>
      <CompletionToast completion={state.phase === 'complete' ? state.completion : undefined} />
      <WorkspaceHeader
        title={challenge.title}
        returnTo={returnTo}
        backLabel={backLabel}
        sectionTitle={sectionTitle}
        position={position}
        language={challenge.language}
        guidance={guidanceLabel(challenge.guidance)}
      />
      <nav className="workspace-pagination" aria-label="Challenge navigation">
        {previousTo ? <Link to={previousTo}>← Previous</Link> : <span />}
        <Link to={continueTo ?? returnTo}>Next →</Link>
      </nav>
      <WorkspaceTabs id="learn" label="Learning surfaces" selected={tab} onSelect={selectTab} tabs={[
        { id: 'problem', label: 'Problem' }, { id: 'hints', label: 'Hints' },
        { id: 'solution', label: 'Solution' }, { id: 'reference', label: 'Reference' },
        { id: 'code', label: 'Code', className: 'workspace-code-tab' },
      ]} />
      <main
        className="workspace-layout"
        style={{ gridTemplateColumns: `minmax(300px, min(${rail.size}px, 55%)) 6px minmax(0, 1fr)` }}
      >
        <InstructionRail
          challenge={challenge}
          tab={tab === 'code' ? readingTab : tab}
          onLoad={(source) => { controller.changeSource(source); setTab('code') }}
          state={state}
          onHint={() => void controller.requestHint()}
          onReveal={() => void controller.requestHint(true)}
        />
        <div
          className="workspace-splitter"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize instructions"
          onPointerDown={rail.onPointerDown}
          onKeyDown={rail.onKeyDown}
          tabIndex={0}
          aria-valuemin={300}
          aria-valuemax={1100}
          aria-valuenow={rail.size}
        />
        <section className="code-column" id="learn-panel-code" aria-label="Coding workspace">
          <div className="file-tabbar">
            <span className="file-tab"><i aria-hidden="true">JS</i> main.js</span>
            <span className="editor-language">JavaScript</span>
          </div>
          {invalidDiagnostic && (
            <div className="editor-diagnostic-strip" role="status" aria-live="polite">
              <strong>Line {invalidDiagnostic.line}, col {invalidDiagnostic.column}:</strong> {invalidDiagnostic.message}
            </div>
          )}
          <div className="editor-frame">
            <EditorSurface
              ref={editor}
              source={state.source}
              diagnostic={invalidDiagnostic}
              onChange={controller.changeSource}
              onRun={() => void controller.run()}
              onCheck={() => void controller.check()}
            />
          </div>
          <div
            className="workspace-splitter is-horizontal"
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize output panel"
            onPointerDown={dock.onPointerDown}
            onKeyDown={dock.onKeyDown}
            tabIndex={0}
          />
          <DiagnosticsDock
            challenge={challenge}
            state={state}
            isStale={controller.isStale}
            height={dock.size}
            collapsed={dockCollapsed}
            onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
            onExpand={() => setDockCollapsed(false)}
          />
          <MobileCodingRow onInsert={(value) => editor.current?.insert(value)} />
          <WorkspaceActionDock
            state={state}
            freshRun={controller.freshRun}
            allPassed={controller.allPassed}
            runRequired={controller.runRequired}
            continueTo={continueTo ?? returnTo}
            onRun={() => void controller.run()}
            onCheck={() => void controller.check()}
          />
        </section>
      </main>
    </div>
  )
}
