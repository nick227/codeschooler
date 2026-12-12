/**
 * MR02 Judgment parity — supersedes MR01 KNOWN DRIFT baselines.
 * Browser probes + Judgment now match the shared Check-judgment module.
 */
import type { ChallengeCheck } from '@code-trainer/content-schema'
import type { ExecutionResult } from '@code-trainer/language-javascript'
import { describe, expect, it } from 'vitest'
import { evaluateChecks } from '../evaluate'
import { checkCallExpression, probesForChecks } from '../probes'

function execution(overrides: Partial<ExecutionResult> = {}): ExecutionResult {
  return { success: true, logs: [], probes: {}, durationMs: 1, ...overrides }
}

describe('MR02 Judgment parity (browser evaluators)', () => {
  it('emits typeof + name probes for variableEquals', () => {
    expect(probesForChecks([{ type: 'variableEquals', name: 'score', value: 10 }])).toEqual([
      'typeof score',
      'score',
    ])
  })

  it('judges outputEquals from joined logs', () => {
    const outcomes = evaluateChecks(
      [{ type: 'outputEquals', value: 'idle' }],
      execution({ logs: ['idle'] }),
    )
    expect(outcomes[0]?.passed).toBe(true)
  })

  it('requests arrayEquals and objectEquals value probes', () => {
    const checks: ChallengeCheck[] = [
      { type: 'arrayEquals', name: 'items', value: [1, 2] },
      { type: 'objectEquals', name: 'bag', value: { a: 1 } },
    ]
    expect(probesForChecks(checks)).toEqual([
      'typeof items',
      'items',
      'typeof bag',
      'bag',
    ])
  })

  it('uses a single canonical functionReturns probe key (comma+space)', () => {
    const checks: ChallengeCheck[] = [
      { type: 'functionReturns', name: 'add', args: [2, 3], value: 5 },
    ]
    const key = checkCallExpression('add', [2, 3])
    expect(key).toBe('add(2, 3)')
    expect(probesForChecks(checks)).toContain(key)
    expect(probesForChecks(checks)).not.toContain('add(2,3)')
  })

  it('judges functionReturns only with the canonical probe key', () => {
    const checks: ChallengeCheck[] = [
      { type: 'functionReturns', name: 'add', args: [2, 3], value: 5 },
    ]
    const withCanonical = evaluateChecks(
      checks,
      execution({
        probes: {
          'typeof add': { ok: true, value: 'function' },
          'add(2, 3)': { ok: true, value: 5 },
        },
      }),
    )
    const withLegacyServerKey = evaluateChecks(
      checks,
      execution({
        probes: {
          'typeof add': { ok: true, value: 'function' },
          'add(2,3)': { ok: true, value: 5 },
        },
      }),
    )
    expect(withCanonical[0]?.passed).toBe(true)
    expect(withLegacyServerKey[0]?.passed).toBe(false)
  })
})
