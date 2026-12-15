import { TestResultsList } from '../workspace/TestResultsList'
import type { ProjectWorkspaceController } from './useProjectWorkspaceController'

export function ProjectResults({ controller, onOpen }: { controller: ProjectWorkspaceController; onOpen?: (path: string, line?: number) => void }) {
  const { milestoneState, projectChecks, milestone, diagnostic, snapshot } = controller
  if (milestoneState.phase === 'checking') return <p className="rail-quiet">Submitting your project…</p>
  if (milestoneState.evaluationStatus === 'idle' && !milestoneState.teaching) {
    return <p className="rail-quiet">Use Run to try your app, then Submit when you are ready. Submitting checks your whole project.</p>
  }
  const hasFailure = milestoneState.outcomes.some((outcome) => outcome.status !== 'passed')
  const focusPath = milestone.focusPaths[0]
  return (
    <section aria-label="Check results" className="ui-stack">
      {projectChecks.length > 0 && (
        <TestResultsList
          checks={projectChecks}
          outcomes={milestoneState.outcomes}
          evaluationStatus={milestoneState.evaluationStatus}
          evaluationSeq={milestoneState.evaluationSeq}
          isStale={milestoneState.isStale}
          variant="light"
          listClassName="project-checks"
          blockedError={milestoneState.blockedError}
        />
      )}
      {milestoneState.teaching ? (
        <p className={`project-feedback is-${milestoneState.teaching.kind}`} role="status">{milestoneState.teaching.message}</p>
      ) : null}
      {onOpen && diagnostic ? (
        <p className="project-results-jump">
          <button type="button" className="text-button" onClick={() => onOpen(snapshot.activePath, diagnostic.line)}>
            Jump to {snapshot.activePath}:{diagnostic.line}
          </button>
        </p>
      ) : onOpen && hasFailure && focusPath ? (
        <p className="project-results-jump">
          <button type="button" className="text-button" onClick={() => onOpen(focusPath)}>
            Open {focusPath}
          </button>
        </p>
      ) : null}
    </section>
  )
}
