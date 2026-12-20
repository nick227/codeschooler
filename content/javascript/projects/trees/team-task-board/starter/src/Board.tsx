import { useState } from 'react'
import { AssigneeFilter } from './AssigneeFilter.js'
import { Column } from './Column.js'
import { TaskDetail } from './TaskDetail.js'
import { visibleTasks } from './filters.js'
import { STATUSES } from './types.js'
import { useBoard } from './useBoard.js'

export function Board() {
  const { state, move } = useBoard()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // TODO (milestone 2): keep the chosen assignee here, pass it to
  // AssigneeFilter with the assignees and an onChange, and filter the columns by it.

  if (state.load === 'loading') return <p className="board__status">Loading tasks…</p>
  if (state.load === 'failed') return <p className="board__status board__status--error">Could not load tasks: {state.error}</p>

  const selected = state.tasks.find((task) => task.id === selectedId) ?? null
  return (
    <div className="board">
      <div className="board__toolbar">
        <AssigneeFilter />
        <p className="board__notice" aria-live="polite">{state.notice}</p>
      </div>
      <div className="board__layout">
        <div className="board__columns">
          {STATUSES.map((status) => (
            <Column key={status} status={status} tasks={visibleTasks(state.tasks, status)} onMove={move} onOpen={setSelectedId} />
          ))}
        </div>
        {selected && <TaskDetail task={selected} onClose={() => setSelectedId(null)} />}
      </div>
    </div>
  )
}
