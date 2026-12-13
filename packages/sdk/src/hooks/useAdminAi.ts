import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { getApiClient, unwrap } from '../client'
import type { components } from '../generated/types'

type Schemas = components['schemas']
export type AiUsageReport = Schemas['AiUsageReport']
export type AiFeatureUsage = Schemas['AiFeatureUsage']
export type AiLedgerEntry = Schemas['AiLedgerEntry']
export type AiLedgerStatus = AiLedgerEntry['status']

/** AI spend and usage for one month (administrators only). Reads the ledger; never calls AI. */
export function useAdminAiUsage(period?: string) {
  return useQuery({
    queryKey: ['adminAiUsage', period ?? 'current'],
    retry: false,
    queryFn: async () => unwrap(await getApiClient().GET('/admin/ai/usage', { params: { query: period ? { period } : {} } })).data,
  })
}

/** Ledger rows, newest first, one page at a time (administrators only). */
export function useAdminAiLedger(filters: { period?: string; feature?: string; status?: AiLedgerStatus }, enabled = true) {
  return useInfiniteQuery({
    queryKey: ['adminAiLedger', filters],
    enabled,
    retry: false,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => unwrap(await getApiClient().GET('/admin/ai/ledger', { params: { query: { ...filters, ...(pageParam ? { cursor: pageParam } : {}), limit: 50 } } })).data,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  })
}

export type AdminAuditEvent = Schemas['AdminAuditEvent']

/** Administrative audit trail, newest first (administrators only). */
export function useAdminAudit(result?: AdminAuditEvent['result']) {
  return useInfiniteQuery({
    queryKey: ['adminAudit', result ?? 'all'],
    retry: false,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => unwrap(await getApiClient().GET('/admin/audit', { params: { query: { ...(result ? { result } : {}), ...(pageParam ? { cursor: pageParam } : {}), limit: 50 } } })).data,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  })
}
