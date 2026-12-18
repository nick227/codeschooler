import { describe, expect, it } from 'vitest'
import { getQuickJS } from 'quickjs-emscripten'
import type { Challenge } from '@code-trainer/content-schema'
import { evaluateChecks, probesForChecks, type CheckOutcome } from '@code-trainer/evaluators'
import { abortParityCases, abortParityChecks, abortParitySource, buildProgram, installMinimalDom, type ExecutionResult } from '@code-trainer/language-javascript'
import { linkProjectModules, VirtualFileSystem } from '@code-trainer/project-runtime'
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
  starterCode: abortParitySource(environment), skills: ['javascript.promises'], guidance: 'independent', hints: [], reward: { xp: 0 }, requiresRun: false,
  runtime: {
    environment,
    timeoutMs: 2000,
    maxOutputBytes: 32768,
    capabilities: { network: false, storage: false, timers: false, dom: environment === 'dom' },
  },
  checks: abortParityChecks(environment),
  authoring: { referenceSolution: abortParitySource(environment), acceptedSolutions: [{ name: 'corpus', source: abortParitySource(environment) }], rejectedSolutions: [{ name: 'empty', source: '' }] },
}) as Challenge

/**
 * The browser Check path: the same program builder and Judgment, with platform
 * APIs. DOM runs get the shared minimal document; real-DOM parity is in e2e.
 */
async function browserJudgment(program: string, challenge: Challenge): Promise<CheckOutcome[]> {
  const run = new Function(buildProgram(program, probesForChecks(challenge.checks))) as () => Promise<{ logs: string[]; probes: ExecutionResult['probes']; runtimeError?: string }>
  const restore = challenge.runtime.environment === 'dom' ? installMinimalDom() : () => {}
  const raw = await run().finally(restore)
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
      const program = abortParitySource(environment)
      const browser = await browserJudgment(program, challenge)
      const server = await new AuthoritativeEvaluationService().check(program, challenge)

      expect(server.execution.error).toBeUndefined()
      expect(summary(server.outcomes)).toEqual(summary(browser))
      expect(server.outcomes).toHaveLength(abortParityCases(environment).length)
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

  it('virtual:server fetch honours an AbortSignal in the QuickJS authority as in the browser', async () => {
    // docs/37 MR 4a: projects' simulated backend, linked and judged like a milestone.
    const files = new VirtualFileSystem([
      { path: '/server/app.js', content: `import { createServer } from 'virtual:server';
export const calls = [];
export const app = createServer();
app.get('/api/ping', (req, res) => { calls.push(req.query.n); res.json({ n: req.query.n }); });` },
      { path: '/__checks__/abort.js', content: `import { calls } from '../server/app.js';
async function attempt(n, signal) {
  try { return 'ok:' + (await (await fetch('/api/ping?n=' + n, { signal })).json()).n; }
  catch (error) { return error.name; }
}
export async function scenario() {
  const before = new AbortController();
  before.abort();
  const during = new AbortController();
  const pending = attempt(2, during.signal);
  during.abort();
  return [await attempt(1, before.signal), await pending, await attempt(3, new AbortController().signal), calls.join(',')];
}` },
    ])
    const program = linkProjectModules(files, '/__checks__/abort.js', { virtualApi: true, serverEntry: '/server/app.js', connectOptions: { log: false } }).source
    const challenge = { ...corpusChallenge('dom'), checks: [{ type: 'functionReturns', label: 'aborted requests reject and never reach the server', name: 'scenario', args: [], value: ['AbortError', 'AbortError', 'ok:3', '3'] }] } as Challenge
    const browser = await browserJudgment(program, challenge)
    const server = await new AuthoritativeEvaluationService().check(program, challenge)
    expect(server.execution.error).toBeUndefined()
    expect(summary(browser)).toEqual([['aborted requests reject and never reach the server', true]])
    expect(summary(server.outcomes)).toEqual(summary(browser))
  })
})
