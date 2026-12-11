import { useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { useSection, useTrack } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { EmptyState, ErrorState, LoadingState } from '../../components/AsyncState'
import { CatalogItemRow } from '../../components/CatalogItemRow'
import { CatalogLayout } from '../../components/CatalogLayout'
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

  const lessons = section.data?.lessons ?? []
  const activeChallengeIds = lessons.flatMap((lesson) => lesson.challenges.map((challenge) => challenge.id))
  const topics = useMemo(() => sections.map((sec) => {
    const challengeIds = sec.id === sectionId
      ? activeChallengeIds
      : (sec.challengeIds ?? [])
    return {
      id: sec.id,
      title: sec.title,
      to: `/learn/${trackId}/${sec.id}`,
      progress: getGroupProgress(challengeIds),
    }
  }), [sections, sectionId, activeChallengeIds, trackId, getGroupProgress])

  return (
    <AppShell>
      <div className="catalog-route">
        {track.isLoading || section.isLoading ? <LoadingState /> : null}
        {track.isError || section.isError ? (
          <ErrorState
            message="Check that the Code Trainer API is running, then try again."
            retry={() => { void track.refetch(); void section.refetch() }}
          />
        ) : null}

        {!section.isLoading && !section.isError && section.data ? (
          <CatalogLayout title="Learn" navigationTitle="Modules" contentTitle="Exercises" progressTitle="Learning progress" topics={topics} activeId={sectionId}>
            <ol className="catalog-items">
              {lessons.map((lesson) => {
                const progress = getGroupProgress(lesson.challenges.map((challenge) => challenge.id))
                return (
                  <CatalogItemRow
                    key={lesson.id}
                    to={`/learn/${trackId}/${sectionId}/${lesson.challenges[0]?.id}`}
                    title={lesson.title}
                    stage={progress.stage}
                  />
                )
              })}
            </ol>

            {lessons.length === 0 ? (
              <p className="filter-empty">No lessons are published in this section yet.</p>
            ) : null}
          </CatalogLayout>
        ) : null}

        {!section.isLoading && !section.isError && !section.data
          ? <EmptyState>No lessons are published here yet.</EmptyState>
          : null}
      </div>
    </AppShell>
  )
}
