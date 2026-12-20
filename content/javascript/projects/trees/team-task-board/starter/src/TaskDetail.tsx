import { useState } from 'react'
import { useTaskApi } from './api.js'
import { STATUS_LABELS, type Task } from './types.js'

type Activity =
  | { status: 'loading' }
  | { status: 'ready'; entries: string[] }
  | { status: 'failed'; error: string }

export function TaskDetail({ task, onClose }: { task: Task; onClose: () => void }) {
  const api = useTaskApi()
  const [activity, setActivity] = useState<Activity>({ status: 'loading' })
  // TODO (milestone 4): load the task's activity with api.activity(task.id, signal)
  // whenever the task changes, and cancel the request when the task changes
  // or the panel closes. A cancelled request is not an error.
  void api
  void setActivity

  return (
    <aside className="detail" aria-label="Task details">
      <h2 className="detail__title">{task.title}</h2>
      <p className="detail__meta">{task.id} · {task.assignee} · {STATUS_LABELS[task.status]}</p>
      <h3 className="detail__heading">Activity</h3>
      {activity.status === 'loading' && <p className="detail__status">Loading activity…</p>}
      {activity.status === 'failed' && <p className="detail__status">Could not load activity: {activity.error}</p>}
      {activity.status === 'ready' && (
        <ol className="detail__activity">
          {activity.entries.map((entry, index) => <li key={index}>{entry}</li>)}
        </ol>
      )}
      <button className="detail__close" onClick={onClose}>Close</button>
    </aside>
  )
}
