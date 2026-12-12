/**
 * MR01 characterization — documents current Judgment behavior without changing it.
 *
 * KNOWN DRIFT cases are temporary baselines. MR02 supersedes them with parity
 * requirements against the unified Check-judgment module (see docs/adr/0001).
 */
import type { ChallengeCheck } from '@code-trainer/content-schema'
import type { ExecutionResult } from '@code-trainer/language-javascript'
import { describe, expect, it } from 'vitest'
import { evaluateChecks } from '../evaluate'
import { probesForChecks } from '../probes'

function execution(overrides: Partial<ExecutionResult> = {}): ExecutionResult {
  return { success: true, logs: [], probes: {}, durationMs: 1, ...overrides }
}

describe('MR01 Judgment characterization (browser evaluators)', () => {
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

  /**
   * KNOWN DRIFT — MR02 SUPERSEDES.
   * evaluateChecks supports arrayEquals/objectEquals, but probesForChecks does
   * not request value probes, so browser Execution never supplies them.
   */
  it('KNOWN DRIFT (MR02 supersedes): probesForChecks omits arrayEquals and objectEquals', () => {
    const checks: ChallengeCheck[] = [
      { type: 'arrayEquals', name: 'items', value: [1, 2] },
      { type: 'objectEquals', name: 'bag', value: { a: 1 } },
    ]
    expect(probesForChecks(checks)).toEqual([])
  })

  /**
   * KNOWN DRIFT — MR02 SUPERSEDES.
   * Browser probe keys serialize args with ", " (comma + space).
   * Server AuthoritativeEvaluationService uses "," (comma only).
   */
  it('KNOWN DRIFT (MR02 supersedes): functionReturns probe keys use comma+space', () => {
    const checks: ChallengeCheck[] = [
      { type: 'functionReturns', name: 'add', args: [2, 3], value: 5 },
    ]
    const probes = probesForChecks(checks)
    expect(probes).toContain('add(2, 3)')
    expect(probes).not.toContain('add(2,3)')
  })

  it('KNOWN DRIFT (MR02 supersedes): functionReturns judgment looks up comma+space keys only', () => {
    const checks: ChallengeCheck[] = [
      { type: 'functionReturns', name: 'add', args: [2, 3], value: 5 },
    ]
    const withBrowserKey = evaluateChecks(
      checks,
      execution({
        probes: {
          'typeof add': { ok: true, value: 'function' },
          'add(2, 3)': { ok: true, value: 5 },
        },
      }),
    )
    const withServerKey = evaluateChecks(
      checks,
      execution({
        probes: {
          'typeof add': { ok: true, value: 'function' },
          'add(2,3)': { ok: true, value: 5 },
        },
      }),
    )
    expect(withBrowserKey[0]?.passed).toBe(true)
    expect(withServerKey[0]?.passed).toBe(false)
  })
})
