import { Link } from 'react-router-dom'
import type { ProgressStage } from '../features/progress/progressStatus'

const STAGE_WORD: Record<ProgressStage, string> = {
  not_started: 'Start',
  in_progress: 'Continue',
  completed: 'Completed',
}

export function CatalogItemRow({ to, title, meta, description, statusLabel, stage = 'not_started' }: {
  to: string
  title: string
  meta?: string
  /** One-line summary; Projects use it, Learn rows stay title-only. */
  description?: string
  /** Overrides the stage word (Projects say "Review" for finished work). */
  statusLabel?: string
  stage?: ProgressStage
}) {
  const status = statusLabel ?? STAGE_WORD[stage]
  const aria = [title, meta, status].filter(Boolean).join(', ')
  return (
    <li>
      <Link to={to} className={`catalog-item-link is-${stage}`} aria-label={aria}>
        <svg className="catalog-status-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          {stage === 'in_progress' ? <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" /> : null}
          {stage === 'completed' ? <path d="m8 12 3 3 5-6" strokeLinecap="round" strokeLinejoin="round" /> : null}
        </svg>
        <span className="item-copy ui-stack">
          <strong>{title}</strong>
          {description ? <span className="item-description">{description}</span> : null}
          {meta ? <span className="item-meta">{meta}</span> : null}
        </span>
        <span className="item-status">{status}</span>
      </Link>
    </li>
  )
}
