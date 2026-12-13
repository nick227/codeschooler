import { createHash } from 'node:crypto'
import { db } from '@code-trainer/db'
import { type AiGateway, utcPeriod } from './gateway'
import { AI_FEATURES, type AiFeature } from './types'

// Administrative AI usage (docs/28 §7). Built only from the gateway's own
// records: the AiRequest ledger, the AiBudget row and the AiCacheHit counter.
// Never reads prompts, answers, résumés or outputs, and makes no AI request.

const LEDGER_STATUSES = ['reserved', 'succeeded', 'failed', 'ambiguous'] as const
type LedgerStatus = (typeof LEDGER_STATUSES)[number]

/** A reserved row older than this never settled (for example, the server stopped mid-request). */
const UNSETTLED_AFTER_MS = 10 * 60_000

const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/

export function isPeriod(value: unknown): value is string {
  return typeof value === 'string' && PERIOD.test(value)
}

function monthRange(period: string): { start: Date; end: Date } {
  const [year, month] = period.split('-').map(Number) as [number, number]
  return { start: new Date(Date.UTC(year, month - 1, 1)), end: new Date(Date.UTC(year, month, 1)) }
}

/** A stable, non-reversible reference, enough to tell requests from the same account apart. */
export function accountRef(userId: string): string {
  return createHash('sha256').update(`ai-admin:${userId}`).digest('hex').slice(0, 10)
}

const percentile = (sorted: number[], p: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]! : 0)

interface Totals {
  requests: { total: number; succeeded: number; failed: number; ambiguous: number; inFlight: number; unsettled: number }
  tokens: { input: number; cachedInput: number; output: number }
  costMicros: number
  inFlightReservedMicros: number
  cacheHits: number
  latency: { meanMs: number; p95Ms: number }
}

const emptyTotals = (): Totals => ({
  requests: { total: 0, succeeded: 0, failed: 0, ambiguous: 0, inFlight: 0, unsettled: 0 },
  tokens: { input: 0, cachedInput: 0, output: 0 },
  costMicros: 0,
  inFlightReservedMicros: 0,
  cacheHits: 0,
  latency: { meanMs: 0, p95Ms: 0 },
})

export async function aiUsageReport(gateway: AiGateway, period: string = utcPeriod(new Date()), now: Date = new Date()) {
  const { start, end } = monthRange(period)
  const window = { createdAt: { gte: start, lt: end } }
  const [budget, rows, hits, periods, accounts] = await Promise.all([
    db.aiBudget.findUnique({ where: { period } }),
    db.aiRequest.findMany({
      where: window,
      select: { feature: true, status: true, costMicros: true, reservedMicros: true, inputTokens: true, cachedInputTokens: true, outputTokens: true, latencyMs: true, createdAt: true },
    }),
    db.aiCacheHit.findMany({ where: { period } }),
    db.aiBudget.findMany({ select: { period: true }, orderBy: { period: 'desc' }, take: 24 }),
    db.aiRequest.groupBy({ by: ['userId'], where: window }),
  ])

  const byFeature = new Map<string, Totals>(AI_FEATURES.map((feature) => [feature, emptyTotals()]))
  const latencies = new Map<string, number[]>()
  const all = emptyTotals()
  const allLatencies: number[] = []
  for (const row of rows) {
    const totals = byFeature.get(row.feature) ?? emptyTotals()
    byFeature.set(row.feature, totals)
    for (const target of [totals, all]) {
      target.requests.total += 1
      if (row.status === 'reserved') {
        target.requests.inFlight += 1
        target.inFlightReservedMicros += Number(row.reservedMicros)
        if (now.getTime() - row.createdAt.getTime() > UNSETTLED_AFTER_MS) target.requests.unsettled += 1
      } else if (row.status === 'succeeded' || row.status === 'failed' || row.status === 'ambiguous') {
        target.requests[row.status] += 1
      }
      target.tokens.input += row.inputTokens
      target.tokens.cachedInput += row.cachedInputTokens
      target.tokens.output += row.outputTokens
      target.costMicros += Number(row.costMicros)
    }
    if (row.status !== 'reserved') {
      const list = latencies.get(row.feature) ?? []
      list.push(row.latencyMs)
      latencies.set(row.feature, list)
      allLatencies.push(row.latencyMs)
    }
  }
  for (const hit of hits) {
    const totals = byFeature.get(hit.feature) ?? emptyTotals()
    byFeature.set(hit.feature, totals)
    totals.cacheHits += hit.hits
    all.cacheHits += hit.hits
  }
  const latency = (list: number[]) => {
    const sorted = [...list].sort((a, b) => a - b)
    return { meanMs: sorted.length ? Math.round(sorted.reduce((t, v) => t + v, 0) / sorted.length) : 0, p95Ms: percentile(sorted, 95) }
  }
  for (const [feature, totals] of byFeature) totals.latency = latency(latencies.get(feature) ?? [])
  all.latency = latency(allLatencies)

  const capMicros = Math.floor(gateway.config.monthlyBudgetUsd * 1_000_000)
  const spentMicros = Number(budget?.spentMicros ?? 0n)
  const reservedMicros = Number(budget?.reservedMicros ?? 0n)
  const { config } = gateway

  return {
    period,
    generatedAt: now.toISOString(),
    periods: [...new Set([utcPeriod(now), ...periods.map((row: { period: string }) => row.period)])].sort().reverse(),
    config: {
      enabled: config.enabled,
      provider: config.provider,
      access: config.access,
      internalAccounts: config.internalUserIds.length,
    },
    budget: { capMicros, spentMicros, reservedMicros, remainingMicros: Math.max(0, capMicros - spentMicros - reservedMicros) },
    accounts: accounts.length,
    features: AI_FEATURES.map((feature: AiFeature) => {
      const policy = gateway.policy(feature)
      const price = config.models[policy.model]
      return {
        feature,
        enabled: config.enabled && policy.enabled,
        modelApproved: price !== undefined,
        model: policy.model,
        price: price ?? null,
        promptVersion: policy.promptVersion,
        dailyQuota: policy.dailyQuota,
        monthlyQuota: policy.monthlyQuota,
        maxOutputTokens: policy.maxOutputTokens,
        consent: policy.consent,
        ...byFeature.get(feature)!,
      }
    }),
    totals: all,
  }
}

export interface LedgerQuery {
  period?: string
  feature?: string
  status?: string
  cursor?: string
  limit?: number
}

/** Ledger rows for one month, newest first. Accounts appear only as a non-reversible reference. */
export async function aiLedger(query: LedgerQuery, now: Date = new Date()) {
  const period = isPeriod(query.period) ? query.period : utcPeriod(now)
  const { start, end } = monthRange(period)
  const limit = Math.min(Math.max(Math.floor(query.limit ?? 50), 1), 200)
  const feature = (AI_FEATURES as readonly string[]).includes(query.feature ?? '') ? query.feature : undefined
  const status = (LEDGER_STATUSES as readonly string[]).includes(query.status ?? '') ? (query.status as LedgerStatus) : undefined
  const rows = await db.aiRequest.findMany({
    where: { createdAt: { gte: start, lt: end }, ...(feature ? { feature } : {}), ...(status ? { status } : {}) },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    select: {
      id: true, userId: true, feature: true, provider: true, model: true, promptVersion: true, status: true, failure: true,
      reservedMicros: true, costMicros: true, inputTokens: true, cachedInputTokens: true, outputTokens: true, latencyMs: true, createdAt: true, settledAt: true,
    },
  })
  const page = rows.slice(0, limit)
  return {
    period,
    entries: page.map(({ userId, reservedMicros, costMicros, createdAt, settledAt, ...row }: (typeof rows)[number]) => ({
      ...row,
      account: accountRef(userId),
      reservedMicros: Number(reservedMicros),
      costMicros: Number(costMicros),
      createdAt: createdAt.toISOString(),
      settledAt: settledAt ? settledAt.toISOString() : null,
      unsettled: row.status === 'reserved' && now.getTime() - createdAt.getTime() > UNSETTLED_AFTER_MS,
    })),
    nextCursor: rows.length > limit ? page[page.length - 1]!.id : null,
  }
}
