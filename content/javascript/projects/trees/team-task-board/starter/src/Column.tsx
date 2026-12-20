// Provided: one column of task cards. It owns no state; Board passes everything in.
import { STATUSES, STATUS_LABELS, type Status, type Task } from './types.js'

interface ColumnProps {
  status: Status
  tasks: readonly Task[]
  onMove: (task: Task, status: Status) => void
  onOpen: (id: string) => void
}

export function Column({ status, tasks, onMove, onOpen }: ColumnProps) {
  return (
    <section className="column" data-status={status} aria-label={STATUS_LABELS[status]}>
      <h2 className="column__title">
        {STATUS_LABELS[status]} <span className="column__count">{tasks.length}</span>
      </h2>
      {tasks.length === 0 && <p className="column__empty">No tasks</p>}
      <ul className="column__list">
        {tasks.map((task) => (
          <li key={task.id} className="card">
            <button className="card__title" onClick={() => onOpen(task.id)}>{task.title}</button>
            <p className="card__meta">{task.id} · {task.assignee}</p>
            <div className="card__moves">
              {STATUSES.filter((next) => next !== task.status).map((next) => (
                <button key={next} className="card__move" aria-label={`Move ${task.title} to ${STATUS_LABELS[next]}`} onClick={() => onMove(task, next)}>
                  → {STATUS_LABELS[next]}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
