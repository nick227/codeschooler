import { useId, type ReactNode } from 'react'
import { CatalogTopicNav, type CatalogTopic } from './CatalogTopicNav'
import { CatalogProgress } from './CatalogProgress'

export function CatalogLayout({ title, navigationTitle, contentTitle, progressTitle, progressItemLabel, topics, activeId, children, footer }: {
  title: string
  navigationTitle: string
  contentTitle: string
  progressTitle: string
  /** What the progress summary counts, when the column title does not say it ("0 of 55 … completed"). */
  progressItemLabel?: string
  topics: CatalogTopic[]
  activeId: string
  children: ReactNode
  /** Full-width section beneath both columns, after progress (Interview history). */
  footer?: ReactNode
}) {
  const headingId = useId()
  return (
    <div className="catalog-layout">
      <h1 className="catalog-page-title">{title}</h1>
      <div className="catalog-columns">
        <div className="catalog-navigation">
          <h2 className="catalog-column-title">{navigationTitle}</h2>
          <CatalogTopicNav label={navigationTitle} topics={topics} activeId={activeId} />
        </div>
        <section className="catalog-content" aria-labelledby={headingId}>
          <h2 id={headingId} className="catalog-column-title">{contentTitle}</h2>
          {children}
        </section>
      </div>
      <CatalogProgress title={progressTitle} topics={topics} itemLabel={progressItemLabel ?? contentTitle.toLowerCase()} />
      {footer}
    </div>
  )
}
