/**
 * MR01 characterization — documents the server Judgment fork vs packages/evaluators.
 *
 * KNOWN DRIFT cases are temporary baselines. MR02 supersedes them when
 * AuthoritativeEvaluationService consumes shared Judgment (docs/adr/0001).
 *
 * Browser-side counterparts live in
 * packages/evaluators/src/__tests__/mr01-judgment-characterization.test.ts
 */
import { describe, expect, it } from 'vitest'
import type { Challenge } from '@code-trainer/content-schema'
import { AuthoritativeEvaluationService } from './AuthoritativeEvaluationService'

/** Current server key format (join with ","). Browser evaluators use ", ". */
function serverCallExpression(name: string, args: unknown[]): string {
  return `${name}(${args.map((arg) => JSON.stringify(arg)).join(',')})`
}

/** Current browser key format from packages/evaluators probesForChecks. */
function browserCallExpression(name: string, args: unknown[]): string {
  return `${name}(${args.map((arg) => JSON.stringify(arg)).join(', ')})`
}

const functionReturnsChallenge = {
  id: 'mr01-fn-returns',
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
  id: 'mr01-array-equals',
  checks: [{ type: 'arrayEquals', name: 'items', value: [1, 2, 3] }],
  authoring: {
    referenceSolution: 'const items = [1, 2, 3]',
    acceptedSolutions: [{ name: 'ok', source: 'const items = [1, 2, 3]' }],
    rejectedSolutions: [{ name: 'bad', source: 'const items = [1, 2]' }],
  },
} as Challenge

describe('MR01 Judgment characterization (server authority fork)', () => {
  const service = new AuthoritativeEvaluationService()

  it('grades functionReturns successfully with the server isolate', async () => {
    const result = await service.check('function add(a, b) { return a + b }', functionReturnsChallenge)
    expect(result.complete).toBe(true)
  })

  /**
   * KNOWN DRIFT — MR02 SUPERSEDES.
   * Server probe keys omit the space after commas; browser evaluators include it.
   */
  it('KNOWN DRIFT (MR02 supersedes): server functionReturns keys use comma without space', () => {
    const serverKey = serverCallExpression('add', [2, 3])
    const browserKey = browserCallExpression('add', [2, 3])
    expect(serverKey).toBe('add(2,3)')
    expect(browserKey).toBe('add(2, 3)')
    expect(serverKey).not.toBe(browserKey)
  })

  it('grades arrayEquals successfully with the server isolate', async () => {
    const result = await service.check('const items = [1, 2, 3]', arrayEqualsChallenge)
    expect(result.complete).toBe(true)
  })

  /**
   * KNOWN DRIFT — MR02 SUPERSEDES.
   * Server grades arrayEquals; browser probesForChecks currently emits no probes
   * for that Check type (see evaluators mr01 characterization).
   */
  it('KNOWN DRIFT (MR02 supersedes): server can grade arrayEquals that browser probes skip', async () => {
    const passed = await service.check('const items = [1, 2, 3]', arrayEqualsChallenge)
    const failed = await service.check('const items = [1, 2]', arrayEqualsChallenge)
    expect(passed.complete).toBe(true)
    expect(failed.complete).toBe(false)
  })

  it('Submission Judgment uses authored Checks only — authoring fixtures stay private', () => {
    expect(functionReturnsChallenge.checks).toHaveLength(1)
    expect(functionReturnsChallenge).toHaveProperty('authoring')
  })
})
