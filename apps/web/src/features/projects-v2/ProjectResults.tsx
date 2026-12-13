import type { ProjectWorkspaceController } from './useProjectWorkspaceController'

export function ProjectResults({ controller }: { controller: ProjectWorkspaceController }) {
  const { milestoneState } = controller
  if (milestoneState.phase === 'checking') return <p className="rail-quiet">Submitting your project…</p>
  if (milestoneState.outcomes.length === 0 && !milestoneState.teaching) {
    return <p className="rail-quiet">Use Run to try your app, then Submit when you are ready. Submitting checks your whole project.</p>
  }
  return (
    <section aria-label="Check results" className="ui-stack">
      <h3 className="project-guide__heading">Checks</h3>
      {milestoneState.outcomes.length > 0 && (
        <ul className="project-checks">
          {milestoneState.outcomes.map((outcome, index) => (
            <li key={index} className={outcome.passed ? 'is-passed' : 'is-failed'}>
              <span aria-hidden="true">{outcome.passed ? '✓' : '✗'}</span>
              <span>{outcome.label}</span>
              <span className="sr-only">{outcome.passed ? 'passed' : 'not yet'}</span>
            </li>
          ))}
        </ul>
      )}
      {milestoneState.teaching ? (
        <p className={`project-feedback is-${milestoneState.teaching.kind}`} role="status">{milestoneState.teaching.message}</p>
      ) : null}
    </section>
  )
}
