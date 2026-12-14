import { ProblemStatement } from '../../components/code'
import { SolutionPanel } from './SolutionPanel'
import { HintLadder } from './HintLadder'
import { SkillsReference } from './SkillsReference'
import type { PublicChallenge, WorkspaceViewState } from './workspace.types'

export type RailTab = 'problem' | 'hints' | 'solution' | 'reference' | 'code'

const EMPTY_SKILLS: string[] = []

export function InstructionRail({ challenge, state, onHint, onReveal, tab, onLoad }: {
  challenge: PublicChallenge
  state: WorkspaceViewState
  onHint: () => void
  onReveal: () => void
  tab: RailTab
  onLoad: (source: string) => void
}) {
  return (
    <aside className="instruction-rail" aria-label="Activity guide">
      <div className="rail-panel" role="tabpanel" id={`learn-panel-${tab}`} aria-labelledby={`learn-tab-${tab}`}>
        {tab === 'problem' && (
          <div className="problem-panel ui-stack">
            <ProblemStatement
              className="problem-instruction"
              instruction={challenge.instruction}
              examples={challenge.examples}
            />
          </div>
        )}
        {tab === 'hints' && (
          <HintLadder state={state} onHint={onHint} />
        )}
        {tab === 'solution' && <><SolutionPanel message={state.hints.find((hint) => hint.level === 4)?.message} pending={state.hintPending} error={state.hintError} onRetry={onReveal} onLoad={onLoad} />{challenge.examples?.length ? <section className="solution-examples"><h3>Worked examples</h3><ProblemStatement instruction="Follow the inputs through the implementation above." examples={challenge.examples} /></section> : null}</>}
        {tab === 'reference' && (
          <SkillsReference references={challenge.references} skills={challenge.skills ?? EMPTY_SKILLS} />
        )}
      </div>
    </aside>
  )
}
