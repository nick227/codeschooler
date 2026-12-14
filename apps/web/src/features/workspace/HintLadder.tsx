import { memo, useMemo } from 'react'
import { CodeBlock, RichText } from '../../components/code'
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
  return <div className="hint-panel ui-stack">
    <p className="rail-quiet">Hints support your own approach. For the complete implementation and explanation, open Solution.</p>
    {hints.length > 0 && <ol className="hint-list" aria-live="polite" aria-label="Revealed hints">{hints.map((hint) => <HintCard key={hint.level} hint={hint} />)}</ol>}
    {state.hintError && <p className="hint-error" role="alert">{state.hintError}</p>}
    {Math.max(0, ...hints.map((hint) => hint.level)) < MAX_GUIDED_HINT_LEVEL && <button type="button" className="text-button" disabled={state.hintPending} onClick={onHint}>{hints.length ? 'Next hint' : 'Show first hint'}</button>}
  </div>
}
