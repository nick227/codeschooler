import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useModeCatalog } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { CatalogItemRow } from '../../components/CatalogItemRow'
import { CatalogLayout } from '../../components/CatalogLayout'
import { aggregateProgress } from '../progress/progressStatus'
import { useCompletionMap } from '../progress/useCompletionMap'
import type { ModeCatalogItem } from '../projects-v2/projectTypes'
import { PROJECT_ACTION, projectHref, projectRowMeta, summarizeProjectProgress } from './projectProgress'

const TRACK_ORDER = ['frontend', 'css-design', 'backend', 'fullstack', 'data-design', 'web-security'] as const
type ProjectTrackId = (typeof TRACK_ORDER)[number]

const TRACK_LABELS: Record<ProjectTrackId, string> = {
  frontend: 'Frontend',
  'css-design': 'CSS & Design',
  backend: 'Backend',
  fullstack: 'Full Stack',
  'data-design': 'Data Design',
  'web-security': 'Web Security',
}

function resolveProjectTrack(item: ModeCatalogItem): ProjectTrackId {
  const track = item.projectTrack
  return track && (TRACK_ORDER as readonly string[]).includes(track) ? (track as ProjectTrackId) : 'frontend'
}

/** Projects use the shared two-column catalog: populated tracks left, project rows right, progress below. */
export function ProjectsCatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { getProgress } = useCompletionMap()
  const catalog = useModeCatalog('projects')

  const projects = useMemo(() => ((catalog.data?.items ?? []) as ModeCatalogItem[]).map((item) => ({
    item,
    track: resolveProjectTrack(item),
    progress: summarizeProjectProgress(item, (id) => getProgress(id).stage),
  })), [catalog.data, getProgress])

  const trackIds = useMemo(() => {
    const populated = new Set(projects.map((project) => project.track))
    return TRACK_ORDER.filter((id) => populated.has(id))
  }, [projects])

  const rawTrack = searchParams.get('track') ?? ''
  const activeTrack = (trackIds as readonly string[]).includes(rawTrack) ? (rawTrack as ProjectTrackId) : (trackIds[0] ?? 'frontend')

  useEffect(() => {
    if (trackIds.length === 0 || rawTrack === activeTrack) return
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('track', activeTrack)
      return next
    }, { replace: true })
  }, [trackIds, rawTrack, activeTrack, setSearchParams])

  const topics = useMemo(() => trackIds.map((trackId) => ({
    id: trackId,
    title: TRACK_LABELS[trackId],
    to: `/projects?track=${encodeURIComponent(trackId)}`,
    progress: aggregateProgress(projects.filter((project) => project.track === trackId).map((project) => ({ stage: project.progress.stage }))),
  })), [projects, trackIds])

  const visible = projects.filter((project) => project.track === activeTrack)

  if (catalog.isLoading) return <AppShell><div className="page-frame"><LoadingState label="Loading projects…" /></div></AppShell>
  if (!catalog.data) return <AppShell><div className="page-frame"><ErrorState message="The projects catalog could not be loaded." retry={() => void catalog.refetch()} /></div></AppShell>

  return (
    <AppShell>
      <CatalogLayout
        title="Projects"
        navigationTitle="Tracks"
        contentTitle="Projects"
        progressTitle="Project progress"
        topics={topics}
        activeId={activeTrack}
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
