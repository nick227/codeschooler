import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { formatCompletedAt, type ProgressStage } from '../features/progress/progressStatus'

const STAGE_WORD: Record<ProgressStage, string> = {
  not_started: 'Start',
  in_progress: 'Active',
  completed: 'Done',
}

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
  const word = STAGE_WORD[stage]
  const statusLabel = stage === 'completed' && dateLabel ? `Done ${dateLabel}` : word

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
            <span className="catalog-item-date">{dateLabel}</span>
          ) : null}
        </span>
        <span className="lesson-status">{word}</span>
      </Link>
    </li>
  )
}
