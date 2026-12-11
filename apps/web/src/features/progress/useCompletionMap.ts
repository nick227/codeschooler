import { useMemo, useSyncExternalStore } from 'react'
import { useCurrentUser, useProgressList } from '@code-trainer/sdk'
import { localDraftRepository } from '../workspace/persistence/LocalDraftRepository'

export function useCompletionMap() {
  const currentUser = useCurrentUser()
  const progress = useProgressList(Boolean(currentUser.data))
  const localEpoch = useSyncExternalStore(
    (onStoreChange) => localDraftRepository.subscribeCompletions(onStoreChange),
    () => localDraftRepository.getCompletionEpoch(),
    () => 0,
  )

  const completedIds = useMemo(() => {
    const ids = new Set<string>()
    for (const id of localDraftRepository.listCompletedIds()) ids.add(id)
    if (currentUser.data && progress.data) {
      for (const row of progress.data) {
        if (row.status === 'COMPLETED') ids.add(row.challengeId)
      }
    }
    return ids
  }, [currentUser.data, progress.data, localEpoch])

  return {
    completedIds,
    isCompleted: (id: string) => completedIds.has(id),
    areAllCompleted: (ids: string[]) => ids.length > 0 && ids.every((id) => completedIds.has(id)),
    isLoading: Boolean(currentUser.data) && progress.isLoading,
  }
}
