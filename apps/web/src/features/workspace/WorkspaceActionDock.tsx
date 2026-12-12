import { Link } from 'react-router-dom'
import { submitEligible } from './attemptLifecycle'
import type { WorkspaceViewState } from './workspace.types'

export function WorkspaceActionDock({ state, freshRun, allPassed, runRequired, continueTo, onRun, onCheck }: {
  state: WorkspaceViewState
  freshRun: boolean
  allPassed: boolean
  runRequired: boolean
  continueTo: string
  onRun: () => void
  onCheck: () => void
}) {
  const running = state.phase === 'running'
  const checking = state.phase === 'checking'
  const isComplete = state.phase === 'complete'
  const submitPrimary = submitEligible({ allPassed, freshRun, runRequired })

  return (
    <div className="action-dock" aria-label="Workspace actions">
      <div className="recovery-actions">
        <span
          key={state.saveStatus}
          className={`save-state ${state.saveStatus === 'error' ? 'save-error' : ''} ${state.saveStatus !== 'idle' ? 'save-pulse' : ''}`}
          aria-live="polite"
        >
          {state.saveStatus === 'saved' ? 'Saved on this device' : state.saveStatus === 'error' ? 'Couldn’t save locally' : ''}
        </span>
      </div>
      <div className="primary-actions">
        <button
          type="button"
          className={`action-btn ${submitPrimary ? 'secondary-button' : 'primary-button'}`}
          onClick={onRun}
          disabled={running || checking || isComplete}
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
            className={`action-btn ${submitPrimary ? 'primary-button' : 'secondary-button'}`}
            onClick={onCheck}
            disabled={running || checking}
            title="Submit (Ctrl or Command + Shift + Enter)"
          >
            {checking ? 'Submitting…' : 'Submit'}
          </button>
        )}
        {isComplete ? (
          <Link
            id="next-challenge-btn"
            className="primary-button next-btn action-btn"
            to={continueTo}
            aria-label="Continue to next lesson"
          >
            Next <span aria-hidden="true">→</span>
          </Link>
        ) : (
          <button
            id="next-challenge-btn"
            type="button"
            className="primary-button next-btn action-btn"
            disabled
            title="Complete this challenge to continue"
            aria-label="Next challenge — complete this challenge first"
          >
            Next <span aria-hidden="true">→</span>
          </button>
        )}
      </div>
    </div>
  )
}
