import { useId } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { GroupProgress } from '../features/progress/progressStatus'
import { CatalogTopicIcon } from './CatalogTopicIcon'

export interface CatalogTopic {
  id: string
  title: string
  to: string
  progress: GroupProgress
}

export function CatalogTopicNav({ label = 'Topics', topics, activeId }: {
  label?: string
  topics: CatalogTopic[]
  activeId: string
}) {
  const selectId = useId()
  const navigate = useNavigate()
  if (topics.length === 0) return null

  return (
    <nav className="catalog-section-nav" aria-label={label}>
      <div className="catalog-mobile-topics">
        <label className="sr-only" htmlFor={selectId}>{label}</label>
        <select id={selectId} value={activeId} onChange={(event) => {
          const topic = topics.find((entry) => entry.id === event.target.value)
          if (topic) navigate(topic.to)
        }}>
          {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title}</option>)}
        </select>
      </div>
      <ul>
        {topics.map((topic) => (
          <li key={topic.id}>
            <Link to={topic.to}
              className={`catalog-section-link has-${topic.progress.stage}${topic.id === activeId ? ' is-active' : ''}`}
              aria-current={topic.id === activeId ? 'page' : undefined}
              aria-label={`${topic.title}, ${topic.progress.completed} of ${topic.progress.total} complete`}>
              <CatalogTopicIcon subject={topic.title} />
              <span className="item-title">{topic.title}</span>
              <span className="catalog-module-progress ui-cluster" aria-hidden="true">
                <span className="section-count">{topic.progress.total > 0 ? `${topic.progress.completed}/${topic.progress.total}` : '—'}</span>
                <svg className="catalog-progress-ring" width="24" height="24" viewBox="0 0 24 24" fill="none" strokeWidth="2">
                  <circle className="catalog-ring-track" cx="12" cy="12" r="9" />
                  <circle className="catalog-ring-value" cx="12" cy="12" r="9" pathLength="100"
                    strokeDasharray={`${topic.progress.total ? topic.progress.completed / topic.progress.total * 100 : 0} 100`} transform="rotate(-90 12 12)" />
                  {topic.progress.stage === 'completed' ? <path className="catalog-ring-value" d="m8 12 3 3 5-6" strokeLinecap="round" strokeLinejoin="round" /> : null}
                  {topic.progress.stage === 'in_progress' ? <circle className="catalog-ring-active" cx="12" cy="12" r="2.5" stroke="none" /> : null}
                </svg>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
