import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export function CatalogItemRow({
  to,
  index,
  title,
  summary,
  completed = false,
  meta,
}: {
  to: string
  index: number
  title: string
  summary: string
  completed?: boolean
  meta?: ReactNode
}) {
  return (
    <li>
      <Link to={to} className={completed ? 'is-completed' : undefined} aria-label={completed ? `${title}, completed` : title}>
        <span className="lesson-number">{String(index + 1).padStart(2, '0')}</span>
        <span className="lesson-copy">
          <strong>{title}</strong>
          <small>{summary}</small>
          {meta}
        </span>
        <span className="lesson-arrow" aria-hidden="true">{completed ? '✓' : '→'}</span>
      </Link>
    </li>
  )
}
