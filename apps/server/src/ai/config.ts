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
  dailyQuota: number
  timeoutMs: number
  reasoningEffort: ReasoningEffort
}

export interface AiConfig {
  enabled: boolean
  provider: 'mock' | 'openai'
  monthlyBudgetUsd: number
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
  'interview-assessment': { promptVersion: 'assessment-1', consent: ['interview'], maxInputChars: 24_000, maxOutputTokens: 3_000, dailyQuota: 2, timeoutMs: 60_000, reasoningEffort: 'low' },
  'resume-analysis': { promptVersion: 'resume-analysis-1', consent: ['resume'], maxInputChars: 24_000, maxOutputTokens: 4_000, dailyQuota: 1, timeoutMs: 60_000, reasoningEffort: 'low' },
  'consultation-summary': { promptVersion: 'consultation-summary-1', consent: ['resume'], maxInputChars: 20_000, maxOutputTokens: 2_000, dailyQuota: 1, timeoutMs: 45_000, reasoningEffort: 'low' },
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
      maxOutputTokens: number(env[`AI_MAX_OUTPUT_${key}`], defaults.maxOutputTokens),
    }
    return [feature, policy]
  })) as Record<AiFeature, FeaturePolicy>
  return {
    enabled,
    provider,
    monthlyBudgetUsd: number(env.AI_MONTHLY_BUDGET_USD, 0),
    staleClaimMs: 120_000,
    models: APPROVED_MODELS,
    features,
  }
}

/** Worst-case cost of one request in micro-dollars. */
export function reservationMicros(price: ModelPrice, inputChars: number, maxOutputTokens: number): bigint {
  const inputTokens = Math.ceil(inputChars / 3)
  return BigInt(Math.ceil(inputTokens * price.input + maxOutputTokens * price.output))
}

/** Actual cost in micro-dollars from reported usage. */
export function costMicros(price: ModelPrice, usage: { inputTokens: number; cachedInputTokens: number; outputTokens: number }): bigint {
  const uncached = Math.max(0, usage.inputTokens - usage.cachedInputTokens)
  return BigInt(Math.ceil(uncached * price.input + usage.cachedInputTokens * price.cachedInput + usage.outputTokens * price.output))
}
