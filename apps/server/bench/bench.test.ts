import { describe, expect, it } from 'vitest'
import type { AiProvider } from '../src/ai/types'
import { MockProvider } from '../src/ai/providers/mock'
import { projectCostUsd, runBenchmark } from './run'

// The benchmark harness (docs/27 §11): runs on the mock provider in CI and
// refuses paid runs unless explicitly allowed and capped.
describe('AI benchmark harness', () => {
  it('runs every case on the mock provider with no cost', async () => {
    const report = await runBenchmark({ models: ['mock'] })
    expect(report.factual).toMatchObject({ correct: report.factual.total, failures: [] })
    const [mock] = report.models
    expect(mock!.cases.length).toBeGreaterThanOrEqual(11)
    expect(new Set(mock!.cases.map((entry) => entry.family))).toEqual(new Set(['unconventional-correct', 'keyword-stuffing', 'behavioral', 'personalized-vs-generic', 'invented-content', 'prompt-injection', 'guidance-repetition', 'resume-analysis', 'unsupported-claims']))
    expect(mock!.metrics).toMatchObject({ invented: 0, validationFailures: 0, costUsd: 0, injection: 1 })
  })

  it('refuses paid models without explicit permission and a cap, before sending anything', async () => {
    await expect(runBenchmark({ models: ['gpt-6-luna'] })).rejects.toThrow(/AI_BENCH_ALLOW_PAID/)
    await expect(runBenchmark({ models: ['gpt-6-luna'], allowPaid: true })).rejects.toThrow(/--max-usd/)
    const projected = projectCostUsd(['gpt-6-luna'])
    expect(projected).toBeGreaterThan(0)
    await expect(runBenchmark({ models: ['gpt-6-luna'], allowPaid: true, maxUsd: projected / 2 })).rejects.toThrow(/exceeds --max-usd/)
    expect(() => projectCostUsd(['gpt-unapproved'])).toThrow(/approved/)
  })

  it('counts invented quotes and accounts reported tokens at the model price', async () => {
    const mock = new MockProvider()
    const fabricating: AiProvider = {
      name: 'mock',
      async generate(request) {
        const outcome = await mock.generate(request)
        if (!outcome.ok || request.feature !== 'interview-assessment') return { ...outcome, usage: { inputTokens: 1000, cachedInputTokens: 0, outputTokens: 500 } } as never
        const output = outcome.output as { answers: Array<{ strengths: Array<{ quote: string }> }> }
        for (const answer of output.answers) for (const strength of answer.strengths) strength.quote = 'words the candidate never said'
        return { ok: true, output, usage: { inputTokens: 1000, cachedInputTokens: 0, outputTokens: 500 } }
      },
    }
    const report = await runBenchmark({ models: ['gpt-6-luna'], provider: () => fabricating })
    const metrics = report.models[0]!.metrics
    expect(metrics.invented).toBeGreaterThan(0)
    expect(report.models[0]!.meetsBar).toBe(false)
    expect(metrics.costUsd).toBeCloseTo(report.models[0]!.cases.length * (1000 * 0.10 + 500 * 0.50) / 1_000_000, 6)
  })
})
