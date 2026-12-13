import type { AiFeature, AiProvider, ProviderOutcome, ProviderRequest } from '../types'

// Scripted provider for development, CI and benchmark dry runs. Each feature
// registers a deterministic script that turns the request's structured data
// into schema-shaped output. Nothing leaves the process.

export type MockScript = (data: unknown) => unknown

const scripts = new Map<AiFeature, MockScript>()

export function registerMockScript(feature: AiFeature, script: MockScript) {
  scripts.set(feature, script)
}

export type MockBehavior =
  | { kind: 'ok' }
  | { kind: 'fail'; outcome: Extract<ProviderOutcome, { ok: false }> }
  | { kind: 'output'; output: unknown }
  | { kind: 'delay'; ms: number }

export class MockProvider implements AiProvider {
  readonly name = 'mock' as const
  readonly calls: ProviderRequest[] = []
  private queue: MockBehavior[] = []

  /** Queue behaviours for the next calls (tests). */
  next(...behaviors: MockBehavior[]) {
    this.queue.push(...behaviors)
    return this
  }

  async generate(request: ProviderRequest): Promise<ProviderOutcome> {
    this.calls.push(request)
    const behavior = this.queue.shift() ?? { kind: 'ok' }
    const usage = { inputTokens: Math.ceil((request.instructions.length + request.input.length) / 4), cachedInputTokens: 0, outputTokens: 200 }
    if (behavior.kind === 'fail') return behavior.outcome
    if (behavior.kind === 'output') return { ok: true, output: behavior.output, usage }
    if (behavior.kind === 'delay') await new Promise((resolve) => setTimeout(resolve, behavior.ms))
    const script = scripts.get(request.feature)
    if (!script) return { ok: false, failure: 'provider-error', charged: 'no', retryable: false, detail: `no mock script for ${request.feature}` }
    return { ok: true, output: script(request.data), usage }
  }
}
