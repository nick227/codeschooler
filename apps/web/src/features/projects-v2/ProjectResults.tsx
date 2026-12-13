import { TestResultsList } from '../workspace/TestResultsList'
import type { ProjectWorkspaceController } from './useProjectWorkspaceController'

export function ProjectResults({ controller }: { controller: ProjectWorkspaceController }) {
  const { milestoneState, challenge } = controller
  if (milestoneState.phase === 'checking') return <p className="rail-quiet">Submitting your project…</p>
  if (milestoneState.evaluationStatus === 'idle' && !milestoneState.teaching) {
    return <p className="rail-quiet">Use Run to try your app, then Submit when you are ready. Submitting checks your whole project.</p>
  }
  return (
    <section aria-label="Check results" className="ui-stack">
      {challenge && (
        <TestResultsList
          checks={challenge.checks}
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
    </section>
  )
}
