import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiClient, unwrap } from '../client'
import type { components } from '../generated/types'

type Schemas = components['schemas']
export type ResumeInfo = Schemas['ResumeInfo']
export type AiStatus = Schemas['AiStatus']

const RESUME_KEY = ['resume'] as const

/** The signed-in candidate's résumé metadata (never its text), or null. */
export function useResume(enabled: boolean) {
  return useQuery({
    queryKey: RESUME_KEY,
    enabled,
    queryFn: async () => unwrap(await getApiClient().GET('/resume')).data ?? null,
  })
}

/** Uploads or replaces the résumé. Uploading never calls AI. */
export function useUploadResume() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: { filename: string; contentType: string; data: string }) => unwrap(await getApiClient().PUT('/resume', { body })).data,
    onSuccess: (data) => client.setQueryData(RESUME_KEY, data),
  })
}

/** Deletes the résumé and everything derived from it. */
export function useDeleteResume() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { response } = await getApiClient().DELETE('/resume')
      if (!response.ok) throw new Error('The résumé could not be deleted.')
    },
    onSuccess: () => { client.setQueryData(RESUME_KEY, null); void client.invalidateQueries({ queryKey: ['ai'] }) },
  })
}
