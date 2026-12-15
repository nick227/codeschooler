import { memo, useMemo } from 'react'
import { CodeBlock, RichText } from '../../components/code'
import {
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
            <CodeBlock key={index} className="hint-code-block" source={segment.code} language={segment.language ?? 'javascript'} />
          ) : (
            <div key={index} className="hint-card__text">
              <RichText text={segment.text} />
            </div>
          ),
        )}
      </div>
    </li>
  )
})

export function HintLadder({ state, onHint }: {
  state: WorkspaceViewState
  onHint: () => void
}) {
  const hints = state.hints.filter((hint) => hint.level < SOLUTION_HINT_LEVEL)
  return (
    <div className="hint-panel ui-stack">
      {hints.length > 0 && (
        <ol className="hint-list" aria-live="polite" aria-label="Hints">
          {hints.map((hint) => <HintCard key={hint.level} hint={hint} />)}
        </ol>
      )}
      {hints.length === 0 && state.hintPending && (
        <p className="rail-quiet" role="status">Loading hints…</p>
      )}
      {hints.length === 0 && !state.hintPending && !state.hintError && state.phase === 'complete' && (
        <p className="rail-empty">No hints were used for this challenge.</p>
      )}
      {state.hintError && (
        <>
          <p className="hint-error" role="alert">{state.hintError}</p>
          <button type="button" className="text-button" disabled={state.hintPending} onClick={onHint}>Retry</button>
        </>
      )}
    </div>
  )
}
