import type { ProjectWorkspaceController } from './useProjectWorkspaceController'

export function ProjectMilestones({ controller }: { controller: ProjectWorkspaceController }) {
  const { project, milestoneIndex } = controller
  return (
    <nav className="project-milestones" aria-label="Milestones">
      <label className="project-milestone-picker">
        <span>Milestone {milestoneIndex + 1} of {project.milestones.length}</span>
        <select aria-label="Choose milestone" value={milestoneIndex} onChange={(event) => controller.selectMilestone(Number(event.target.value))}>
          {project.milestones.map((item, index) => <option key={item.id} value={index}>{index + 1}. {item.title}{controller.isMilestoneComplete(item.challengeId) ? ' — completed' : ''}</option>)}
        </select>
      </label>
      <ol className="project-steps">
        {project.milestones.map((item, index) => {
          const done = controller.isMilestoneComplete(item.challengeId)
          return <li key={item.id}><button type="button" className={`project-step${index === milestoneIndex ? ' is-current' : ''}${done ? ' is-done' : ''}`} aria-current={index === milestoneIndex ? 'step' : undefined} onClick={() => controller.selectMilestone(index)}>
            <span className="project-step__marker" aria-hidden="true">{done ? '✓' : index + 1}</span>
            <span>{item.title}</span>{done ? <span className="sr-only"> (completed)</span> : null}
          </button></li>
        })}
      </ol>
    </nav>
  )
}
