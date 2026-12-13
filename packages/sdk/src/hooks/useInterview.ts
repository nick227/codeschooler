import { useQuery } from '@tanstack/react-query'
import { getApiClient, unwrap } from '../client'
import type { components } from '../generated/types'

type Schemas = components['schemas']
export type InterviewCatalog = Schemas['InterviewCatalog']
export type InterviewCollection = Schemas['InterviewCollection']
export type InterviewOptions = Schemas['InterviewOptions']
export type InterviewScript = Schemas['InterviewScript']
export type InterviewPlanData = Schemas['InterviewPlan']
export type InterviewItemData = Schemas['InterviewItem']
export type InterviewQuestionData = Schemas['InterviewQuestion']
export type InterviewAnswer = Schemas['InterviewAnswer']
export type InterviewResponseInput = Schemas['InterviewResponseInput']
export type InterviewEvaluation = Schemas['InterviewEvaluation']
export type InterviewCoaching = Schemas['InterviewCoaching']
export type InterviewConversationEntry = Schemas['InterviewConversationEntry']
export type InterviewSession = Schemas['InterviewSession']
export type InterviewSessionDetail = Schemas['InterviewSessionDetail']
export type InterviewSummary = Schemas['InterviewSummary']
export type InterviewReview = Schemas['InterviewReview']
export type InterviewLocalInput = Schemas['InterviewLocalInput']
export type InterviewHint = Schemas['InterviewHint']

const sessionPath = (sessionId: string) => ({ params: { path: { sessionId } } })

/** Imperative interview API. Anonymous calls store nothing on the server. */
export const interviewApi = {
  plan: async (body: InterviewOptions) => unwrap(await getApiClient().POST('/interview/plans', { body })).data,
  evaluate: async (response: InterviewResponseInput, coach: boolean) => unwrap(await getApiClient().POST('/interview/evaluations', { body: { response, coach } })).data,
  hint: async (itemId: string, level: number) => unwrap(await getApiClient().POST('/interview/hints', { body: { itemId, level } })).data,
  reviewLocal: async (body: InterviewLocalInput) => unwrap(await getApiClient().POST('/interview/reviews', { body })).data,
  createSession: async (body: InterviewOptions) => unwrap(await getApiClient().POST('/interview/sessions', { body })).data,
  importLocal: async (body: InterviewLocalInput) => unwrap(await getApiClient().POST('/interview/sessions/import', { body })).data,
  getSession: async (sessionId: string) => unwrap(await getApiClient().GET('/interview/sessions/{sessionId}', sessionPath(sessionId))).data,
  deleteSession: async (sessionId: string) => unwrap(await getApiClient().DELETE('/interview/sessions/{sessionId}', sessionPath(sessionId))).data,
  recordResponse: async (sessionId: string, body: InterviewResponseInput) => unwrap(await getApiClient().POST('/interview/sessions/{sessionId}/responses', { ...sessionPath(sessionId), body })).data,
  saveTranscript: async (sessionId: string, transcript: InterviewConversationEntry[], currentIndex?: number) => unwrap(await getApiClient().PUT('/interview/sessions/{sessionId}/transcript', { ...sessionPath(sessionId), body: { transcript, ...(currentIndex !== undefined ? { currentIndex } : {}) } })).data,
  complete: async (sessionId: string, transcript: InterviewConversationEntry[]) => unwrap(await getApiClient().POST('/interview/sessions/{sessionId}/complete', { ...sessionPath(sessionId), body: { transcript } })).data,
  review: async (sessionId: string) => unwrap(await getApiClient().GET('/interview/sessions/{sessionId}/review', sessionPath(sessionId))).data,
}

export function useInterviewCatalog() {
  return useQuery({
    queryKey: ['interview', 'catalog'],
    queryFn: async () => unwrap(await getApiClient().GET('/interview/catalog')).data,
  })
}

export function useInterviewSessions(enabled: boolean) {
  return useQuery({
    queryKey: ['interview', 'sessions'],
    enabled,
    queryFn: async () => unwrap(await getApiClient().GET('/interview/sessions')).data,
  })
}
