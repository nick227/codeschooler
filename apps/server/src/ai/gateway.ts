import { createHash } from 'node:crypto'
import { db } from '@code-trainer/db'
import { costMicros, inputBytes, loadAiConfig, reservationMicros, type AiConfig, type FeaturePolicy } from './config'
import { MockProvider } from './providers/mock'
import { OpenAiProvider } from './providers/openai'
import { aiError, type AiFeature, type AiProvider, type ConsentScope, type ProviderOutcome, type Usage } from './types'

// The one place paid AI requests are made (docs/27 §5). In order:
// kill switches → consent → cached result → input limit → claim (dedupe and
// one in-flight request per user) → daily and monthly quotas → atomic budget reservation →
// dispatch (no SDK retries) → settle actual cost → validate → store.

export interface AiPrompt {
  instructions: string
  input: string
  data: unknown
  schemaName: string
  schema: Record<string, unknown>
}

export interface AiRun<T> {
  feature: AiFeature
  userId: string
  /** Evidence only (answers, résumé version, item revisions); never model or prompt version. */
  evidence: unknown
  /** Called only on a cache miss. */
  prompt: () => AiPrompt
  /** Zod and semantic validation. Return an error string to reject. */
  validate: (output: unknown) => { ok: true; value: T } | { ok: false; error: string }
}

export interface AiRunResult<T> {
  resultId: string
  value: T
  cached: boolean
  createdAt: Date
}

/** Stable JSON: sorted keys, so equal evidence always hashes the same. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value as object).sort().filter((key) => (value as Record<string, unknown>)[key] !== undefined)
      .map((key) => `${JSON.stringify(key)}:${stableStringify((value as Record<string, unknown>)[key])}`).join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}

/**
 * The provider input: the task sentence, then the evidence as JSON between
 * delimiters. Candidate text stays inside the data block, which the
 * instructions say is data, never instructions.
 */
export function renderInput(task: string, data: unknown): string {
  const json = JSON.stringify(data).replace(/<\/?candidate_data>/gi, '')
  return `${task}\n\n<candidate_data>\n${json}\n</candidate_data>`
}

export function evidenceKey(evidence: unknown): string {
  return createHash('sha256').update(stableStringify(evidence)).digest('hex')
}

export const utcPeriod = (date: Date) => date.toISOString().slice(0, 7)
const startOfUtcDay = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
export const startOfUtcMonth = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1))

export function createProvider(config: AiConfig): AiProvider {
  return config.provider === 'openai' ? new OpenAiProvider() : new MockProvider()
}

export class AiGateway {
  constructor(
    readonly config: AiConfig = loadAiConfig(),
    readonly provider: AiProvider = createProvider(config),
    private readonly now: () => Date = () => new Date(),
  ) {}

  policy(feature: AiFeature): FeaturePolicy {
    return this.config.features[feature]
  }

  /** Whether a feature can run, for this user when one is given. Internal access admits listed users only. */
  isAvailable(feature: AiFeature, userId?: string): boolean {
    if (!(this.config.enabled && this.policy(feature).enabled && this.config.models[this.policy(feature).model] !== undefined)) return false
    if (this.config.access === 'internal') return userId !== undefined && this.config.internalUserIds.includes(userId)
    return true
  }

  // ── Consent ───────────────────────────────────────────────────────────────

  async consents(userId: string): Promise<ConsentScope[]> {
    const rows = await db.aiConsent.findMany({ where: { userId }, select: { scope: true } })
    return rows.map((row: { scope: string }) => row.scope as ConsentScope)
  }

  async grantConsent(userId: string, scope: ConsentScope) {
    await db.aiConsent.upsert({ where: { userId_scope: { userId, scope } }, create: { userId, scope }, update: {} })
  }

  async revokeConsent(userId: string, scope: ConsentScope) {
    await db.aiConsent.deleteMany({ where: { userId, scope } })
  }

  async usedToday(userId: string, feature: AiFeature): Promise<number> {
    return db.aiRequest.count({ where: { userId, feature, createdAt: { gte: startOfUtcDay(this.now()) } } })
  }

  async usedThisMonth(userId: string, feature: AiFeature): Promise<number> {
    return db.aiRequest.count({ where: { userId, feature, createdAt: { gte: startOfUtcMonth(this.now()) } } })
  }

  /** Usage against both limits, and how many requests remain under the tighter one. */
  async usage(userId: string, feature: AiFeature) {
    const policy = this.policy(feature)
    const [usedToday, usedThisMonth] = await Promise.all([this.usedToday(userId, feature), this.usedThisMonth(userId, feature)])
    const remaining = Math.max(0, Math.min(policy.dailyQuota - usedToday, policy.monthlyQuota - usedThisMonth))
    const limitedBy: 'day' | 'month' | null = remaining > 0 ? null : usedThisMonth >= policy.monthlyQuota ? 'month' : 'day'
    return { usedToday, dailyQuota: policy.dailyQuota, usedThisMonth, monthlyQuota: policy.monthlyQuota, remaining, limitedBy }
  }

  /** Count an explicit request answered from a stored result (a provider call avoided). Aggregate only: no user, no evidence. */
  private async countCacheHit(feature: AiFeature) {
    const period = utcPeriod(this.now())
    try {
      await db.$executeRaw`INSERT INTO AiCacheHit (period, feature, hits) VALUES (${period}, ${feature}, 1) ON DUPLICATE KEY UPDATE hits = hits + 1`
    } catch {
      // Monitoring only: never fail a learner's request over a counter.
    }
  }

  // ── Results ───────────────────────────────────────────────────────────────

  /** A stored, ready result for this evidence, without any request. */
  async cached<T>(feature: AiFeature, userId: string, evidence: unknown): Promise<AiRunResult<T> | null> {
    const row = await db.aiResult.findUnique({ where: { userId_feature_evidenceKey: { userId, feature, evidenceKey: evidenceKey(evidence) } } })
    return row?.status === 'ready' ? { resultId: row.id, value: row.output as T, cached: true, createdAt: row.createdAt } : null
  }

  async run<T>(run: AiRun<T>): Promise<AiRunResult<T>> {
    const { feature, userId } = run
    const policy = this.policy(feature)

    // 1. Kill switches and configuration.
    if (!this.isAvailable(feature, userId)) throw aiError(503, 'ai-disabled', 'Personalized AI feedback is not available right now.')
    const price = this.config.models[policy.model]!

    // 2. Consent.
    const granted = await this.consents(userId)
    if (!policy.consent.every((scope) => granted.includes(scope))) throw aiError(403, 'consent-required', 'Consent is required before anything is sent to the AI provider.')

    // 3. Cache: reloads, model changes and prompt changes never regenerate.
    const key = evidenceKey(run.evidence)
    const where = { userId_feature_evidenceKey: { userId, feature, evidenceKey: key } }
    const existing = await db.aiResult.findUnique({ where })
    if (existing?.status === 'ready') {
      await this.countCacheHit(feature)
      return { resultId: existing.id, value: existing.output as T, cached: true, createdAt: existing.createdAt }
    }

    // 4. Input limit: refuse rather than split into more billable calls. The
    // evidence itself is rendered into the input here, so the limit and the
    // reservation measure exactly what is sent.
    const authored = run.prompt()
    const prompt = { ...authored, input: renderInput(authored.input, authored.data) }
    const sentBytes = inputBytes(prompt.instructions, prompt.input, JSON.stringify(prompt.schema))
    if (prompt.input.length > policy.maxInputChars) {
      throw aiError(413, 'input-too-large', 'This is too long to analyse in one request. Shorten the longest answers and try again.')
    }

    // 5. Claim the evidence (dedupe) and enforce one in-flight request per user.
    const claimId = await this.claim(userId, feature, key, existing)
    try {
      const inFlight = await db.aiResult.count({ where: { userId, status: 'pending', updatedAt: { gt: new Date(Date.now() - this.config.staleClaimMs) } } })
      if (inFlight > 1) throw aiError(409, 'in-progress', 'Another analysis is already running. Try again when it finishes.')

      // 6. Monthly allowance and daily abuse limit, both from the ledger.
      const usage = await this.usage(userId, feature)
      if (usage.limitedBy === 'month') throw aiError(429, 'quota-exceeded', "You've used this month's allowance for this feature. It renews on the 1st (UTC).")
      if (usage.limitedBy === 'day') throw aiError(429, 'quota-exceeded', "You've reached today's limit for this feature. It resets at midnight UTC.")
    } catch (error) {
      await this.release(claimId)
      throw error
    }

    // 7. Reserve the worst case atomically, then 8. dispatch.
    const reserved = reservationMicros(price, sentBytes, policy.maxOutputTokens)
    const period = utcPeriod(this.now())
    if (!await this.reserve(period, reserved)) {
      await this.release(claimId)
      throw aiError(503, 'budget-exhausted', 'Personalized AI feedback is paused for now. Your deterministic review is still available.')
    }
    const request = await db.aiRequest.create({
      data: { userId, feature, evidenceKey: key, provider: this.provider.name, model: policy.model, promptVersion: policy.promptVersion, status: 'reserved', reservedMicros: reserved, createdAt: this.now() },
    })

    const started = Date.now()
    const providerRequest = { feature, model: policy.model, ...prompt, maxOutputTokens: policy.maxOutputTokens, reasoningEffort: policy.reasoningEffort, timeoutMs: policy.timeoutMs }
    let outcome: ProviderOutcome
    try {
      outcome = await this.provider.generate(providerRequest)
      // One retry, only when the provider confirmed nothing was processed.
      if (!outcome.ok && outcome.retryable && outcome.charged === 'no') outcome = await this.provider.generate(providerRequest)
    } catch {
      outcome = { ok: false, failure: 'provider-error', charged: 'unknown', retryable: false }
    }

    // 9. Settle actual cost. Ambiguous attempts keep the full reservation.
    const usage: Usage = outcome.usage ?? { inputTokens: 0, cachedInputTokens: 0, outputTokens: 0 }
    const charged = outcome.ok ? 'yes' : outcome.charged
    const cost = charged === 'no' ? 0n : charged === 'unknown' && !outcome.usage ? reserved : costMicros(price, usage)
    const status = outcome.ok ? 'succeeded' : charged === 'unknown' ? 'ambiguous' : 'failed'
    await this.settle(period, reserved, cost)

    const validated = outcome.ok ? run.validate(outcome.output) : null
    const failure = !outcome.ok ? outcome.failure : validated && !validated.ok ? `invalid-output: ${validated.error}`.slice(0, 190) : null
    await db.aiRequest.update({
      where: { id: request.id },
      data: {
        status: failure && outcome.ok ? 'failed' : status, failure, costMicros: cost, inputTokens: usage.inputTokens, cachedInputTokens: usage.cachedInputTokens,
        outputTokens: usage.outputTokens, latencyMs: Date.now() - started, settledAt: this.now(),
      },
    })

    if (!outcome.ok) {
      await db.aiResult.update({ where: { id: claimId }, data: { status: 'failed', failure: outcome.failure, requestId: request.id } })
      throw aiError(502, 'provider-failed', 'The AI provider could not complete this analysis. Your deterministic review is unchanged.')
    }
    if (!validated!.ok) {
      await db.aiResult.update({ where: { id: claimId }, data: { status: 'failed', failure: 'invalid-output', requestId: request.id } })
      throw aiError(502, 'invalid-output', 'The analysis did not pass our checks, so it was discarded. Your deterministic review is unchanged.')
    }
    const saved = await db.aiResult.update({
      where: { id: claimId },
      data: { status: 'ready', output: validated!.value as never, failure: null, model: policy.model, promptVersion: policy.promptVersion, requestId: request.id },
    })
    return { resultId: saved.id, value: validated!.value, cached: false, createdAt: saved.createdAt }
  }

  /** Delete stored results (used when the underlying evidence is deleted). */
  async forget(userId: string, features: AiFeature[], evidenceKeys?: string[]) {
    await db.aiResult.deleteMany({ where: { userId, feature: { in: features }, ...(evidenceKeys ? { evidenceKey: { in: evidenceKeys } } : {}) } })
  }

  // ── Internals ─────────────────────────────────────────────────────────────

  private async claim(userId: string, feature: AiFeature, key: string, existing: { id: string; status: string; updatedAt: Date } | null): Promise<string> {
    // Claims are stamped by the database clock, so staleness uses real time.
    const staleBefore = new Date(Date.now() - this.config.staleClaimMs)
    if (!existing) {
      try {
        const created = await db.aiResult.create({ data: { userId, feature, evidenceKey: key, status: 'pending' } })
        return created.id
      } catch (error) {
        if ((error as { code?: string }).code === 'P2002') throw aiError(409, 'in-progress', 'This analysis is already running.')
        throw error
      }
    }
    if (existing.status === 'pending' && existing.updatedAt > staleBefore) throw aiError(409, 'in-progress', 'This analysis is already running.')
    // Reclaim a failed or stale claim; the conditional update makes it atomic.
    const reclaimed = await db.aiResult.updateMany({
      where: { id: existing.id, status: existing.status, updatedAt: existing.updatedAt },
      data: { status: 'pending', failure: null },
    })
    if (reclaimed.count !== 1) throw aiError(409, 'in-progress', 'This analysis is already running.')
    return existing.id
  }

  private async release(claimId: string) {
    // A released claim behaves like a failure: the next request may reclaim it.
    await db.aiResult.updateMany({ where: { id: claimId, status: 'pending' }, data: { status: 'failed', failure: 'released' } })
  }

  private async reserve(period: string, micros: bigint): Promise<boolean> {
    const cap = BigInt(Math.floor(this.config.monthlyBudgetUsd * 1_000_000))
    await db.$executeRaw`INSERT IGNORE INTO AiBudget (period, reservedMicros, spentMicros, updatedAt) VALUES (${period}, 0, 0, NOW(3))`
    const updated = await db.$executeRaw`UPDATE AiBudget SET reservedMicros = reservedMicros + ${micros}, updatedAt = NOW(3) WHERE period = ${period} AND spentMicros + reservedMicros + ${micros} <= ${cap}`
    return updated === 1
  }

  private async settle(period: string, reserved: bigint, cost: bigint) {
    await db.$executeRaw`UPDATE AiBudget SET reservedMicros = GREATEST(reservedMicros - ${reserved}, 0), spentMicros = spentMicros + ${cost}, updatedAt = NOW(3) WHERE period = ${period}`
  }
}

