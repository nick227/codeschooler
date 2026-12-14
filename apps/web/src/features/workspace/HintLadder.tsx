import { memo, useMemo, useState } from 'react'
import { InlineCodeText } from '../../components/InlineCodeText'
import {
  MAX_GUIDED_HINT_LEVEL,
  SOLUTION_HINT_LEVEL,
  parseHintSegments,
  stageLabel,
} from '../../utils/hintFormatting'
import type { RevealedHint, WorkspaceViewState } from './workspace.types'

const HintCard = memo(function HintCard({ hint }: { hint: RevealedHint }) {
  const segments = useMemo(
    () => parseHintSegments(hint.level, hint.message),
    [hint.level, hint.message],
  )
  const isSolution = hint.level === SOLUTION_HINT_LEVEL

  return (
    <li className={`hint-output-box ui-stack ${isSolution ? 'is-solution' : ''}`}>
      <p className="hint-card__label">{stageLabel(hint.level)}</p>
      <div className="hint-card__body ui-stack">
        {segments.map((segment, index) =>
          segment.kind === 'code' ? (
            <pre key={index} className="hint-code-block" tabIndex={0} aria-label="Example code">
              <code>{segment.code}</code>
            </pre>
          ) : (
            <p key={index}>
              <InlineCodeText text={segment.text} />
            </p>
          ),
        )}
      </div>
    </li>
  )
})

export function HintLadder({ state, onHint, onReveal }: {
  state: WorkspaceViewState
  onHint: () => void
  onReveal: () => void
}) {
  const [confirmReveal, setConfirmReveal] = useState(false)
  const isComplete = state.phase === 'complete'
  const hints = state.hints
  const hintLevel = state.hintLevel
  const nextLabel = hintLevel === 0 ? 'Show first hint' : 'Next hint'
  const canRequestHint = hintLevel < MAX_GUIDED_HINT_LEVEL
  const canRevealSolution = hintLevel >= MAX_GUIDED_HINT_LEVEL && hintLevel < SOLUTION_HINT_LEVEL

  return (
    <div className="hint-panel ui-stack">
      {hints.length === 0 && !isComplete && (
        <p className="rail-quiet">
          Hints build step by step — from understanding the problem, to choosing an approach, to an explained solution.
        </p>
      )}

      {hints.length > 0 && (
        <ol className="hint-list" aria-live="polite" aria-label="Revealed hints">
          {hints.map((hint) => (
            <HintCard key={hint.level} hint={hint} />
          ))}
        </ol>
      )}

      {!isComplete && state.hintError && (
        <p className="hint-error" role="alert">
          {state.hintError}
        </p>
      )}

      {isComplete && hints.length === 0 && (
        <p className="rail-empty">Activity complete — you solved this without hints.</p>
      )}
      {isComplete && hints.length > 0 && (
        <p className="rail-quiet">Activity complete — no further hints needed.</p>
      )}

      {!isComplete && (
        <div className="hint-actions ui-stack">
          {canRequestHint && (
            <div className="ui-cluster">
              <button
                type="button"
                className="text-button"
                disabled={state.hintPending}
                onClick={onHint}
              >
                {nextLabel}
              </button>
            </div>
          )}

          {canRevealSolution && !confirmReveal && (
            <div className="ui-cluster">
              <button
                type="button"
                className="text-button danger-text"
                disabled={state.hintPending}
                onClick={() => setConfirmReveal(true)}
              >
                Show worked solution
              </button>
            </div>
          )}

          {canRevealSolution && confirmReveal && (
            <div className="hint-confirm ui-stack" role="region" aria-label="Confirm worked solution reveal">
              <p className="rail-quiet">
                Showing the worked solution ends eligibility for a no-solution award on this attempt. You can still complete the challenge.
              </p>
              <div className="ui-cluster">
                <button
                  type="button"
                  className="text-button danger-text"
                  disabled={state.hintPending}
                  onClick={() => {
                    setConfirmReveal(false)
                    onReveal()
                  }}
                >
                  Show solution
                </button>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setConfirmReveal(false)}
                >
                  Not yet
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
