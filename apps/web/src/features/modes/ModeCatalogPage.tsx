import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { CatalogItemRow } from '../../components/CatalogItemRow'
import { CatalogLayout } from '../../components/CatalogLayout'
import { topicDisplayName } from '../../utils/topicLabels'
import { aggregateProgress } from '../progress/progressStatus'
import { useCompletionMap } from '../progress/useCompletionMap'
import { modeItemWorkspacePath } from '../completion/resolveModuleContinue'
import { resolveModeTopic } from './resolveModeTopic'
import { KnowledgeLessonList, ResumeReading, useLessonReadings } from '../knowledge/KnowledgeCatalog'

type Mode = 'project' | 'interview' | 'knowledge'

interface ModeItem {
  id: string
  title: string
  summary: string
  challengeId?: string
  topic?: string
  pattern?: string
  track?: 'leetcode-patterns' | 'explanation' | 'system-design'
  difficulty?: 'beginner' | 'easy' | 'medium' | 'hard'
  progression?: 'intro' | 'standard' | 'transfer' | 'advanced'
  skills?: string[]
  completed?: boolean
  /** Knowledge: a lesson to read rather than a practice set. */
  kind?: 'application' | 'legacy' | 'lesson'
  /** Knowledge lessons: estimated minutes to read. */
  readingMinutes?: number
  level?: 'beginner' | 'intermediate' | 'advanced'
  technologies?: string[]
  lessonTopic?: { id: string; title: string }
  sections?: Array<{ id: string; title: string }>
}

interface ModeProjection {
  mode: Mode
  title: string
  items: ModeItem[]
}

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

function itemProgressKey(mode: Mode, item: ModeItem) {
  return mode === 'knowledge' ? item.id : (item.challengeId ?? item.id)
}

export function ModeCatalogPage({ mode }: { mode: Mode }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const { getProgress } = useCompletionMap()
  const readings = useLessonReadings()
  const routeBase = mode === 'project' ? 'projects' : mode

  const catalog = useQuery({
    queryKey: ['mode', mode],
    queryFn: async () => {
      const response = await fetch(`${API_URL}/modes/${mode === 'project' ? 'projects' : mode}`, { credentials: 'include' })
      if (!response.ok) throw new Error('Mode catalog unavailable')
      return (await response.json() as { data: ModeProjection }).data
    },
  })

  const itemsWithTopics = useMemo(() => {
    if (!catalog.data) return []
    return catalog.data.items.map((item) => ({
      ...item,
      topic: resolveModeTopic(mode, item),
    }))
  }, [catalog.data, mode])

  const topicIds = useMemo(() => {
    return Array.from(new Set(itemsWithTopics.map((item) => item.topic))).sort((a, b) =>
      topicDisplayName(a).localeCompare(topicDisplayName(b)),
    )
  }, [itemsWithTopics])

  const rawTopic = searchParams.get('topic') ?? ''
  const activeTopic = topicIds.includes(rawTopic) ? rawTopic : (topicIds[0] ?? '')

  useEffect(() => {
    if (topicIds.length === 0 || rawTopic === activeTopic) return
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('topic', activeTopic)
      return next
    }, { replace: true })
  }, [topicIds, rawTopic, activeTopic, setSearchParams])

  const filteredItems = useMemo(() => {
    if (!activeTopic) return itemsWithTopics
    return itemsWithTopics.filter((item) => item.topic === activeTopic)
  }, [itemsWithTopics, activeTopic])

  const topics = useMemo(() => topicIds.map((topicId) => {
    const items = itemsWithTopics.filter((item) => item.topic === topicId)
    return {
      id: topicId,
      title: topicDisplayName(topicId),
      to: `/${routeBase}?topic=${encodeURIComponent(topicId)}`,
      progress: aggregateProgress(items.map((item) => {
        const key = itemProgressKey(mode, item)
        if (item.completed) return { stage: 'completed' as const, completedAt: getProgress(key).completedAt }
        return getProgress(key)
      })),
    }
  }), [itemsWithTopics, topicIds, mode, routeBase, getProgress])

  // Knowledge: lessons are read, practice sets are answered; the two are listed apart.
  const lessons = itemsWithTopics.filter((item) => item.kind === 'lesson')
  const activeLessons = mode === 'knowledge' ? filteredItems.filter((item) => item.kind === 'lesson') : []
  const practiceItems = mode === 'knowledge' ? filteredItems.filter((item) => item.kind !== 'lesson') : []
  const listedItems = mode === 'knowledge' ? practiceItems : filteredItems
  const isComplete = (id: string) => {
    const item = lessons.find((lesson) => lesson.id === id)
    return Boolean(item?.completed) || getProgress(id).stage === 'completed'
  }

  if (catalog.isLoading) return <AppShell><div className="page-frame"><LoadingState label={`Loading ${mode}…`} /></div></AppShell>
  if (!catalog.data) return <AppShell><div className="page-frame"><ErrorState message={`The ${mode} catalog could not be loaded.`} retry={() => void catalog.refetch()} /></div></AppShell>


  return (
    <AppShell>
      <CatalogLayout
        title={mode === 'project' ? 'Projects' : mode === 'interview' ? 'Interview' : 'Knowledge'}
        navigationTitle={mode === 'project' ? 'Categories' : mode === 'interview' ? 'LeetCode patterns' : 'Subjects'}
        contentTitle={mode === 'project' ? 'Projects' : mode === 'interview' ? 'Problems' : 'Library'}
        progressTitle={mode === 'project' ? 'Project progress' : mode === 'interview' ? 'Interview practice' : 'Knowledge progress'}
        progressItemLabel={mode === 'knowledge' ? 'lessons and practice sets' : undefined}
        topics={topics}
        activeId={activeTopic}
      >
        {mode === 'interview' ? (
          <p className="catalog-subsection-note">
            Pattern coding drills. Explanation and system-design tracks can grow beside this shelf later.
          </p>
        ) : null}
        {mode === 'knowledge' ? (
          <>
            <ResumeReading lessons={lessons} readings={readings} />
            {activeLessons.length ? <KnowledgeLessonList lessons={activeLessons} readings={readings} isComplete={isComplete} /> : null}
            {activeLessons.length && practiceItems.length ? <h3 className="kc-practice-title">Practice sets</h3> : null}
          </>
        ) : null}
        {listedItems.length ? (
        <ol className="catalog-items">
          {listedItems.map((item) => {
            const completionKey = itemProgressKey(mode, item)
            const progress = item.completed
              ? { stage: 'completed' as const, completedAt: getProgress(completionKey).completedAt }
              : getProgress(completionKey)
            const meta = mode === 'interview' && item.difficulty
              ? [item.difficulty, item.progression].filter(Boolean).join(' · ')
              : mode === 'knowledge' ? 'Practice set' : undefined

            return (
              <CatalogItemRow
                key={item.id}
                to={modeItemWorkspacePath(mode, item)}
                title={item.title}
                meta={meta}
                stage={progress.stage}
              />
            )
          })}
        </ol>
        ) : null}

        {filteredItems.length === 0 ? (
          <p className="filter-empty">No items in this topic yet.</p>
        ) : null}
      </CatalogLayout>
    </AppShell>
  )
}
