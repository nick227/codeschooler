import { useRef, useState } from 'react'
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
  returnToOverride,
}: {
  challenge: PublicChallenge
  trackId: string
  sectionId: string
  backLabel?: string
  sectionTitle?: string
  position?: string
  continueTo?: string
  returnToOverride?: string
}) {
  const editor = useRef<EditorHandle>(null)
  const controller = useWorkspaceController(challenge)
  const { state } = controller
  const returnTo = returnToOverride ?? `/learn/${trackId}/${sectionId}`
  const rail = usePaneResize(340, 260, 480, 'x')
  const dock = usePaneResize(310, 140, 520, 'y', { storageKey: 'workspace-diagnostics-dock' })
  const [dockCollapsed, setDockCollapsed] = useState(false)

  const reveal = () => {
    if (window.confirm('Showing the answer ends eligibility for a no-solution award on this attempt. You can still complete the challenge.')) {
      void controller.requestHint(true)
    }
  }

  const invalidDiagnostic = state.observation.state === 'invalid' ? state.observation.diagnostic : undefined

  return (
    <div className="workspace-page">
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
      <main
        className="workspace-layout"
        style={{ gridTemplateColumns: `${rail.size}px 6px minmax(0, 1fr)` }}
      >
        <InstructionRail
          challenge={challenge}
          state={state}
          onHint={() => void controller.requestHint()}
          onReveal={reveal}
        />
        <div
          className="workspace-splitter"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize instructions"
          onPointerDown={rail.onPointerDown}
        />
        <section className="code-column" aria-label="Coding workspace">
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
