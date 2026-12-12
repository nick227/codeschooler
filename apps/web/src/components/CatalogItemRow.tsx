import { Link } from 'react-router-dom'
import type { ProgressStage } from '../features/progress/progressStatus'

const STAGE_WORD: Record<ProgressStage, string> = {
  not_started: 'Start',
  in_progress: 'Continue',
  completed: 'Completed',
}

export function CatalogItemRow({ to, title, meta, stage = 'not_started' }: {
  to: string
  title: string
  meta?: string
  stage?: ProgressStage
}) {
  const aria = meta ? `${title}, ${meta}, ${STAGE_WORD[stage]}` : `${title}, ${STAGE_WORD[stage]}`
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
          {meta ? <span className="item-meta">{meta}</span> : null}
        </span>
        <span className="item-status">{STAGE_WORD[stage]}</span>
      </Link>
    </li>
  )
}
