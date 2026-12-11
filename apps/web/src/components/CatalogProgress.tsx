import { useId } from 'react'
import type { CatalogTopic } from './CatalogTopicNav'

/** Completion coverage uses the catalog's own subject mapping, not an ability score. */
export function CatalogProgress({ title, topics, itemLabel }: { title: string; topics: CatalogTopic[]; itemLabel: string }) {
  const headingId = useId()
  const groups = topics.filter((topic) => topic.progress.total > 0)
  const total = groups.reduce((sum, topic) => sum + topic.progress.total, 0)
  const completed = groups.reduce((sum, topic) => sum + topic.progress.completed, 0)
  const inProgress = groups.reduce((sum, topic) => sum + topic.progress.inProgress, 0)
  if (total === 0) return null
  const untouched = total - completed - inProgress
  const percent = Math.round(completed / total * 100)

  return (
    <section className="catalog-progress" aria-labelledby={headingId}>
      <div className="catalog-progress-heading">
        <h2 id={headingId}>{title}</h2>
        <span>{percent}% complete</span>
      </div>
      <p className="catalog-progress-summary"><strong>{completed} of {total}</strong> {itemLabel} completed</p>
      <div className="catalog-overall-progress" role="img" aria-label={`${completed} completed, ${inProgress} in progress, ${untouched} not started across all subjects.`}>
        {[
          { state: 'complete', count: completed },
          { state: 'active', count: inProgress },
          { state: 'untouched', count: untouched },
        ].filter(({ count }) => count > 0).map(({ state, count }) => (
          <span key={state} className={`catalog-progress-segment catalog-segment-${state}`} style={{ flexGrow: count }} />
        ))}
      </div>
      <div className="catalog-progress-legend" aria-hidden="true">
        <span><i className="catalog-segment-complete" />{completed} completed</span>
        <span><i className="catalog-segment-active" />{inProgress} in progress</span>
        <span><i />{untouched} not started</span>
      </div>
    </section>
  )
}
