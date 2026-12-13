import { randomBytes, randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { db } from '@code-trainer/db'
import { buildApp } from '../app'
import { loadAiConfig } from './config'
import { AiGateway } from './gateway'
import { MockProvider } from './providers/mock'
import { accountRef, aiLedger, aiUsageReport } from './admin'
import { setAiGateway } from '.'

// AI Usage administration (docs/28 §7): ledger-only reporting, no content,
// administrators only. Uses a far-future month so real data never mixes in.

const PERIOD = '2093-06'
const at = (day: number, hour = 12) => new Date(Date.UTC(2093, 5, day, hour))
const NOW = at(20)

const users: string[] = []
async function account(role: 'LEARNER' | 'ADMIN' = 'LEARNER') {
  const user = await db.user.create({ data: { email: `ai-admin-${randomUUID()}@test.local`, passwordHash: 'x', displayName: 'Admin test', role } })
  users.push(user.id)
  const token = randomBytes(24).toString('hex')
  await db.session.create({ data: { token, userId: user.id, expiresAt: new Date(Date.now() + 3600_000) } })
  return { userId: user.id, headers: { authorization: `Bearer ${token}` } }
}

type Row = { feature: string; status: string; cost?: number; reserved?: number; tokens?: [number, number, number]; latencyMs?: number; createdAt?: Date; failure?: string }
async function ledgerRow(userId: string, row: Row) {
  return db.aiRequest.create({
    data: {
      userId, feature: row.feature, evidenceKey: 'e'.repeat(64), provider: 'openai', model: 'gpt-6-luna', promptVersion: 'p-1', status: row.status, failure: row.failure ?? null,
      reservedMicros: BigInt(row.reserved ?? 2500), costMicros: BigInt(row.cost ?? 0),
      inputTokens: row.tokens?.[0] ?? 0, cachedInputTokens: row.tokens?.[1] ?? 0, outputTokens: row.tokens?.[2] ?? 0,
      latencyMs: row.latencyMs ?? 0, createdAt: row.createdAt ?? at(10),
    },
  })
}

function gateway(): AiGateway {
  return new AiGateway({ ...loadAiConfig({ AI_ENABLED: 'true', AI_PROVIDER: 'openai', AI_MONTHLY_BUDGET_USD: '5', AI_INTERNAL_USER_IDS: 'a,b' }) }, new MockProvider(), () => NOW)
}

let app: FastifyInstance
let candidate: string
beforeAll(async () => {
  app = await buildApp()
  candidate = (await account()).userId
  await cleanup()
  await db.aiBudget.create({ data: { period: PERIOD, spentMicros: 34_000n, reservedMicros: 2_500n } })
  await db.aiCacheHit.create({ data: { period: PERIOD, feature: 'interview-assessment', hits: 4 } })
  await ledgerRow(candidate, { feature: 'interview-assessment', status: 'succeeded', cost: 720, tokens: [1648, 0, 1117], latencyMs: 5800, createdAt: at(2) })
  await ledgerRow(candidate, { feature: 'interview-assessment', status: 'succeeded', cost: 600, tokens: [1500, 200, 900], latencyMs: 4200, createdAt: at(3) })
  await ledgerRow(candidate, { feature: 'interview-assessment', status: 'failed', failure: 'invalid-output: malformed gap', cost: 300, tokens: [1400, 0, 400], latencyMs: 3000, createdAt: at(4) })
  await ledgerRow(candidate, { feature: 'resume-analysis', status: 'succeeded', cost: 1290, tokens: [923, 0, 2403], latencyMs: 11044, createdAt: at(5) })
  await ledgerRow(candidate, { feature: 'resume-analysis', status: 'ambiguous', failure: 'timeout', cost: 2550, reserved: 2550, latencyMs: 60000, createdAt: at(6) })
  // Reserved long ago and never settled, and one genuinely in flight.
  await ledgerRow(candidate, { feature: 'consultation-summary', status: 'reserved', reserved: 1470, createdAt: at(7) })
  await ledgerRow(candidate, { feature: 'consultation-summary', status: 'reserved', reserved: 1000, createdAt: new Date(NOW.getTime() - 60_000) })
  // Another month, which must not count.
  await ledgerRow(candidate, { feature: 'interview-assessment', status: 'succeeded', cost: 999_999, createdAt: new Date(Date.UTC(2093, 6, 1, 0, 1)) })
})

async function cleanup() {
  await db.aiRequest.deleteMany({ where: { createdAt: { gte: at(1, 0), lt: new Date(Date.UTC(2093, 7, 1)) } } })
  await db.aiBudget.deleteMany({ where: { period: { in: [PERIOD, '2093-07'] } } })
  await db.aiCacheHit.deleteMany({ where: { period: PERIOD } })
}

afterAll(async () => {
  setAiGateway(undefined)
  await cleanup()
  await db.session.deleteMany({ where: { userId: { in: users } } })
  await db.user.deleteMany({ where: { id: { in: users } } })
  await app.close()
})

describe('AI usage report (docs/28 §7)', () => {
  it('summarizes one month of the ledger by feature, with budget, cache hits and latency', async () => {
    const report = await aiUsageReport(gateway(), PERIOD, NOW)
    expect(report.budget).toEqual({ capMicros: 5_000_000, spentMicros: 34_000, reservedMicros: 2_500, remainingMicros: 4_963_500 })
    expect(report.config).toEqual({ enabled: true, provider: 'openai', access: 'internal', internalAccounts: 2 })
    expect(report.accounts).toBe(1)

    const feedback = report.features.find((row) => row.feature === 'interview-assessment')!
    expect(feedback).toMatchObject({
      enabled: true, modelApproved: true, model: 'gpt-6-luna', dailyQuota: 2, monthlyQuota: 3,
      requests: { total: 3, succeeded: 2, failed: 1, ambiguous: 0, inFlight: 0, unsettled: 0 },
      tokens: { input: 4548, cachedInput: 200, output: 2417 },
      costMicros: 1620, cacheHits: 4,
      latency: { meanMs: 4333, p95Ms: 5800 },
    })
    const resume = report.features.find((row) => row.feature === 'resume-analysis')!
    expect(resume.requests).toMatchObject({ succeeded: 1, ambiguous: 1 })
    expect(resume.costMicros).toBe(3840)
    const summary = report.features.find((row) => row.feature === 'consultation-summary')!
    expect(summary.requests).toMatchObject({ total: 2, inFlight: 2, unsettled: 1 })
    expect(summary.inFlightReservedMicros).toBe(2470)

    expect(report.totals.requests).toMatchObject({ total: 7, succeeded: 3, failed: 1, ambiguous: 1, unsettled: 1 })
    expect(report.totals.costMicros).toBe(5460)
    expect(report.totals.cacheHits).toBe(4)
    expect(report.periods).toContain(PERIOD)
  })

  it('reports an empty month as zeros, not errors', async () => {
    const report = await aiUsageReport(gateway(), '2093-01', NOW)
    expect(report.budget.spentMicros).toBe(0)
    expect(report.totals.requests.total).toBe(0)
    expect(report.totals.latency).toEqual({ meanMs: 0, p95Ms: 0 })
  })

  it('lists ledger rows newest first, filtered and paged, with accounts only as a reference', async () => {
    const page = await aiLedger({ period: PERIOD, limit: 3 }, NOW)
    expect(page.entries).toHaveLength(3)
    expect(page.entries[0]!.createdAt > page.entries[1]!.createdAt).toBe(true)
    const rest = await aiLedger({ period: PERIOD, limit: 3, cursor: page.nextCursor! }, NOW)
    const all = [...page.entries, ...rest.entries, ...(rest.nextCursor ? (await aiLedger({ period: PERIOD, limit: 3, cursor: rest.nextCursor }, NOW)).entries : [])]
    expect(new Set(all.map((entry) => entry.id)).size).toBe(7)

    const failed = await aiLedger({ period: PERIOD, status: 'failed' }, NOW)
    expect(failed.entries).toHaveLength(1)
    expect(failed.entries[0]).toMatchObject({ failure: 'invalid-output: malformed gap', costMicros: 300, account: accountRef(candidate) })
    const unsettled = (await aiLedger({ period: PERIOD, status: 'reserved' }, NOW)).entries
    expect(unsettled.map((entry) => entry.unsettled).sort()).toEqual([false, true])
    expect((await aiLedger({ period: PERIOD, feature: 'resume-analysis' }, NOW)).entries).toHaveLength(2)

    const serialized = JSON.stringify(all)
    expect(serialized).not.toContain(candidate)
    expect(serialized).not.toContain('evidenceKey')
    expect(accountRef(candidate)).not.toContain(candidate.slice(0, 6))
  })
})

describe('AI usage endpoints', () => {
  it('are for administrators only', async () => {
    const learner = await account()
    for (const url of ['/admin/ai/usage', '/admin/ai/ledger']) {
      expect((await app.inject({ method: 'GET', url })).statusCode).toBe(401)
      expect((await app.inject({ method: 'GET', url, headers: learner.headers })).statusCode).toBe(403)
    }
  })

  it('return the report and ledger to an administrator, without making any AI request', async () => {
    const admin = await account('ADMIN')
    const provider = new MockProvider()
    setAiGateway(new AiGateway(loadAiConfig({ AI_ENABLED: 'true', AI_PROVIDER: 'mock', AI_MONTHLY_BUDGET_USD: '5' }), provider))
    const usage = await app.inject({ method: 'GET', url: `/admin/ai/usage?period=${PERIOD}`, headers: admin.headers })
    expect(usage.statusCode).toBe(200)
    expect(usage.json().data).toMatchObject({ period: PERIOD, budget: { spentMicros: 34_000 }, totals: { requests: { total: 7 } } })
    const ledger = await app.inject({ method: 'GET', url: `/admin/ai/ledger?period=${PERIOD}&status=ambiguous`, headers: admin.headers })
    expect(ledger.statusCode).toBe(200)
    expect(ledger.json().data.entries).toHaveLength(1)
    expect((await app.inject({ method: 'GET', url: '/admin/ai/usage?period=June', headers: admin.headers })).statusCode).toBe(400)
    expect(provider.calls).toHaveLength(0)
  })
})
