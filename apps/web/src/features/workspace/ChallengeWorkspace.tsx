import { useRef } from 'react'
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
  const dock = usePaneResize(190, 120, 360, 'y')
  const dockCollapsed = dock.size <= 128

  const reveal = () => {
    if (window.confirm('Showing the answer ends eligibility for a no-solution award on this attempt. You can still complete the challenge.')) {
      void controller.requestHint(true)
    }
  }

  const showDiagnosticBanner = state.phase === 'feedback' && state.teaching?.kind === 'diagnostic'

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
          <div className="editor-frame">
            {showDiagnosticBanner && (
              <div className="editor-diagnostic-banner" role="status" aria-live="polite">
                {state.teaching!.message}
              </div>
            )}
            <EditorSurface
              ref={editor}
              source={state.source}
              diagnostic={state.observation.state === 'invalid' ? state.observation.diagnostic : undefined}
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
          />
          <DiagnosticsDock
            challenge={challenge}
            state={state}
            confirmed={controller.freshRun}
            height={dock.size}
            collapsed={dockCollapsed}
            onToggleCollapse={() => dock.setSize(dockCollapsed ? 190 : 120)}
          />
          <MobileCodingRow onInsert={(value) => editor.current?.insert(value)} />
          {challenge.evidence?.role === 'transfer' && state.phase !== 'complete' && (
            <div className="transfer-exit">
              <button
                className="text-button danger-text"
                onClick={() => {
                  if (window.confirm('End this transfer attempt and record that you did not complete it?')) {
                    controller.endTransferAttempt()
                  }
                }}
              >
                I'm stuck · end attempt
              </button>
            </div>
          )}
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
