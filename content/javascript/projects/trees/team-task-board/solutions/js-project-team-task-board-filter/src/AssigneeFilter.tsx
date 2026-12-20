import { EVERYONE } from './filters.js'

interface AssigneeFilterProps {
  assignees: readonly string[]
  value: string
  onChange: (assignee: string) => void
}

export function AssigneeFilter({ assignees, value, onChange }: AssigneeFilterProps) {
  return (
    <label className="filter">
      Assignee
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value={EVERYONE}>Everyone</option>
        {assignees.map((assignee) => (
          <option key={assignee} value={assignee}>{assignee}</option>
        ))}
      </select>
    </label>
  )
}
