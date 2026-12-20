import { useEffect, useState } from 'react'
import { useTaskApi } from './api.js'
import { STATUS_LABELS, type Task } from './types.js'

type Activity =
  | { status: 'loading' }
  | { status: 'ready'; entries: string[] }
  | { status: 'failed'; error: string }

export function TaskDetail({ task, onClose }: { task: Task; onClose: () => void }) {
  const api = useTaskApi()
  const [activity, setActivity] = useState<Activity>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    setActivity({ status: 'loading' })
    api
      .activity(task.id, controller.signal)
      .then((result) => setActivity(result.ok ? { status: 'ready', entries: result.value } : { status: 'failed', error: result.error }))
      .catch((error) => {
        // The task changed or the panel closed: a newer request, or nothing, replaces this one.
        if (error.name !== 'AbortError') setActivity({ status: 'failed', error: 'The activity could not be loaded' })
      })
    return () => controller.abort()
  }, [api, task.id])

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
