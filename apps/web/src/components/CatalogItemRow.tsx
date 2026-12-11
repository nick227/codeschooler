import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { formatCompletedAt, type ProgressStage } from '../features/progress/progressStatus'

export function CatalogItemRow({
  to,
  index,
  title,
  summary,
  stage = 'not_started',
  completedAt,
  meta,
}: {
  to: string
  index: number
  title: string
  summary: string
  stage?: ProgressStage
  completedAt?: string
  meta?: ReactNode
}) {
  const dateLabel = completedAt ? formatCompletedAt(completedAt) : ''
  const statusLabel = stage === 'completed'
    ? (dateLabel ? `Completed ${dateLabel}` : 'Completed')
    : stage === 'in_progress'
      ? 'In progress'
      : 'Not started'

  return (
    <li>
      <Link
        to={to}
        className={`catalog-item-link is-${stage}`}
        aria-label={`${title}, ${statusLabel}`}
      >
        <span className="lesson-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
        <span className="lesson-copy">
          <strong>{title}</strong>
          <small>{summary}</small>
          {meta}
          {stage === 'completed' && dateLabel ? (
            <span className="catalog-item-date">Completed {dateLabel}</span>
          ) : null}
          {stage === 'in_progress' ? (
            <span className="catalog-item-date catalog-item-date-progress">In progress</span>
          ) : null}
        </span>
        <span className="lesson-status" aria-hidden="true">
          {stage === 'completed' ? '✓' : stage === 'in_progress' ? '◐' : '→'}
        </span>
      </Link>
    </li>
  )
}
