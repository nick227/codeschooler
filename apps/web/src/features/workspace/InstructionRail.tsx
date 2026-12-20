import { ProblemStatement } from '../../components/code'
import { SolutionPanel } from './SolutionPanel'
import { HintLadder } from './HintLadder'
import { SkillsReference } from './SkillsReference'
import { CommunityPanel } from '../community/CommunityPanel'
import type { PublicChallenge, WorkspaceViewState } from './workspace.types'
import type { CommunityEntrySummary } from '@code-trainer/sdk'

import type { WorkspaceGuideTab } from './WorkspaceTabs'
import { WorkspaceHintsPanel } from './WorkspaceHintsPanel'

export type RailTab = WorkspaceGuideTab

const EMPTY_SKILLS: string[] = []

export function InstructionRail({ challenge, state, onHint, onReveal, tab, onLoad, onSelectCommunityEntry, selectedCommunityEntryId }: {
  challenge: PublicChallenge
  state: WorkspaceViewState
  onHint: () => void
  onReveal: () => void
  tab: RailTab
  onLoad: (source: string) => void
  onSelectCommunityEntry: (entry: CommunityEntrySummary) => void
  selectedCommunityEntryId?: string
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
          <WorkspaceHintsPanel reference={
            <SkillsReference references={challenge.references} skills={challenge.skills ?? EMPTY_SKILLS} headingLevel={3} />
          }>
            <HintLadder state={state} onHint={onHint} />
          </WorkspaceHintsPanel>
        )}
        {tab === 'solution' && (
          <SolutionPanel
            message={state.hints.find((hint) => hint.level === 4)?.message}
            examples={challenge.examples}
            pending={state.hintPending}
            error={state.hintError}
            onRetry={onReveal}
            onLoad={onLoad}
          />
        )}
        {tab === 'community' && (
          <CommunityPanel
            challengeId={challenge.id}
            onSelectEntry={onSelectCommunityEntry}
            selectedEntryId={selectedCommunityEntryId}
          />
        )}
      </div>
    </aside>
  )
}
