import { useState } from 'react'
import { AssigneeFilter } from './AssigneeFilter.js'
import { Column } from './Column.js'
import { TaskDetail } from './TaskDetail.js'
import { EVERYONE, assigneesOf, visibleTasks } from './filters.js'
import { STATUSES } from './types.js'
import { useBoard } from './useBoard.js'

export function Board() {
  const { state, move } = useBoard()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [assignee, setAssignee] = useState(EVERYONE)

  if (state.load === 'loading') return <p className="board__status">Loading tasks…</p>
  if (state.load === 'failed') return <p className="board__status board__status--error">Could not load tasks: {state.error}</p>

  const selected = state.tasks.find((task) => task.id === selectedId) ?? null
  return (
    <div className="board">
      <div className="board__toolbar">
        <AssigneeFilter assignees={assigneesOf(state.tasks)} value={assignee} onChange={setAssignee} />
        <p className="board__notice" aria-live="polite">{state.notice}</p>
      </div>
      <div className="board__layout">
        <div className="board__columns">
          {STATUSES.map((status) => (
            <Column key={status} status={status} tasks={visibleTasks(state.tasks, status, assignee)} onMove={move} onOpen={setSelectedId} />
          ))}
        </div>
        {selected && <TaskDetail task={selected} onClose={() => setSelectedId(null)} />}
      </div>
    </div>
  )
}
