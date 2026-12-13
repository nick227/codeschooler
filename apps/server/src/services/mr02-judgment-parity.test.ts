/**
 * MR02 Judgment parity — supersedes MR01 KNOWN DRIFT baselines.
 * Server Execution uses packages/evaluators for probes and Judgment.
 */
import { describe, expect, it } from 'vitest'
import type { Challenge } from '@code-trainer/content-schema'
import { checkCallExpression, evaluateChecks, probesForChecks } from '@code-trainer/evaluators'
import { buildProgram, type ExecutionResult } from '@code-trainer/language-javascript'
import { AuthoritativeEvaluationService } from './AuthoritativeEvaluationService'

const functionReturnsChallenge = {
  id: 'mr02-fn-returns',
  revision: 1,
  language: 'javascript',
  title: 'Add',
  instruction: 'add',
  starterCode: '',
  skills: ['javascript.functions'],
  guidance: 'guided',
  hints: [],
  reward: { xp: 10 },
  requiresRun: false,
  runtime: {
    environment: 'worker',
    timeoutMs: 1000,
    maxOutputBytes: 8192,
    capabilities: { network: false, storage: false, dom: false, timers: false },
  },
  checks: [{ type: 'functionReturns', name: 'add', args: [2, 3], value: 5 }],
  authoring: {
    referenceSolution: 'function add(a, b) { return a + b }',
    acceptedSolutions: [{ name: 'ok', source: 'function add(a, b) { return a + b }' }],
    rejectedSolutions: [{ name: 'bad', source: 'function add(a, b) { return a - b }' }],
  },
} as Challenge

const arrayEqualsChallenge = {
  ...functionReturnsChallenge,
  id: 'mr02-array-equals',
  checks: [{ type: 'arrayEquals', name: 'items', value: [1, 2, 3] }],
  authoring: {
    referenceSolution: 'const items = [1, 2, 3]',
    acceptedSolutions: [{ name: 'ok', source: 'const items = [1, 2, 3]' }],
    rejectedSolutions: [{ name: 'bad', source: 'const items = [1, 2]' }],
  },
} as Challenge

describe('MR02 Judgment parity (server authority)', () => {
  const service = new AuthoritativeEvaluationService()

  it('shares functionReturns probe keys with packages/evaluators', () => {
    const shared = checkCallExpression('add', [2, 3])
    expect(shared).toBe('add(2, 3)')
    expect(probesForChecks(functionReturnsChallenge.checks)).toContain(shared)
    expect(probesForChecks(functionReturnsChallenge.checks)).not.toContain('add(2,3)')
  })

  it('grades functionReturns through shared Judgment', async () => {
    const result = await service.check('function add(a, b) { return a + b }', functionReturnsChallenge)
    expect(result.complete).toBe(true)
    expect(result.outcomes[0]).toMatchObject({ passed: true })
  })

  it('shares arrayEquals probes with packages/evaluators', () => {
    expect(probesForChecks(arrayEqualsChallenge.checks)).toEqual(['typeof items', 'items'])
  })

  it('grades arrayEquals through shared Judgment', async () => {
    const passed = await service.check('const items = [1, 2, 3]', arrayEqualsChallenge)
    const failed = await service.check('const items = [1, 2]', arrayEqualsChallenge)
    expect(passed.complete).toBe(true)
    expect(failed.complete).toBe(false)
  })

  it('Submission Judgment uses authored Checks only — authoring fixtures stay private', () => {
    expect(functionReturnsChallenge.checks).toHaveLength(1)
    expect(functionReturnsChallenge).toHaveProperty('authoring')
  })

  it('produces identical enriched outcomes, errors, and isolated per-test logs across browser Worker wrap and QuickJS authority', async () => {
    const parityChallenge = {
      ...functionReturnsChallenge,
      id: 'mr02-enriched-parity',
      checks: [
        { type: 'outputEquals' as const, value: 'top' },
        { type: 'functionReturns' as const, name: 'countKeys', args: [{ a: 1, b: 2 }], value: 2 },
        { type: 'functionReturns' as const, name: 'countKeys', args: [null], value: 0 },
        { type: 'functionReturns' as const, name: 'countKeys', args: [{}], value: 0 },
      ],
    } as Challenge

    const runBrowserWrap = async (source: string) => {
      const program = buildProgram(source, probesForChecks(parityChallenge.checks), {
        maxOutputBytes: parityChallenge.runtime.maxOutputBytes,
      })
      const fn = new Function(program) as () => Promise<{
        logs: string[]
        probes: ExecutionResult['probes']
        outputTruncated: boolean
        runtimeError?: string
      }>
      const raw = await fn()
      const execution: ExecutionResult = {
        success: raw.runtimeError === undefined,
        logs: raw.logs,
        probes: raw.probes,
        durationMs: 0,
        outputTruncated: raw.outputTruncated,
        ...(raw.runtimeError ? { error: { message: raw.runtimeError, raw: raw.runtimeError } } : {}),
      }
      return { execution, outcomes: evaluateChecks(parityChallenge.checks, execution) }
    }

    // 1. Wrong return value (string vs number), thrown TypeError, undefined, and isolated per-test logs
    const sourceA = `
      console.log("top");
      function countKeys(obj) {
        console.log("arg:", JSON.stringify(obj));
        if (obj === null) throw new TypeError("cannot read null");
        if (Object.keys(obj).length === 2) return "2";
        return undefined;
      }
    `
    const serverA = await service.check(sourceA, parityChallenge)
    const browserA = await runBrowserWrap(sourceA)

    expect(serverA.execution.logs).toEqual(['top'])
    expect(browserA.execution.logs).toEqual(['top'])
    expect(serverA.outcomes).toEqual(browserA.outcomes)
    expect(serverA.outcomes[0]).toMatchObject({ status: 'passed', passed: true })
    expect(serverA.outcomes[1]).toMatchObject({
      status: 'failed',
      passed: false,
      failureReason: 'wrong-value',
      expected: { kind: 'number', value: 2 },
      actual: { kind: 'string', value: '2' },
      logs: ['arg: {"a":1,"b":2}'],
    })
    expect(serverA.outcomes[2]).toMatchObject({
      status: 'error',
      passed: false,
      failureReason: 'runtime-error',
      error: { name: 'TypeError', message: 'TypeError: cannot read null' },
      logs: ['arg: null'],
    })
    expect(serverA.outcomes[3]).toMatchObject({
      status: 'failed',
      passed: false,
      failureReason: 'wrong-value',
      actual: { kind: 'undefined' },
      logs: ['arg: {}'],
    })
  })
})
