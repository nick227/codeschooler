import { useMemo } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useSection, useTrack } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { EmptyState, ErrorState, LoadingState } from '../../components/AsyncState'
import { CatalogItemRow } from '../../components/CatalogItemRow'
import { CatalogLayout } from '../../components/CatalogLayout'
import { patternDisplayName } from '../../utils/skills'
import { useCompletionMap } from '../progress/useCompletionMap'
import { LeetCodeCatalogFilters } from './LeetCodeCatalogFilters'

type TrackSection = {
  id: string
  title: string
  description: string
  lessonCount: number
  challengeIds?: string[]
}

type SectionChallenge = {
  id: string
  title: string
  guidance: string
  tags?: string[]
  pattern?: string
  difficulty?: 'beginner' | 'easy' | 'medium' | 'hard'
  progression?: 'intro' | 'standard' | 'transfer' | 'advanced'
}

const LEETCODE_SECTION_ID = 'leetcode-challenges'

export function LearnCatalogPage() {
  const { trackId = 'javascript-fundamentals', sectionId = 'getting-started' } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const track = useTrack(trackId)
  const section = useSection(sectionId)
  const { getGroupProgress, getProgress } = useCompletionMap()

  const sections = (track.data?.sections ?? []) as TrackSection[]
  const lessons = section.data?.lessons ?? []
  const isLeetCode = sectionId === LEETCODE_SECTION_ID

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

  const sectionChallenges = useMemo(
    () => lessons.flatMap((lesson) => lesson.challenges as SectionChallenge[]),
    [lessons],
  )

  const leetCodeChallenges = useMemo(() => {
    if (!isLeetCode) return [] as Array<SectionChallenge & { pattern: string }>
    return lessons.flatMap((lesson) =>
      (lesson.challenges as SectionChallenge[]).map((challenge) => ({
        ...challenge,
        pattern: challenge.pattern ?? lesson.id.replace(/^leetcode-/, ''),
      })),
    )
  }, [isLeetCode, lessons])

  const patternFilter = searchParams.get('pattern') ?? ''
  const difficultyFilter = searchParams.get('difficulty') ?? ''

  const patternOptions = useMemo(() => {
    return Array.from(new Set(leetCodeChallenges.map((challenge) => challenge.pattern))).sort((a, b) =>
      patternDisplayName(a).localeCompare(patternDisplayName(b)),
    )
  }, [leetCodeChallenges])

  const filteredLeetCode = useMemo(() => {
    return leetCodeChallenges.filter((challenge) => {
      if (patternFilter && challenge.pattern !== patternFilter) return false
      if (difficultyFilter && challenge.difficulty !== difficultyFilter) return false
      return true
    })
  }, [leetCodeChallenges, patternFilter, difficultyFilter])

  function updateFilter(key: 'pattern' | 'difficulty', value: string) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    }, { replace: true })
  }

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
          <CatalogLayout title="Challenges" navigationTitle="Modules" contentTitle="Exercises" progressTitle="Learning progress" topics={topics} activeId={sectionId}>
            {isLeetCode ? (
              <>
                <LeetCodeCatalogFilters
                  patterns={patternOptions}
                  pattern={patternFilter}
                  difficulty={difficultyFilter}
                  onPatternChange={(value) => updateFilter('pattern', value)}
                  onDifficultyChange={(value) => updateFilter('difficulty', value)}
                />
                <ol className="catalog-items">
                  {filteredLeetCode.map((challenge) => {
                    const progress = getProgress(challenge.id)
                    const meta = [challenge.difficulty, patternDisplayName(challenge.pattern)].filter(Boolean).join(' · ')
                    return (
                      <CatalogItemRow
                        key={challenge.id}
                        to={`/learn/${trackId}/${sectionId}/${challenge.id}`}
                        title={challenge.title}
                        meta={meta}
                        stage={progress.stage}
                      />
                    )
                  })}
                </ol>
                {filteredLeetCode.length === 0 ? (
                  <p className="filter-empty">No challenges match these filters.</p>
                ) : null}
              </>
            ) : (
              <>
                <ol className="catalog-items">
                  {sectionChallenges.map((challenge) => {
                    const progress = getProgress(challenge.id)
                    return (
                      <CatalogItemRow
                        key={challenge.id}
                        to={`/learn/${trackId}/${sectionId}/${challenge.id}`}
                        title={challenge.title}
                        meta={challenge.difficulty}
                        stage={progress.stage}
                      />
                    )
                  })}
                </ol>
                {sectionChallenges.length === 0 ? (
                  <p className="filter-empty">No exercises are published in this section yet.</p>
                ) : null}
              </>
            )}
          </CatalogLayout>
        ) : null}

        {!section.isLoading && !section.isError && !section.data
          ? <EmptyState>No lessons are published here yet.</EmptyState>
          : null}
      </div>
    </AppShell>
  )
}
