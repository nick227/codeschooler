import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useParams, useSearchParams } from 'react-router-dom'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { CatalogItemRow } from '../../components/CatalogItemRow'
import { CatalogTopicNav } from '../../components/CatalogTopicNav'
import { topicDisplayName } from '../../utils/topicLabels'
import { aggregateProgress } from '../progress/progressStatus'
import { useCompletionMap } from '../progress/useCompletionMap'
import { ChallengeWorkspace } from '../workspace/ChallengeWorkspace'
import type { PublicChallenge } from '../workspace/workspace.types'
import { modeCompletePath, modeItemWorkspacePath } from '../completion/resolveModuleContinue'
import { resolveModeTopic } from './resolveModeTopic'

type Mode = 'project' | 'interview' | 'knowledge'

interface ModeItem {
  id: string
  title: string
  summary: string
  challengeId?: string
  topic?: string
  pattern?: string
  skills?: string[]
  completed?: boolean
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

  const topicProgress = useMemo(() => aggregateProgress(filteredItems.map((item) => {
    const key = itemProgressKey(mode, item)
    if (item.completed) return { stage: 'completed' as const, completedAt: getProgress(key).completedAt }
    return getProgress(key)
  })), [filteredItems, getProgress, mode])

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

  if (catalog.isLoading) return <AppShell><div className="catalog-page"><LoadingState label={`Loading ${mode}…`} /></div></AppShell>
  if (!catalog.data) return <AppShell><div className="catalog-page"><ErrorState message={`The ${mode} catalog could not be loaded.`} retry={() => void catalog.refetch()} /></div></AppShell>

  const activeTitle = activeTopic ? topicDisplayName(activeTopic) : catalog.data.title
  const topicIndex = Math.max(0, topicIds.indexOf(activeTopic)) + 1

  return (
    <AppShell>
      <div className="catalog-page mode-catalog">
        <header className="catalog-heading">
          <p className="eyebrow">Learn · Code</p>
          <h1>{catalog.data.title}</h1>
        </header>

        <section className="lesson-map" aria-labelledby="section-title">
          <div className="section-intro">
            <span className="section-index">Topic {topicIndex}</span>
            <h2 id="section-title" className={`module-title is-${topicProgress.stage}`}>{activeTitle}</h2>
            <p className={`module-progress-line is-${topicProgress.stage}`}>
              {topicProgress.stage === 'completed'
                ? `Done · ${topicProgress.completed}/${topicProgress.total}`
                : topicProgress.stage === 'in_progress'
                  ? `Active · ${topicProgress.completed}/${topicProgress.total}`
                  : `Start · ${topicProgress.total}`}
            </p>

            <CatalogTopicNav topics={topics} activeId={activeTopic} />
          </div>

          <div className="catalog-main">
            <ol className="mode-item-list">
              {filteredItems.map((item, index) => {
                const completionKey = itemProgressKey(mode, item)
                const progress = item.completed
                  ? { stage: 'completed' as const, completedAt: getProgress(completionKey).completedAt }
                  : getProgress(completionKey)

                return (
                  <CatalogItemRow
                    key={item.id}
                    to={modeItemWorkspacePath(mode, item)}
                    index={index}
                    title={item.title}
                    summary={item.summary}
                    stage={progress.stage}
                    completedAt={progress.completedAt}
                  />
                )
              })}
            </ol>

            {filteredItems.length === 0 ? (
              <p className="filter-empty">No items in this topic yet.</p>
            ) : null}
          </div>
        </section>
      </div>
    </AppShell>
  )
}

export function ModeChallengePage({ mode }: { mode: Exclude<Mode, 'knowledge'> }) {
  const { challengeId } = useParams()
  const routeBase = mode === 'project' ? 'projects' : mode
  const challenge = useQuery({
    queryKey: ['challenge', challengeId], enabled: Boolean(challengeId),
    queryFn: async () => {
      const response = await fetch(`${API_URL}/challenges/${challengeId}`)
      if (!response.ok) throw new Error('Challenge unavailable')
      return (await response.json() as { data: PublicChallenge }).data
    },
  })

  const catalog = useQuery({
    queryKey: ['mode', mode],
    queryFn: async () => {
      const response = await fetch(`${API_URL}/modes/${mode === 'project' ? 'projects' : mode}`, { credentials: 'include' })
      if (!response.ok) throw new Error('Mode catalog unavailable')
      return (await response.json() as { data: ModeProjection }).data
    },
  })

  const catalogItem = catalog.data?.items.find((item) => item.challengeId === challengeId || item.id === challengeId)

  if (challenge.isLoading) return <div className="workspace-loading"><LoadingState label="Preparing your editor…" /></div>
  if (!challenge.data || !challengeId) return <div className="workspace-loading"><ErrorState message="This challenge could not be loaded." retry={() => void challenge.refetch()} /></div>

  return (
    <ChallengeWorkspace
      challenge={challenge.data}
      trackId={mode}
      sectionId=""
      sectionTitle={mode === 'project' ? 'Return to Projects' : 'Return to Interview'}
      returnToOverride={`/${routeBase}`}
      continueTo={modeCompletePath(mode, catalogItem?.id ?? challengeId)}
    />
  )
}
