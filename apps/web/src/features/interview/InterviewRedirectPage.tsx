import { useEffect, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'
const TRACK_ID = 'javascript-fundamentals'

type TrackSection = {
  id: string
  challengeIds?: string[]
}

function normalizeChallengeId(raw: string): string[] {
  if (raw.endsWith('-001')) return [raw]
  return [`${raw}-001`, raw]
}

/** Legacy /interview/:id routes redirect to the Learn owner of that challenge. */
export function InterviewRedirectPage() {
  const { challengeId = '' } = useParams()
  const [target, setTarget] = useState<string | null>(null)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function resolve() {
      const candidates = normalizeChallengeId(challengeId)
      const trackResponse = await fetch(`${API_URL}/tracks/${TRACK_ID}`, { credentials: 'include' })
      if (!trackResponse.ok) {
        if (!cancelled) setMissing(true)
        return
      }
      const track = (await trackResponse.json() as { data: { sections: TrackSection[] } }).data
      for (const candidate of candidates) {
        const section = track.sections.find((item) => item.challengeIds?.includes(candidate))
        if (section) {
          if (!cancelled) setTarget(`/learn/${TRACK_ID}/${section.id}/${candidate}`)
          return
        }
      }
      if (!cancelled) setMissing(true)
    }
    void resolve()
    return () => { cancelled = true }
  }, [challengeId])

  if (target) return <Navigate to={target} replace />

  return (
    <AppShell>
      <div className="page-frame">
        {missing ? (
          <ErrorState message="This interview challenge has moved. Open Learn to continue practicing." />
        ) : (
          <LoadingState label="Finding this challenge in Learn…" />
        )}
      </div>
    </AppShell>
  )
}
