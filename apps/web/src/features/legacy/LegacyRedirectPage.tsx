import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { getApiClient } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'

type Resolution = { kind: 'pending' } | { kind: 'target'; to: string } | { kind: 'fallback' } | { kind: 'missing' }

/** Where an id lives in Learn (retired Interview/Projects content), via the API. */
async function learnTarget(id: string): Promise<string | null> {
  const { data } = await getApiClient().GET('/legacy/locations/{legacyId}', { params: { path: { legacyId: id } } })
  if (!data) return null
  const { trackId, sectionId, challengeId } = data.data
  return challengeId ? `/learn/${trackId}/${sectionId}/${challengeId}` : `/learn/${trackId}/${sectionId}`
}

/** Application projects: an old per-challenge link opens the multi-file workspace. */
async function projectTarget(id: string): Promise<string | null> {
  const { data } = await getApiClient().GET('/modes/{mode}', { params: { path: { mode: 'projects' } } })
  const items = data?.data.items ?? []
  const owner = items.find((item) => item.id === id || (item.milestoneChallengeIds ?? []).includes(id))
  return owner ? `/projects/v2/${owner.id}` : null
}

interface LegacyRedirectPageProps {
  /** Old Projects links may still belong to a current application project. */
  source: 'interview' | 'projects'
  /** Rendered when the id is not legacy content (keeps current routes working). */
  fallback?: ReactNode
}

/** Old /interview/:id and /projects/:id links redirect to wherever that content lives now. */
export function LegacyRedirectPage({ source, fallback }: LegacyRedirectPageProps) {
  const params = useParams()
  const id = params.challengeId ?? params.itemId ?? ''
  const [resolution, setResolution] = useState<Resolution>({ kind: 'pending' })
  const hasFallback = fallback !== undefined

  useEffect(() => {
    let cancelled = false
    async function resolve() {
      const to = (await learnTarget(id)) ?? (source === 'projects' && !hasFallback ? await projectTarget(id) : null)
      if (cancelled) return
      if (to) setResolution({ kind: 'target', to })
      else setResolution({ kind: hasFallback ? 'fallback' : 'missing' })
    }
    setResolution({ kind: 'pending' })
    resolve().catch(() => { if (!cancelled) setResolution({ kind: 'missing' }) })
    return () => { cancelled = true }
  }, [id, source, hasFallback])

  if (resolution.kind === 'target') return <Navigate to={resolution.to} replace />
  if (resolution.kind === 'fallback') return <>{fallback}</>

  const home = source === 'interview' ? { to: '/learn', label: 'Open Learn' } : { to: '/projects', label: 'Browse projects' }
  return (
    <AppShell>
      <div className="page-frame">
        {resolution.kind === 'missing' ? (
          <>
            <ErrorState message="This page has moved and we could not find its new home." />
            <p><Link to={home.to}>{home.label}</Link></p>
          </>
        ) : (
          <LoadingState label="Finding where this moved…" />
        )}
      </div>
    </AppShell>
  )
}
