// Shared types for the AI gateway (docs/27 §5). Nothing outside src/ai
// imports a provider SDK.

export const AI_FEATURES = ['interview-assessment', 'resume-analysis', 'consultation-summary'] as const
export type AiFeature = typeof AI_FEATURES[number]

export const CONSENT_SCOPES = ['interview', 'resume'] as const
export type ConsentScope = typeof CONSENT_SCOPES[number]

export type ReasoningEffort = 'none' | 'low' | 'medium' | 'high'

export interface Usage {
  inputTokens: number
  cachedInputTokens: number
  outputTokens: number
}

export interface ProviderRequest {
  feature: AiFeature
  model: string
  /** Stable instructions: identical for every request of a feature and prompt version. */
  instructions: string
  /** Delimited untrusted data, rendered from `data`. */
  input: string
  /** The structured evidence `input` was rendered from (used by the mock provider). */
  data: unknown
  schemaName: string
  schema: Record<string, unknown>
  maxOutputTokens: number
  reasoningEffort: ReasoningEffort
  timeoutMs: number
}

export type ProviderFailure =
  | 'timeout'
  | 'connection'
  | 'rate-limited'
  | 'refusal'
  | 'incomplete'
  | 'invalid-json'
  | 'provider-error'

export type ProviderOutcome =
  | { ok: true; output: unknown; usage: Usage }
  | {
    ok: false
    failure: ProviderFailure
    /** Whether the provider may have billed this attempt. */
    charged: 'no' | 'yes' | 'unknown'
    /** Safe to retry once: the provider confirmed nothing was processed. */
    retryable: boolean
    usage?: Usage
    detail?: string
  }

export interface AiProvider {
  readonly name: 'mock' | 'openai'
  generate(request: ProviderRequest): Promise<ProviderOutcome>
}

/** Error thrown to route handlers; `code` lets the UI explain what happened. */
export interface AiError {
  statusCode: number
  message: string
  code:
    | 'ai-disabled'
    | 'consent-required'
    | 'in-progress'
    | 'quota-exceeded'
    | 'input-too-large'
    | 'budget-exhausted'
    | 'provider-failed'
    | 'invalid-output'
}

export function aiError(statusCode: number, code: AiError['code'], message: string): AiError {
  return { statusCode, code, message }
}
