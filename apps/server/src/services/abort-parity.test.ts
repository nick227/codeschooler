import { describe, expect, it } from 'vitest'
import { getQuickJS } from 'quickjs-emscripten'
import type { Challenge } from '@code-trainer/content-schema'
import { evaluateChecks, probesForChecks, type CheckOutcome } from '@code-trainer/evaluators'
import { ABORT_PARITY_CASES, abortParityChecks, abortParitySource, buildProgram, type ExecutionResult } from '@code-trainer/language-javascript'
import { AuthoritativeEvaluationService } from './AuthoritativeEvaluationService'

/**
 * Browser/server parity for cancellation and events (docs/35, MR 2).
 * One challenge holds the whole parity corpus. The browser-side Judgment path
 * runs it with the platform's own AbortController (Node implements the same
 * WHATWG specification as browsers); the QuickJS authority runs it with
 * abortControllerPrelude(). Both must pass every check, and agree check by
 * check. apps/web/e2e/abort-parity.spec.ts runs the same corpus in real
 * browsers.
 */
const source = abortParitySource()

const corpusChallenge = (environment: 'worker' | 'dom') => ({
  id: `abort-parity-${environment}`, revision: 1, language: 'javascript', title: 'Abort parity', instruction: 'Parity corpus',
  starterCode: source, skills: ['javascript.promises'], guidance: 'independent', hints: [], reward: { xp: 0 }, requiresRun: false,
  runtime: {
    environment,
    timeoutMs: 2000,
    maxOutputBytes: 32768,
    capabilities: { network: false, storage: false, timers: false, dom: environment === 'dom' },
  },
  checks: abortParityChecks(),
  authoring: { referenceSolution: source, acceptedSolutions: [{ name: 'corpus', source }], rejectedSolutions: [{ name: 'empty', source: '' }] },
}) as Challenge

/** The browser Check path: the same program builder and Judgment, with platform APIs. */
async function browserJudgment(program: string, challenge: Challenge): Promise<CheckOutcome[]> {
  const run = new Function(buildProgram(program, probesForChecks(challenge.checks))) as () => Promise<{ logs: string[]; probes: ExecutionResult['probes']; runtimeError?: string }>
  const raw = await run()
  expect(raw.runtimeError).toBeUndefined()
  return evaluateChecks(challenge.checks, { success: true, logs: raw.logs, probes: raw.probes, durationMs: 0 })
}

const summary = (outcomes: CheckOutcome[]) => outcomes.map((outcome) => [outcome.check.label, outcome.passed])

describe('AbortController browser/server parity', () => {
  it('QuickJS has none of these APIs without the prelude', async () => {
    const context = (await getQuickJS()).newContext()
    const result = context.unwrapResult(context.evalCode('[typeof AbortController, typeof AbortSignal, typeof EventTarget, typeof Event, typeof DOMException, typeof queueMicrotask].join()'))
    expect(context.dump(result)).toBe('undefined,undefined,undefined,undefined,undefined,undefined')
    result.dispose()
    context.dispose()
  })

  for (const environment of ['worker', 'dom'] as const) {
    it(`${environment}: browser Judgment and the QuickJS authority pass every corpus case alike`, async () => {
      const challenge = corpusChallenge(environment)
      const browser = await browserJudgment(source, challenge)
      const server = await new AuthoritativeEvaluationService().check(source, challenge)

      expect(server.execution.error).toBeUndefined()
      expect(summary(server.outcomes)).toEqual(summary(browser))
      expect(server.outcomes).toHaveLength(ABORT_PARITY_CASES.length)
      expect(server.outcomes.filter((outcome) => !outcome.passed).map((outcome) => outcome.check.label)).toEqual([])
      expect(server.complete).toBe(true)
    })
  }

  it('a learner mistake fails the same check on both hosts', async () => {
    // Forgetting to abort the previous request lets the stale search win.
    const mistake = source.replace('controller?.abort();', '')
    const challenge = corpusChallenge('worker')
    const browser = await browserJudgment(mistake, challenge)
    const server = await new AuthoritativeEvaluationService().check(mistake, challenge)
    const failed = (outcomes: CheckOutcome[]) => outcomes.filter((outcome) => !outcome.passed).map((outcome) => outcome.check.label)
    expect(failed(browser)).toEqual(['a newer request aborts the one in flight'])
    expect(failed(server.outcomes)).toEqual(failed(browser))
  })
})
