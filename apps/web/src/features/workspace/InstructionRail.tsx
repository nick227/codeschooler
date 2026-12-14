import { useState } from 'react'
import { ProblemStatement } from '../../components/code'
import { HintLadder } from './HintLadder'
import { SkillsReference } from './SkillsReference'
import type { PublicChallenge, WorkspaceViewState } from './workspace.types'

type RailTab = 'problem' | 'hints' | 'reference'

const EMPTY_SKILLS: string[] = []

export function InstructionRail({ challenge, state, onHint, onReveal }: {
  challenge: PublicChallenge
  state: WorkspaceViewState
  onHint: () => void
  onReveal: () => void
}) {
  const [tab, setTab] = useState<RailTab>('problem')
  const tabs: Array<{ id: RailTab; label: string }> = [
    { id: 'problem', label: 'Problem' },
    { id: 'hints', label: 'Hints' },
    { id: 'reference', label: 'Reference' },
  ]

  return (
    <aside className="instruction-rail" aria-label="Activity guide">
      <div className="rail-tabs" role="tablist" aria-label="Guide sections">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`rail-tab ${tab === item.id ? 'is-active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="rail-panel" role="tabpanel">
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
          <HintLadder state={state} onHint={onHint} onReveal={onReveal} />
        )}
        {tab === 'reference' && (
          <SkillsReference references={challenge.references} skills={challenge.skills ?? EMPTY_SKILLS} />
        )}
      </div>
    </aside>
  )
}
