import { describe, expect, it } from 'vitest'
import { OpenAiProvider } from './openai'
import type { ProviderRequest } from '../types'

// The adapter is exercised against a stubbed transport only: these tests make
// no network requests and need no API key.

const request: ProviderRequest = {
  feature: 'interview-assessment',
  model: 'gpt-6-luna',
  instructions: 'Return findings.',
  input: '<answers>…</answers>',
  data: {},
  schemaName: 'findings',
  schema: { type: 'object', additionalProperties: false, required: ['ok'], properties: { ok: { type: 'boolean' } } },
  maxOutputTokens: 1234,
  reasoningEffort: 'low',
  timeoutMs: 5_000,
}

function response(body: Record<string, unknown>) {
  return {
    id: 'resp_1', object: 'response', created_at: 0, model: 'gpt-6-luna', status: 'completed', output: [],
    usage: { input_tokens: 100, input_tokens_details: { cached_tokens: 40, cache_write_tokens: 0 }, output_tokens: 50, output_tokens_details: { reasoning_tokens: 10 }, total_tokens: 150 },
    ...body,
  }
}
const message = (part: Record<string, unknown>) => [{ type: 'message', id: 'msg_1', role: 'assistant', status: 'completed', content: [part] }]

function stub(reply: () => Response | Promise<Response>) {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = []
  const fetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url: String(url), body: JSON.parse(String(init?.body ?? '{}')) })
    return reply()
  }) as unknown as typeof globalThis.fetch
  return { calls, provider: new OpenAiProvider({ apiKey: 'test-key', baseURL: 'https://stub.invalid/v1', fetch }) }
}
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

describe('OpenAI provider (stubbed transport)', () => {
  it('sends a strict structured-output request with store disabled', async () => {
    const { calls, provider } = stub(() => json(200, response({ output: message({ type: 'output_text', text: '{"ok":true}', annotations: [] }) })))
    const outcome = await provider.generate(request)
    expect(outcome).toEqual({ ok: true, output: { ok: true }, usage: { inputTokens: 100, cachedInputTokens: 40, outputTokens: 50 } })
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toMatch(/\/responses$/)
    expect(calls[0]!.body).toMatchObject({
      model: 'gpt-6-luna',
      instructions: 'Return findings.',
      store: false,
      max_output_tokens: 1234,
      reasoning: { effort: 'low' },
      text: { format: { type: 'json_schema', name: 'findings', strict: true, schema: request.schema } },
    })
  })

  it('never retries server errors and treats them as possibly charged', async () => {
    const { calls, provider } = stub(() => json(500, { error: { message: 'boom', type: 'server_error' } }))
    expect(await provider.generate(request)).toMatchObject({ ok: false, failure: 'provider-error', charged: 'unknown', retryable: false })
    expect(calls).toHaveLength(1)
  })

  it('marks rate limits retryable, except an exhausted account quota', async () => {
    const limited = stub(() => json(429, { error: { message: 'slow down', type: 'rate_limit_error', code: 'rate_limit_exceeded' } }))
    expect(await limited.provider.generate(request)).toMatchObject({ failure: 'rate-limited', charged: 'no', retryable: true })
    expect(limited.calls).toHaveLength(1)
    const quota = stub(() => json(429, { error: { message: 'quota', type: 'insufficient_quota', code: 'insufficient_quota' } }))
    expect(await quota.provider.generate(request)).toMatchObject({ failure: 'rate-limited', retryable: false })
  })

  it('reports client errors as not charged', async () => {
    const { provider } = stub(() => json(400, { error: { message: 'bad schema', type: 'invalid_request_error' } }))
    expect(await provider.generate(request)).toMatchObject({ failure: 'provider-error', charged: 'no', retryable: false })
  })

  it('reports incomplete, refused and unparseable responses as charged failures', async () => {
    const incomplete = stub(() => json(200, response({ status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' }, output: message({ type: 'output_text', text: '{"ok":', annotations: [] }) })))
    expect(await incomplete.provider.generate(request)).toMatchObject({ failure: 'incomplete', charged: 'yes', detail: 'max_output_tokens', usage: { outputTokens: 50 } })
    const refused = stub(() => json(200, response({ output: message({ type: 'refusal', refusal: 'No.' }) })))
    expect(await refused.provider.generate(request)).toMatchObject({ failure: 'refusal', charged: 'yes' })
    const garbled = stub(() => json(200, response({ output: message({ type: 'output_text', text: 'not json', annotations: [] }) })))
    expect(await garbled.provider.generate(request)).toMatchObject({ failure: 'invalid-json', charged: 'yes' })
  })

  it('treats a timeout as ambiguous and does not retry', async () => {
    let count = 0
    const fetch = ((_url: string, init?: RequestInit) => {
      count += 1
      return new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))))
    }) as unknown as typeof globalThis.fetch
    const provider = new OpenAiProvider({ apiKey: 'test-key', baseURL: 'https://stub.invalid/v1', fetch })
    expect(await provider.generate({ ...request, timeoutMs: 50 })).toMatchObject({ ok: false, failure: 'timeout', charged: 'unknown', retryable: false })
    expect(count).toBe(1)
  })

  it('treats a refused connection as not processed', async () => {
    const fetch = (async () => { throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } }) }) as unknown as typeof globalThis.fetch
    const provider = new OpenAiProvider({ apiKey: 'test-key', baseURL: 'https://stub.invalid/v1', fetch })
    expect(await provider.generate(request)).toMatchObject({ failure: 'connection', charged: 'no', retryable: true })
  })
})
