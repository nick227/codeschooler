import type { ProjectWorkspaceController } from './useProjectWorkspaceController'

export function ProjectMilestones({ controller }: { controller: ProjectWorkspaceController }) {
  const { project, milestoneIndex } = controller
  return (
    <label className="project-milestone-select">
      <span className="sr-only">Milestone</span>
      <select
        aria-label="Choose milestone"
        value={milestoneIndex}
        onChange={(event) => controller.selectMilestone(Number(event.target.value))}
      >
        {project.milestones.map((item, index) => (
          <option key={item.id} value={index}>
            {index + 1}/{project.milestones.length}: {item.title}{controller.isMilestoneComplete(item.challengeId) ? ' ✓' : ''}
          </option>
        ))}
      </select>
    </label>
  )
}
