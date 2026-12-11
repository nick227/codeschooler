import { Link } from 'react-router-dom'
import type { GroupProgress } from '../features/progress/progressStatus'

export interface CatalogTopic {
  id: string
  title: string
  to: string
  progress: GroupProgress
}

export function CatalogTopicNav({
  label = 'Topics',
  topics,
  activeId,
}: {
  label?: string
  topics: CatalogTopic[]
  activeId: string
}) {
  if (topics.length === 0) return null

  return (
    <nav className="catalog-section-nav" aria-label={label}>
      <p className="catalog-filter-label">{label}</p>
      <ul>
        {topics.map((topic, idx) => {
          const isActive = topic.id === activeId
          const { progress } = topic
          return (
            <li key={topic.id}>
              <Link
                to={topic.to}
                className={`catalog-section-link is-${progress.stage}${isActive ? ' is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                aria-label={`${topic.title}, ${progress.completed} of ${progress.total} complete`}
              >
                <span className="section-num">{String(idx + 1).padStart(2, '0')}</span>
                <span className="section-name">{topic.title}</span>
                <span className="section-count">
                  {progress.stage === 'completed'
                    ? 'Done'
                    : progress.total > 0
                      ? `${progress.completed}/${progress.total}`
                      : '—'}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
