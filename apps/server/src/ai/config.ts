import { AI_FEATURES, type AiFeature, type ConsentScope, type ReasoningEffort } from './types'

// AI configuration (docs/27 §5). Everything is off unless AI_ENABLED=true,
// and defaults are deliberately small. Prices are USD per 1M tokens, which is
// the same number as micro-dollars per token.

export interface ModelPrice { input: number; cachedInput: number; output: number }

export interface FeaturePolicy {
  enabled: boolean
  model: string
  promptVersion: string
  consent: ConsentScope[]
  maxInputChars: number
  maxOutputTokens: number
  /** Short-term abuse control: requests per user per UTC day. */
  dailyQuota: number
  /** Allowance: requests per user per UTC calendar month. */
  monthlyQuota: number
  timeoutMs: number
  reasoningEffort: ReasoningEffort
}

export interface AiConfig {
  enabled: boolean
  provider: 'mock' | 'openai'
  monthlyBudgetUsd: number
  /**
   * 'internal': only the listed user ids can use AI features (everyone else
   * sees them as unavailable). 'public': every consenting signed-in user.
   * Defaults to 'internal' with the OpenAI provider, so a real provider is
   * never opened to the public by accident.
   */
  access: 'internal' | 'public'
  internalUserIds: string[]
  staleClaimMs: number
  models: Record<string, ModelPrice>
  features: Record<AiFeature, FeaturePolicy>
}

/** Approved models. Verified against developers.openai.com/api/docs/pricing on 2026-12-13. */
export const APPROVED_MODELS: Record<string, ModelPrice> = {
  mock: { input: 0, cachedInput: 0, output: 0 },
  'gpt-6-luna': { input: 0.10, cachedInput: 0.01, output: 0.50 },
  'gpt-5.4-nano': { input: 0.20, cachedInput: 0.02, output: 1.25 },
  'gpt-6.1-terra': { input: 1.00, cachedInput: 0.05, output: 5.00 },
  'gpt-6.2-sol': { input: 2.00, cachedInput: 0.10, output: 10.00 },
}

const FEATURE_DEFAULTS: Record<AiFeature, Omit<FeaturePolicy, 'enabled' | 'model'>> = {
  'interview-assessment': { promptVersion: 'assessment-2', consent: ['interview'], maxInputChars: 24_000, maxOutputTokens: 3_000, dailyQuota: 2, monthlyQuota: 3, timeoutMs: 60_000, reasoningEffort: 'low' },
  'resume-analysis': { promptVersion: 'resume-analysis-1', consent: ['resume'], maxInputChars: 24_000, maxOutputTokens: 4_000, dailyQuota: 1, monthlyQuota: 1, timeoutMs: 60_000, reasoningEffort: 'low' },
  'consultation-summary': { promptVersion: 'consultation-summary-1', consent: ['resume'], maxInputChars: 20_000, maxOutputTokens: 2_000, dailyQuota: 1, monthlyQuota: 1, timeoutMs: 45_000, reasoningEffort: 'low' },
}

const envKey = (feature: AiFeature) => feature.toUpperCase().replace(/-/g, '_')

function flag(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback
  return value === 'true' || value === '1'
}

function number(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return value !== undefined && value !== '' && Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback
}

export function loadAiConfig(env: NodeJS.ProcessEnv = process.env): AiConfig {
  const provider = env.AI_PROVIDER === 'openai' ? 'openai' : 'mock'
  const enabled = flag(env.AI_ENABLED, false)
  const defaultModel = provider === 'mock' ? 'mock' : (env.AI_MODEL ?? 'gpt-6-luna')
  const features = Object.fromEntries(AI_FEATURES.map((feature) => {
    const key = envKey(feature)
    const defaults = FEATURE_DEFAULTS[feature]
    const policy: FeaturePolicy = {
      ...defaults,
      enabled: flag(env[`AI_FEATURE_${key}_ENABLED`], true),
      model: provider === 'mock' ? 'mock' : (env[`AI_MODEL_${key}`] ?? defaultModel),
      dailyQuota: number(env[`AI_QUOTA_${key}`], defaults.dailyQuota),
      monthlyQuota: number(env[`AI_MONTHLY_QUOTA_${key}`], defaults.monthlyQuota),
      maxOutputTokens: number(env[`AI_MAX_OUTPUT_${key}`], defaults.maxOutputTokens),
    }
    return [feature, policy]
  })) as Record<AiFeature, FeaturePolicy>
  return {
    enabled,
    provider,
    monthlyBudgetUsd: number(env.AI_MONTHLY_BUDGET_USD, 0),
    access: env.AI_ACCESS === 'public' ? 'public' : env.AI_ACCESS === 'internal' || provider === 'openai' ? 'internal' : 'public',
    internalUserIds: (env.AI_INTERNAL_USER_IDS ?? '').split(',').map((id) => id.trim()).filter(Boolean),
    staleClaimMs: 120_000,
    models: APPROVED_MODELS,
    features,
  }
}

/**
 * Worst-case cost in micro-dollars. Every token is at least one UTF-8 byte,
 * so the byte length of everything sent (instructions, input and the JSON
 * schema, which the provider also bills as input) is a true upper bound on
 * input tokens; output is capped by max_output_tokens, reasoning included.
 * A fixed allowance covers per-message framing.
 */
export function reservationMicros(price: ModelPrice, inputBytes: number, maxOutputTokens: number): bigint {
  return BigInt(Math.ceil((inputBytes + 256) * price.input + maxOutputTokens * price.output))
}

export function inputBytes(...parts: string[]): number {
  return parts.reduce((total, part) => total + Buffer.byteLength(part, 'utf8'), 0)
}

/** Actual cost in micro-dollars from reported usage. */
export function costMicros(price: ModelPrice, usage: { inputTokens: number; cachedInputTokens: number; outputTokens: number }): bigint {
  const uncached = Math.max(0, usage.inputTokens - usage.cachedInputTokens)
  return BigInt(Math.ceil(uncached * price.input + usage.cachedInputTokens * price.cachedInput + usage.outputTokens * price.output))
}
