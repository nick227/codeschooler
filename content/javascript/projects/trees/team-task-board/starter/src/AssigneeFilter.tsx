import { useState } from 'react'
import { EVERYONE } from './filters.js'

// TODO (milestone 2): this filter keeps its own choice, so the columns never
// hear about it. Take the assignees, the chosen value and an onChange
// function as props instead, and let Board own the choice.
export function AssigneeFilter() {
  const [value, setValue] = useState(EVERYONE)
  return (
    <label className="filter">
      Assignee
      <select value={value} onChange={(event) => setValue(event.target.value)}>
        <option value={EVERYONE}>Everyone</option>
      </select>
    </label>
  )
}
