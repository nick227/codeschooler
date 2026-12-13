import { Fragment, useState } from 'react'
import { projectTabKeys } from './projectTabKeys'
import type { ProjectWorkspaceController } from './useProjectWorkspaceController'

type GuideTab = 'milestone' | 'hints' | 'overview'

/** Preserve authored prose; make exact existing VFS references actionable. */
export function RichText({ text, paths = [], onOpen }: { text: string; paths?: string[]; onOpen?: (path: string) => void }) {
  return <>{text.split(/(`[^`]+`)/g).map((part, index) => {
    if (!part.startsWith('`') || !part.endsWith('`') || part.length < 3) return <Fragment key={index}>{part}</Fragment>
    const label = part.slice(1, -1)
    const path = label.startsWith('/') ? label : `/${label}`
    return paths.includes(path) && onOpen
      ? <button key={index} type="button" className="project-inline-file" onClick={() => onOpen(path)} title={`Open ${path}`}><code>{label}</code></button>
      : <code key={index}>{label}</code>
  })}</>
}

export function ProjectGuidePanel({ controller, onOpen }: { controller: ProjectWorkspaceController; onOpen: (path: string) => void }) {
  const [tab, setTab] = useState<GuideTab>('milestone')
  const { project, milestone, milestoneState, challenge } = controller
  const application = project.application!
  const completedCount = project.milestones.filter((item) => controller.isMilestoneComplete(item.challengeId)).length

  return (
    <aside className="project-guide" aria-label="Project guide">
      <h2 className="project-guide__title">{milestone.title}</h2>
      <div className="rail-tabs" role="tablist" aria-label="Guide sections">
        {([['milestone', 'Milestone'], ['hints', 'Hints & solution'], ['overview', 'Project']] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" id={`project-guide-tab-${id}`} aria-controls={`project-guide-panel-${id}`} tabIndex={tab === id ? 0 : -1} onKeyDown={projectTabKeys} aria-selected={tab === id} className={`rail-tab ${tab === id ? 'is-active' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      <div className="project-guide__panel" role="tabpanel" id={`project-guide-panel-${tab}`} aria-labelledby={`project-guide-tab-${tab}`}>
        {tab === 'milestone' && (
          <div className="ui-stack">
            {challenge ? <p className="problem-instruction"><RichText text={challenge.instruction} paths={controller.filePaths} onOpen={onOpen} /></p> : null}
            {milestone.focusPaths.length > 0 && (
              <section aria-label="Files for this milestone">
                <h3 className="project-guide__heading">Files to work on</h3>
                <div className="project-focus-files">
                  {milestone.focusPaths.map((path) => (
                    <button key={path} type="button" className="project-focus-file" disabled={!controller.filePaths.includes(path)} onClick={() => onOpen(path)}>{path}{!controller.filePaths.includes(path) ? ' (unavailable)' : ''}</button>
                  ))}
                </div>
              </section>
            )}
            {milestone.requirements.length > 0 && (
              <section aria-label="Requirements">
                <h3 className="project-guide__heading">Requirements</h3>
                <ul className="project-requirements">
                  {milestone.requirements.map((requirement) => <li key={requirement}><RichText text={requirement} paths={controller.filePaths} onOpen={onOpen} /></li>)}
                </ul>
              </section>
            )}
            <CheckResults controller={controller} />
          </div>
        )}
        {tab === 'hints' && <ProjectHints key={milestone.id} controller={controller} onOpen={onOpen} />}
        {tab === 'overview' && (
          <div className="ui-stack">
            <h2 className="project-guide__title">{project.title}</h2>
            <p className="problem-instruction">{project.description}</p>
            {application.outcomes.length > 0 && (
              <section aria-label="What you will build">
                <h3 className="project-guide__heading">What you will build</h3>
                <ul className="project-requirements">
                  {application.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}
                </ul>
              </section>
            )}
            <p className="project-guide__meta">{application.technologies.join(' · ')} · {application.difficulty}</p>
            {application.runtime.virtualApi && (
              <p className="project-guide__note">
                Files under <code>/server/</code> run in your browser through a simulated HTTP layer
                (<code>virtual:server</code>). It behaves like a small Express-style API, but it is not
                Node.js: there is no real network, database or file system, and data resets when the
                preview reloads.
              </p>
            )}
            <p className="project-guide__note">
              Your files are kept across milestones. Each check runs your whole project, so later
              milestones build on the code you already wrote.
            </p>
          </div>
        )}
      </div>
      {milestoneState.phase === 'complete' && completedCount === project.milestones.length ? (
        <div className="project-guide__done" role="status">
          <strong>Project complete.</strong> Every milestone passes. Keep experimenting in the preview or start another project.
        </div>
      ) : null}
    </aside>
  )
}

function CheckResults({ controller }: { controller: ProjectWorkspaceController }) {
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

function ProjectHints({ controller, onOpen }: { controller: ProjectWorkspaceController; onOpen: (path: string) => void }) {
  const { milestoneState } = controller
  const [confirmReveal, setConfirmReveal] = useState(false)
  const level = milestoneState.hintLevel
  return (
    <div className="ui-stack">
      <p className="rail-quiet">
        Hints go from understanding the goal, to an approach, to the exact change, and finally a
        complete worked solution with an explanation.
      </p>
      {milestoneState.hints.map((hint) => (
        <div key={hint.level} className={`hint-output-box project-hint is-level-${hint.level}`}>
          <p className="project-hint__label">{hint.level === 4 ? 'Worked solution' : `Hint ${hint.level}`}</p>
          {hint.level === 4 ? <pre className="project-hint__solution">{hint.message.replace(/^Worked solution\n\n/, '')}</pre> : <p><RichText text={hint.message} paths={controller.filePaths} onOpen={onOpen} /></p>}
        </div>
      ))}
      {milestoneState.teaching?.key === 'hint.offline' ? <p className="project-feedback is-hint">{milestoneState.teaching.message}</p> : null}
      <div className="hint-actions ui-cluster">
        {level < 3 && (
          <button type="button" className="text-button" onClick={() => void controller.requestHint()}>
            {level === 0 ? 'Show first hint' : 'Next hint'}
          </button>
        )}
        {level >= 3 && level < 4 && !confirmReveal && (
          <button type="button" className="text-button danger-text" onClick={() => setConfirmReveal(true)}>Show worked solution</button>
        )}
        {confirmReveal && level < 4 && (
          <span className="ui-cluster">
            <span>Show the full solution for this milestone?</span>
            <button type="button" className="text-button danger-text" onClick={() => { setConfirmReveal(false); void controller.requestHint(true) }}>Show it</button>
            <button type="button" className="text-button" onClick={() => setConfirmReveal(false)}>Not yet</button>
          </span>
        )}
      </div>
    </div>
  )
}
