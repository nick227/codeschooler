import { useCallback, useMemo, useState } from 'react'
import { useCurrentUser, useInterviewSessions } from '@code-trainer/sdk'
import { interviewStore } from './interviewStore'

export interface InterviewHistoryEntry {
  id: string
  title: string
  blueprintId: string
  startedAt: string
  completed: boolean
  answered: number
  total: number
  /** 'saved' sessions live on the server; 'device' sessions only on this device. */
  where: 'saved' | 'device'
  correct?: number
}

/** Saved sessions (signed in) plus on-device sessions that were not saved yet. */
export function useInterviewHistory() {
  const user = useCurrentUser()
  const signedIn = Boolean(user.data)
  const sessions = useInterviewSessions(signedIn)
  // Device storage is not reactive; bump this after changing it.
  const [deviceVersion, setDeviceVersion] = useState(0)
  const reloadDevice = useCallback(() => setDeviceVersion((value) => value + 1), [])
  const entries = useMemo<InterviewHistoryEntry[]>(() => {
    const saved = (sessions.data ?? []).map((session) => ({
      id: session.id,
      title: session.title,
      blueprintId: session.blueprintId,
      startedAt: session.startedAt,
      completed: session.status === 'completed',
      answered: session.answered,
      total: session.total,
      where: 'saved' as const,
      ...(session.summary ? { correct: session.summary.correct } : {}),
    }))
    const local = interviewStore.list()
      .filter((entry) => entry.kind === 'local' && !entry.savedAs)
      .map((entry) => ({ id: entry.id, title: entry.title, blueprintId: entry.blueprintId, startedAt: entry.startedAt, completed: entry.completed, answered: entry.answered, total: entry.total, where: 'device' as const }))
    return [...saved, ...local].sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  }, [sessions.data, deviceVersion])
  return { entries, signedIn, loading: user.isLoading || (signedIn && sessions.isLoading), refetch: sessions.refetch, reloadDevice }
}

export const interviewEntryHref = (entry: Pick<InterviewHistoryEntry, 'id' | 'completed'>) =>
  entry.completed ? `/interview/review/${entry.id}` : `/interview/room/${entry.id}`

export function formatInterviewDate(iso: string) {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}
