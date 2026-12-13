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

export type ConsultationOverview = Schemas['ConsultationOverview']
export type ConsultationStep = Schemas['ConsultationStep']
export type ResumeFinding = Schemas['ResumeFinding']

const CONSULTATION_KEY = ['resume', 'consultation'] as const

/** Consultation state, the redacted preview and AI availability. Never calls AI. */
export function useConsultation(enabled: boolean) {
  return useQuery({
    queryKey: CONSULTATION_KEY,
    enabled,
    queryFn: async () => unwrap(await getApiClient().GET('/resume/consultation')).data,
  })
}

/** Imperative consultation API. Only `analyze` and `summarize` can make an AI request, and only when called. */
export const consultationApi = {
  analyze: async () => unwrap(await getApiClient().POST('/resume/analysis')).data,
  editFinding: async (findingId: string, body: { dismissed?: boolean; correction?: string | null }) =>
    unwrap(await getApiClient().PUT('/resume/findings/{findingId}', { params: { path: { findingId } }, body })).data,
  start: async () => unwrap(await getApiClient().POST('/resume/consultation')).data,
  save: async (body: { transcript: Schemas['InterviewConversationEntry'][]; answers: Record<string, string>; currentIndex: number; completed?: boolean }) => {
    const { response } = await getApiClient().PUT('/resume/consultation', { body })
    if (!response.ok) throw new Error('The consultation could not be saved.')
  },
  summarize: async () => unwrap(await getApiClient().POST('/resume/consultation/summary')).data,
  grantConsent: async () => unwrap(await getApiClient().PUT('/ai/consent/{scope}', { params: { path: { scope: 'resume' } } })).data,
  revokeConsent: async () => unwrap(await getApiClient().DELETE('/ai/consent/{scope}', { params: { path: { scope: 'resume' } } })).data,
}

export function useConsultationMutation<T extends unknown[]>(fn: (...args: T) => Promise<ConsultationOverview | void>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (args: T) => fn(...args),
    onSuccess: (data) => { if (data) client.setQueryData(CONSULTATION_KEY, data); else void client.invalidateQueries({ queryKey: CONSULTATION_KEY }) },
  })
}
