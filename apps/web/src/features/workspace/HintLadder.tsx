import type { WorkspaceViewState } from './workspace.types'

export function HintLadder({ state, onHint, onReveal }: {
  state: WorkspaceViewState
  onHint: () => void
  onReveal: () => void
}) {
  if (state.phase === 'complete') {
    return <p className="rail-empty">Hints are closed for this completed activity.</p>
  }

  const hintLevel = state.hintLevel
  const canReveal = hintLevel >= 3
  const showMessage = Boolean(state.teaching?.message) && (state.teaching?.kind === 'hint' || hintLevel > 0)
  const nextLabel = hintLevel === 0 ? 'Show hint' : 'Next hint'

  return (
    <div className="hint-panel ui-stack">
      {hintLevel === 0 && !showMessage && (
        <p className="rail-quiet">Hints stay hidden until you ask.</p>
      )}

      {showMessage && (
        <div className="hint-output-box ui-stack" aria-live="polite">
          <p>{state.teaching!.message}</p>
        </div>
      )}

      <div className="hint-actions ui-cluster">
        {hintLevel < 3 && (
          <button type="button" className="text-button" onClick={onHint}>
            {nextLabel}
          </button>
        )}
        {canReveal && (
          <button type="button" className="text-button danger-text" onClick={onReveal}>
            Show the answer
          </button>
        )}
      </div>
    </div>
  )
}
