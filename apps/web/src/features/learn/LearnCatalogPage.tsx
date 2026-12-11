import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSection, useTrack } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { EmptyState, ErrorState, LoadingState } from '../../components/AsyncState'
import { CatalogItemRow } from '../../components/CatalogItemRow'
import { useCompletionMap } from '../progress/useCompletionMap'

type TrackSection = {
  id: string
  title: string
  description: string
  lessonCount: number
  challengeIds?: string[]
}

export function LearnCatalogPage() {
  const { trackId = 'javascript-fundamentals', sectionId = 'getting-started' } = useParams()
  const track = useTrack(trackId)
  const section = useSection(sectionId)
  const { areAllCompleted } = useCompletionMap()

  const sections = (track.data?.sections ?? []) as TrackSection[]

  const sectionIndex = useMemo(() => {
    const idx = sections.findIndex((s) => s.id === sectionId)
    return idx >= 0 ? idx + 1 : 1
  }, [sections, sectionId])

  const lessons = section.data?.lessons ?? []
  const sectionComplete = areAllCompleted(
    lessons.flatMap((lesson) => lesson.challenges.map((challenge) => challenge.id)),
  )

  return (
    <AppShell>
      <div className="catalog-page">
        <header className="catalog-heading">
          <p className="eyebrow">Learn · Code</p>
          <h1>Learn</h1>
        </header>

        {track.isLoading || section.isLoading ? <LoadingState /> : null}
        {track.isError || section.isError ? (
          <ErrorState
            message="Check that the Code Trainer API is running, then try again."
            retry={() => { void track.refetch(); void section.refetch() }}
          />
        ) : null}

        {!section.isLoading && !section.isError && section.data ? (
          <section className="lesson-map" aria-labelledby="section-title">
            <div className="section-intro">
              <span className="section-index">Section {sectionIndex}</span>
              <h2 id="section-title">
                {section.data.title}
                {sectionComplete ? <span className="module-complete-badge" aria-label="Completed">✓</span> : null}
              </h2>
              <p>{section.data.description}</p>

              {sections.length > 1 ? (
                <nav className="catalog-section-nav" aria-label="Learn topics">
                  <p className="catalog-filter-label">Topics</p>
                  <ul>
                    {sections.map((sec, idx) => {
                      const isActive = sec.id === sectionId
                      const challengeIds = isActive
                        ? lessons.flatMap((lesson) => lesson.challenges.map((challenge) => challenge.id))
                        : (sec.challengeIds ?? [])
                      const completed = areAllCompleted(challengeIds)
                      return (
                        <li key={sec.id}>
                          <Link
                            to={`/learn/${trackId}/${sec.id}`}
                            className={`catalog-section-link${isActive ? ' is-active' : ''}${completed ? ' is-completed' : ''}`}
                            aria-current={isActive ? 'page' : undefined}
                          >
                            <span className="section-num">{String(idx + 1).padStart(2, '0')}</span>
                            <span className="section-name">{sec.title}</span>
                            {completed ? <span className="section-done" aria-label="Completed">✓</span> : null}
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </nav>
              ) : null}
            </div>

            <div className="catalog-main">
              <ol className="lesson-list">
                {lessons.map((lesson, index) => (
                  <CatalogItemRow
                    key={lesson.id}
                    to={`/learn/${trackId}/${sectionId}/${lesson.challenges[0]?.id}`}
                    index={index}
                    title={lesson.title}
                    summary={lesson.summary}
                    completed={areAllCompleted(lesson.challenges.map((challenge) => challenge.id))}
                  />
                ))}
              </ol>

              {lessons.length === 0 ? (
                <p className="filter-empty">No lessons are published in this section yet.</p>
              ) : null}
            </div>
          </section>
        ) : null}

        {!section.isLoading && !section.isError && !section.data
          ? <EmptyState>No lessons are published here yet.</EmptyState>
          : null}
      </div>
    </AppShell>
  )
}
