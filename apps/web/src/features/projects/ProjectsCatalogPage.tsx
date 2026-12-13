import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useModeCatalog } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { CatalogItemRow } from '../../components/CatalogItemRow'
import { CatalogLayout } from '../../components/CatalogLayout'
import { topicDisplayName } from '../../utils/topicLabels'
import { resolveModeTopic } from '../modes/resolveModeTopic'
import { aggregateProgress } from '../progress/progressStatus'
import { useCompletionMap } from '../progress/useCompletionMap'
import type { ModeCatalogItem } from '../projects-v2/projectTypes'
import { PROJECT_ACTION, projectHref, projectRowMeta, summarizeProjectProgress } from './projectProgress'

/** Projects use the shared two-column catalog: categories left, project rows right, progress below. */
export function ProjectsCatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { getProgress } = useCompletionMap()
  const catalog = useModeCatalog('projects')

  const projects = useMemo(() => ((catalog.data?.items ?? []) as ModeCatalogItem[]).map((item) => ({
    item,
    topic: resolveModeTopic('project', item),
    progress: summarizeProjectProgress(item, (id) => getProgress(id).stage),
  })), [catalog.data, getProgress])

  const topicIds = useMemo(() => Array.from(new Set(projects.map((project) => project.topic)))
    .sort((a, b) => topicDisplayName(a).localeCompare(topicDisplayName(b))), [projects])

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

  const topics = useMemo(() => topicIds.map((topicId) => ({
    id: topicId,
    title: topicDisplayName(topicId),
    to: `/projects?topic=${encodeURIComponent(topicId)}`,
    progress: aggregateProgress(projects.filter((project) => project.topic === topicId).map((project) => ({ stage: project.progress.stage }))),
  })), [projects, topicIds])

  const visible = projects.filter((project) => project.topic === activeTopic)

  if (catalog.isLoading) return <AppShell><div className="page-frame"><LoadingState label="Loading projects…" /></div></AppShell>
  if (!catalog.data) return <AppShell><div className="page-frame"><ErrorState message="The projects catalog could not be loaded." retry={() => void catalog.refetch()} /></div></AppShell>

  return (
    <AppShell>
      <CatalogLayout
        title="Projects"
        navigationTitle="Categories"
        contentTitle="Projects"
        progressTitle="Project progress"
        topics={topics}
        activeId={activeTopic}
      >
        <ol className="catalog-items">
          {visible.map(({ item, progress }) => (
            <CatalogItemRow
              key={item.id}
              to={projectHref(item, progress)}
              title={item.title}
              description={item.buildSummary ?? item.summary}
              meta={projectRowMeta(item, progress)}
              stage={progress.stage}
              statusLabel={PROJECT_ACTION[progress.stage]}
            />
          ))}
        </ol>
        {visible.length === 0 ? <p className="filter-empty">No projects in this category yet.</p> : null}
      </CatalogLayout>
    </AppShell>
  )
}
