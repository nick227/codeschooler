import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSection, useTrack } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { EmptyState, ErrorState, LoadingState } from '../../components/AsyncState'
import { CatalogItemRow } from '../../components/CatalogItemRow'
import { formatCompletedAt } from '../progress/progressStatus'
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
  const { getGroupProgress } = useCompletionMap()

  const sections = (track.data?.sections ?? []) as TrackSection[]

  const sectionIndex = useMemo(() => {
    const idx = sections.findIndex((s) => s.id === sectionId)
    return idx >= 0 ? idx + 1 : 1
  }, [sections, sectionId])

  const lessons = section.data?.lessons ?? []
  const activeChallengeIds = lessons.flatMap((lesson) => lesson.challenges.map((challenge) => challenge.id))
  const sectionProgress = getGroupProgress(activeChallengeIds)
  const sectionDate = sectionProgress.completedAt ? formatCompletedAt(sectionProgress.completedAt) : ''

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
              <h2 id="section-title" className={`module-title is-${sectionProgress.stage}`}>
                {section.data.title}
              </h2>
              <p className={`module-progress-line is-${sectionProgress.stage}`}>
                {sectionProgress.stage === 'completed'
                  ? `Done · ${sectionProgress.completed}/${sectionProgress.total}${sectionDate ? ` · ${sectionDate}` : ''}`
                  : sectionProgress.stage === 'in_progress'
                    ? `Active · ${sectionProgress.completed}/${sectionProgress.total}`
                    : `Start · ${sectionProgress.total}`}
              </p>
              <p>{section.data.description}</p>

              {sections.length > 1 ? (
                <nav className="catalog-section-nav" aria-label="Learn topics">
                  <p className="catalog-filter-label">Topics</p>
                  <ul>
                    {sections.map((sec, idx) => {
                      const isActive = sec.id === sectionId
                      const challengeIds = isActive
                        ? activeChallengeIds
                        : (sec.challengeIds ?? [])
                      const progress = getGroupProgress(challengeIds)
                      return (
                        <li key={sec.id}>
                          <Link
                            to={`/learn/${trackId}/${sec.id}`}
                            className={`catalog-section-link is-${progress.stage}${isActive ? ' is-active' : ''}`}
                            aria-current={isActive ? 'page' : undefined}
                            aria-label={`${sec.title}, ${progress.completed} of ${progress.total} complete`}
                          >
                            <span className="section-num">{String(idx + 1).padStart(2, '0')}</span>
                            <span className="section-name">{sec.title}</span>
                            <span className="section-count">
                              {progress.stage === 'completed'
                                ? 'Done'
                                : progress.stage === 'in_progress'
                                  ? `${progress.completed}/${progress.total}`
                                  : progress.total > 0 ? `0/${progress.total}` : '—'}
                            </span>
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
                {lessons.map((lesson, index) => {
                  const progress = getGroupProgress(lesson.challenges.map((challenge) => challenge.id))
                  return (
                    <CatalogItemRow
                      key={lesson.id}
                      to={`/learn/${trackId}/${sectionId}/${lesson.challenges[0]?.id}`}
                      index={index}
                      title={lesson.title}
                      summary={lesson.summary}
                      stage={progress.stage}
                      completedAt={progress.completedAt}
                    />
                  )
                })}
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
