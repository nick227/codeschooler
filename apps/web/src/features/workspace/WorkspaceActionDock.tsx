import { useNavigate } from 'react-router-dom'
import { sfx } from '../../audio'
import type { WorkspaceViewState } from './workspace.types'

export function WorkspaceActionDock({ state, continueTo, onRun, onCheck }: {
  state: WorkspaceViewState
  freshRun?: boolean
  allPassed?: boolean
  runRequired?: boolean
  continueTo: string
  onRun: () => void
  onCheck: () => void
}) {
  const navigate = useNavigate()
  const running = state.phase === 'running'
  const checking = state.phase === 'checking'
  const isComplete = state.phase === 'complete'

  return (
    <div className="action-dock" aria-label="Workspace actions">
      <div className="recovery-actions">
      </div>
      <div className="primary-actions">
        <button
          type="button"
          className="action-btn secondary-button"
          onClick={() => { sfx.emit('challenge.run'); onRun() }}
          disabled={running || checking}
          title="Run (Ctrl or Command + Enter)"
        >
          <span aria-hidden="true">▶</span> {running ? 'Running…' : 'Run'}
        </button>
        {isComplete ? (
          <button type="button" className="action-btn secondary-button" disabled aria-label="Submitted">
            Submitted
          </button>
        ) : (
          <button
            type="button"
            className="action-btn primary-button"
            onClick={() => { sfx.emit('challenge.submit'); onCheck() }}
            disabled={running || checking}
            title="Submit (Ctrl or Command + Shift + Enter)"
          >
            {checking ? 'Submitting…' : 'Submit'}
          </button>
        )}
        <button
          type="button"
          className="action-btn primary-button next-btn"
          disabled={!isComplete}
          onClick={() => {
            if (!isComplete) return
            sfx.emit(continueTo.endsWith('/complete') ? 'module.completed' : 'challenge.next')
            navigate(continueTo)
          }}
        >
          Next <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  )
}
