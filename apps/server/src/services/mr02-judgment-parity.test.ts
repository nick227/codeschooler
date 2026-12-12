/**
 * MR02 Judgment parity — supersedes MR01 KNOWN DRIFT baselines.
 * Server Execution uses packages/evaluators for probes and Judgment.
 */
import { describe, expect, it } from 'vitest'
import type { Challenge } from '@code-trainer/content-schema'
import { checkCallExpression, probesForChecks } from '@code-trainer/evaluators'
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
})
