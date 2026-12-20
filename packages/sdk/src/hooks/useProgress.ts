import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiClient, unwrap } from '../client'
import type { components } from '../generated/types'

type AttemptInput = components['schemas']['AttemptInput']

export function useProgressList(enabled = true) {
  return useQuery({
    queryKey: ['progress', 'list'],
    queryFn: async () => unwrap(await getApiClient().GET('/progress')).data,
    enabled,
  })
}

export function useProgressSummary() {
  return useQuery({
    queryKey: ['progress', 'summary'],
    queryFn: async () => unwrap(await getApiClient().GET('/progress/summary')).data,
  })
}

export function useSubmitAttempt() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: AttemptInput) => unwrap(await getApiClient().POST('/attempts', { body })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['progress'] })
      queryClient.invalidateQueries({ queryKey: ['community'] })
    },
  })
}

type ProjectSnapshotBody = components['schemas']['ProjectSnapshot']

/** Imperative client for multi-file project drafts (sync engine calls this; no per-keystroke requests). */
export const projectDraftApi = {
  async get(projectId: string) {
    return unwrap(await getApiClient().GET('/project-drafts/{projectId}', { params: { path: { projectId } } })).data ?? null
  },
  async put(projectId: string, snapshot: ProjectSnapshotBody, baseVersion: number | null) {
    return unwrap(
      await getApiClient().PUT('/project-drafts/{projectId}', {
        params: { path: { projectId } },
        body: { snapshot, baseVersion },
      }),
    ).data
  },
}
