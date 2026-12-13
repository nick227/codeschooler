import { useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useCurrentUser, useInterviewCatalog, type InterviewCollection } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { CatalogItemRow } from '../../components/CatalogItemRow'
import { CatalogLayout } from '../../components/CatalogLayout'
import { aggregateProgress, type ProgressStage } from '../progress/progressStatus'
import { ResumeControl } from './ResumeControl'
import { formatInterviewDate, interviewEntryHref, useInterviewHistory, type InterviewHistoryEntry } from './useInterviewHistory'

const GROUPS: Array<{ id: InterviewCollection['collectionType']; title: string }> = [
  { id: 'role', title: 'Job roles' },
  { id: 'language', title: 'Languages' },
  { id: 'technology', title: 'Technologies' },
  { id: 'subject', title: 'Technical subjects' },
  { id: 'custom', title: 'Custom interview' },
]

const SENIORITY_LABEL: Record<string, string> = { junior: 'Junior', mid: 'Mid-level', senior: 'Senior', staff: 'Staff' }

export function seniorityRange(levels: string[]) {
  if (levels.length === 0) return ''
  const first = SENIORITY_LABEL[levels[0]!] ?? levels[0]
  const last = SENIORITY_LABEL[levels[levels.length - 1]!] ?? levels[levels.length - 1]
  return levels.length === 1 ? first : `${first} to ${last}`
}

export function collectionMeta(collection: InterviewCollection) {
  const counts = collection.questionCounts
  return [
    seniorityRange(collection.seniority),
    `${counts.short}–${counts.long} questions`,
    collection.executable ? 'live coding' : 'conceptual and code reading',
  ].join(' · ')
}

function stageFor(collection: InterviewCollection, history: InterviewHistoryEntry[]): ProgressStage {
  const sessions = history.filter((entry) => entry.blueprintId === collection.id)
  if (sessions.some((entry) => entry.completed)) return 'completed'
  return sessions.length > 0 ? 'in_progress' : 'not_started'
}

/** Interview uses the shared two-column catalog: collection types left, interviews right, history below. */
export function InterviewCatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const catalog = useInterviewCatalog()
  const user = useCurrentUser()
  const history = useInterviewHistory()
  const collections = useMemo(() => catalog.data?.collections ?? [], [catalog.data])
  const groups = GROUPS.filter((group) => collections.some((collection) => collection.collectionType === group.id))

  const rawGroup = searchParams.get('topic') ?? ''
  const activeGroup = groups.some((group) => group.id === rawGroup) ? rawGroup : (groups[0]?.id ?? '')
  useEffect(() => {
    if (groups.length === 0 || rawGroup === activeGroup) return
    setSearchParams((prev) => { const next = new URLSearchParams(prev); next.set('topic', activeGroup); return next }, { replace: true })
  }, [groups.length, rawGroup, activeGroup, setSearchParams])

  const topics = groups.map((group) => ({
    id: group.id,
    title: group.title,
    to: `/interview?topic=${group.id}`,
    progress: aggregateProgress(collections.filter((collection) => collection.collectionType === group.id).map((collection) => ({ stage: stageFor(collection, history.entries) }))),
  }))
  const visible = collections.filter((collection) => collection.collectionType === activeGroup)

  if (catalog.isLoading) return <AppShell><div className="page-frame"><LoadingState label="Loading interviews…" /></div></AppShell>
  if (!catalog.data) return <AppShell><div className="page-frame"><ErrorState message="The interview catalog could not be loaded." retry={() => void catalog.refetch()} /></div></AppShell>

  return (
    <AppShell>
      <CatalogLayout
        title="Mock Interviews"
        navigationTitle="Interview types"
        contentTitle="Interviews"
        progressTitle="Interview practice"
        topics={topics}
        activeId={activeGroup}
        footer={<InterviewHistorySection entries={history.entries} />}
      >
        {user.data ? <ResumeControl /> : null}
        <ol className="catalog-items">
          {visible.map((collection) => {
            const stage = stageFor(collection, history.entries)
            const active = history.entries.find((entry) => entry.blueprintId === collection.id && !entry.completed)
            return (
              <CatalogItemRow
                key={collection.id}
                to={active ? interviewEntryHref(active) : `/interview/setup/${collection.id}`}
                title={collection.title}
                description={collection.summary}
                meta={collectionMeta(collection)}
                stage={stage}
                statusLabel={active ? 'Resume' : stage === 'completed' ? 'Retake' : 'Start'}
              />
            )
          })}
        </ol>
        {visible.length === 0 ? <p className="filter-empty">No interviews of this type yet.</p> : null}
      </CatalogLayout>
    </AppShell>
  )
}

function InterviewHistorySection({ entries }: { entries: InterviewHistoryEntry[] }) {
  return (
    <section className="catalog-progress interview-history-summary" aria-labelledby="interview-history-heading">
      <div className="catalog-progress-heading">
        <h2 id="interview-history-heading">Recent interviews</h2>
        {entries.length > 0 ? <Link to="/interview/history">All history</Link> : null}
      </div>
      {entries.length === 0
        ? <p className="catalog-progress-summary">Your interviews appear here, with a review for each one.</p>
        : (
          <ul className="interview-history-list">
            {entries.slice(0, 5).map((entry) => (
              <li key={entry.id}>
                <Link to={interviewEntryHref(entry)}>{entry.title}</Link>
                <span>{formatInterviewDate(entry.startedAt)}</span>
                <span>{entry.completed ? `${entry.correct !== undefined ? `${entry.correct} correct · ` : ''}${entry.answered} of ${entry.total} answered` : `In progress · ${entry.answered} of ${entry.total}`}</span>
                {entry.where === 'device' ? <span className="interview-chip">On this device</span> : null}
              </li>
            ))}
          </ul>
        )}
    </section>
  )
}
