import OpenAI, { APIConnectionError, APIConnectionTimeoutError, APIError, APIUserAbortError } from 'openai'
import type { AiProvider, ProviderOutcome, ProviderRequest, Usage } from '../types'

// OpenAI Responses API adapter (docs/27 §5.1).
// - Structured Outputs: text.format json_schema with strict: true.
// - store: false, so no application-state retention on OpenAI's side.
// - maxRetries: 0. The gateway owns the (bounded) retry policy because a
//   retried request may already have been billed.
// - Errors are mapped to whether the attempt may have been charged.

const NOT_PROCESSED_CODES = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN'])

function usageOf(response: { usage?: { input_tokens: number; output_tokens: number; input_tokens_details?: { cached_tokens?: number } } | null }): Usage {
  return {
    inputTokens: response.usage?.input_tokens ?? 0,
    cachedInputTokens: response.usage?.input_tokens_details?.cached_tokens ?? 0,
    outputTokens: response.usage?.output_tokens ?? 0,
  }
}

function causeCode(error: unknown): string | undefined {
  let current = error as { cause?: unknown; code?: unknown } | undefined
  for (let depth = 0; current && depth < 4; depth += 1) {
    if (typeof current.code === 'string') return current.code
    current = current.cause as typeof current
  }
  return undefined
}

export interface OpenAiProviderOptions {
  apiKey?: string
  baseURL?: string
  /** Injected transport for tests; production uses the global fetch. */
  fetch?: typeof fetch
}

export class OpenAiProvider implements AiProvider {
  readonly name = 'openai' as const
  private readonly client: OpenAI

  constructor(options: OpenAiProviderOptions = {}) {
    this.client = new OpenAI({
      apiKey: options.apiKey ?? process.env.OPENAI_API_KEY ?? 'missing-key',
      ...(options.baseURL ? { baseURL: options.baseURL } : {}),
      ...(options.fetch ? { fetch: options.fetch } : {}),
      maxRetries: 0,
    })
  }

  async generate(request: ProviderRequest): Promise<ProviderOutcome> {
    let response: OpenAI.Responses.Response
    try {
      response = await this.client.responses.create({
        model: request.model,
        instructions: request.instructions,
        input: request.input,
        store: false,
        max_output_tokens: request.maxOutputTokens,
        reasoning: { effort: request.reasoningEffort },
        prompt_cache_key: request.feature,
        text: { format: { type: 'json_schema', name: request.schemaName, schema: request.schema, strict: true } },
        stream: false,
      }, { timeout: request.timeoutMs, maxRetries: 0 })
    } catch (error) {
      return this.failure(error)
    }

    const usage = usageOf(response)
    if (response.status === 'incomplete') {
      return { ok: false, failure: 'incomplete', charged: 'yes', retryable: false, usage, detail: response.incomplete_details?.reason ?? 'incomplete' }
    }
    const refused = response.output?.some((item) => item.type === 'message' && item.content.some((part) => part.type === 'refusal'))
    if (refused) return { ok: false, failure: 'refusal', charged: 'yes', retryable: false, usage }
    try {
      return { ok: true, output: JSON.parse(response.output_text ?? ''), usage }
    } catch {
      return { ok: false, failure: 'invalid-json', charged: 'yes', retryable: false, usage }
    }
  }

  private failure(error: unknown): ProviderOutcome {
    if (error instanceof APIConnectionTimeoutError || error instanceof APIUserAbortError) {
      return { ok: false, failure: 'timeout', charged: 'unknown', retryable: false }
    }
    if (error instanceof APIConnectionError) {
      const code = causeCode(error)
      const notProcessed = code !== undefined && NOT_PROCESSED_CODES.has(code)
      return { ok: false, failure: 'connection', charged: notProcessed ? 'no' : 'unknown', retryable: notProcessed, detail: code }
    }
    if (error instanceof APIError) {
      const code = (error as { code?: string | null }).code ?? undefined
      if (error.status === 429) {
        // insufficient_quota is an account problem; retrying can't help.
        return { ok: false, failure: 'rate-limited', charged: 'no', retryable: code !== 'insufficient_quota', detail: code }
      }
      if (error.status !== undefined && error.status >= 500) return { ok: false, failure: 'provider-error', charged: 'unknown', retryable: false, detail: String(error.status) }
      return { ok: false, failure: 'provider-error', charged: 'no', retryable: false, detail: String(error.status ?? 'error') }
    }
    return { ok: false, failure: 'provider-error', charged: 'unknown', retryable: false }
  }
}
