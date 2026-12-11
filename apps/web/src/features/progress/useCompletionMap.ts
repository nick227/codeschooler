import { useMemo, useSyncExternalStore } from 'react'
import { useCurrentUser, useProgressList } from '@code-trainer/sdk'
import { localDraftRepository } from '../workspace/persistence/LocalDraftRepository'
import { aggregateProgress, type GroupProgress, type ItemProgress, type ProgressStage } from './progressStatus'

interface ProgressRecord {
  stage: ProgressStage
  completedAt?: string
}

export function useCompletionMap() {
  const currentUser = useCurrentUser()
  const progress = useProgressList(Boolean(currentUser.data))
  const localEpoch = useSyncExternalStore(
    (onStoreChange) => localDraftRepository.subscribeCompletions(onStoreChange),
    () => localDraftRepository.getCompletionEpoch(),
    () => 0,
  )

  const records = useMemo(() => {
    const map = new Map<string, ProgressRecord>()

    for (const id of localDraftRepository.listDraftIds()) {
      map.set(id, { stage: 'in_progress' })
    }

    if (currentUser.data && progress.data) {
      for (const row of progress.data) {
        if (row.status === 'COMPLETED') {
          map.set(row.challengeId, {
            stage: 'completed',
            completedAt: row.completedAt ?? undefined,
          })
        } else if (row.status === 'IN_PROGRESS') {
          const existing = map.get(row.challengeId)
          if (existing?.stage !== 'completed') {
            map.set(row.challengeId, { stage: 'in_progress' })
          }
        }
      }
    }

    for (const id of localDraftRepository.listCompletedIds()) {
      const local = localDraftRepository.getCompletion(id)
      const existing = map.get(id)
      map.set(id, {
        stage: 'completed',
        completedAt: existing?.completedAt ?? local?.completedAt,
      })
    }

    return map
  }, [currentUser.data, progress.data, localEpoch])

  const getProgress = (id: string): ItemProgress => {
    const record = records.get(id)
    if (!record) return { stage: 'not_started' }
    return { stage: record.stage, completedAt: record.completedAt }
  }

  const getGroupProgress = (ids: string[]): GroupProgress =>
    aggregateProgress(ids.map((id) => getProgress(id)))

  return {
    completedIds: new Set(
      [...records.entries()].filter(([, record]) => record.stage === 'completed').map(([id]) => id),
    ),
    isCompleted: (id: string) => records.get(id)?.stage === 'completed',
    areAllCompleted: (ids: string[]) => ids.length > 0 && ids.every((id) => records.get(id)?.stage === 'completed'),
    getProgress,
    getGroupProgress,
    isLoading: Boolean(currentUser.data) && progress.isLoading,
  }
}
