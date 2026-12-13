import type { ChallengeCheck } from '@code-trainer/content-schema'
import { snapshotValue, type ExecutionResult } from '@code-trainer/language-javascript'
import { describe, expect, it } from 'vitest'
import { describeCheckOperation, describeCheckTitle, evaluateChecks, isComplete } from '../evaluate'

function execution(overrides: Partial<ExecutionResult> = {}): ExecutionResult {
  return { success: true, logs: [], probes: {}, durationMs: 1, ...overrides }
}

describe('evaluator registry', () => {
  it('evaluates every current check type semantically', () => {
    const checks: ChallengeCheck[] = [
      { type: 'variableExists', name: 'score' },
      { type: 'objectEquals', name: 'score', value: { total: 10, label: 'ok' } },
      { type: 'outputEquals', value: 'Hello' },
      { type: 'outputContains', value: 'ell' },
      { type: 'functionExists', name: 'add' },
      { type: 'functionReturns', name: 'add', args: [2, 3], value: 5 },
    ]
    const result = execution({
      logs: ['Hello'],
      probes: {
        'typeof score': { ok: true, value: 'object' },
        score: { ok: true, value: { label: 'ok', total: 10 } },
        'typeof add': { ok: true, value: 'function' },
        'add(2, 3)': { ok: true, value: 5 },
      },
    })

    const outcomes = evaluateChecks(checks, result)
    expect(outcomes.every((outcome) => outcome.passed && outcome.status === 'passed')).toBe(true)
    expect(isComplete(outcomes)).toBe(true)
  })

  it('produces neutral titles and operations that never imply an outcome', () => {
    expect(describeCheckTitle({ type: 'functionExists', name: 'countKeys' })).toBe('Define function countKeys')
    expect(describeCheckTitle({ type: 'variableExists', name: 'score' })).toBe('Declare variable score')
    expect(describeCheckTitle({ type: 'functionReturns', name: 'countKeys', args: [{ a: 1, b: 2 }], value: 2 })).toBe('countKeys({ a: 1, b: 2 })')
    expect(describeCheckOperation({ type: 'functionReturns', name: 'countKeys', args: [{ a: 1, b: 2 }], value: 2 })).toBe('countKeys({ a: 1, b: 2 })')
  })

  it('distinguishes failed values, missing functions, wrong types, and thrown runtime errors', () => {
    const checks: ChallengeCheck[] = [
      { type: 'functionExists', name: 'missingFn' },
      { type: 'functionExists', name: 'notAFn' },
      { type: 'functionReturns', name: 'countKeys', args: [{ a: 1, b: 2 }], value: 2 },
      { type: 'functionReturns', name: 'countKeys', args: [{}], value: 0 },
      { type: 'functionReturns', name: 'countKeys', args: [{ name: 'Ada' }], value: 1 },
    ]
    const outcomes = evaluateChecks(
      checks,
      execution({
        probes: {
          'typeof missingFn': { ok: true, value: 'undefined' },
          'typeof notAFn': { ok: true, value: 'number' },
          'typeof countKeys': { ok: true, value: 'function' },
          'countKeys({"a":1,"b":2})': {
            ok: true,
            value: '2',
            snapshot: snapshotValue('2'),
            logs: ['keys: a, b'],
          },
          'countKeys({})': {
            ok: false,
            error: 'Cannot convert undefined or null to object',
            errorName: 'TypeError',
            logs: ['about to throw'],
          },
          'countKeys({"name":"Ada"})': {
            ok: true,
            value: undefined,
            snapshot: snapshotValue(undefined),
          },
        },
      }),
    )

    expect(outcomes[0]).toMatchObject({ status: 'failed', failureReason: 'missing-binding' })
    expect(outcomes[1]).toMatchObject({ status: 'failed', failureReason: 'wrong-binding-type', detail: 'notAFn is a number, not a function.' })
    expect(outcomes[2]).toMatchObject({
      status: 'failed',
      failureReason: 'wrong-value',
      expected: { kind: 'number', value: 2 },
      actual: { kind: 'string', value: '2' },
      logs: ['keys: a, b'],
    })
    expect(outcomes[2]?.detail).toContain('Expected number 2, received string "2"')
    expect(outcomes[3]).toMatchObject({
      status: 'error',
      passed: false,
      failureReason: 'runtime-error',
      error: { name: 'TypeError', message: 'TypeError: Cannot convert undefined or null to object' },
      logs: ['about to throw'],
    })
    expect(outcomes[3]?.actual).toBeUndefined()
    expect(outcomes[4]).toMatchObject({
      status: 'failed',
      failureReason: 'wrong-value',
      actual: { kind: 'undefined' },
      detail: 'Expected number 1, received undefined.',
    })
  })

  it('never lets NaN, undefined, or non-JSON values match JSON expected values', () => {
    const outcomes = evaluateChecks(
      [
        { type: 'functionReturns', name: 'f', args: [1], value: null },
        { type: 'functionReturns', name: 'f', args: [2], value: [null] },
        { type: 'functionReturns', name: 'f', args: [3], value: {} },
      ],
      execution({
        probes: {
          'typeof f': { ok: true, value: 'function' },
          'f(1)': { ok: true, value: null, snapshot: snapshotValue(Number.NaN) },
          'f(2)': { ok: true, value: [null], snapshot: snapshotValue([undefined]) },
          'f(3)': { ok: true, value: {}, snapshot: snapshotValue({ a: undefined }) },
        },
      }),
    )
    expect(outcomes.every((o) => !o.passed && o.status === 'failed')).toBe(true)
  })

  it('does not treat a failed probe as an existing function', () => {
    const outcomes = evaluateChecks(
      [{ type: 'functionExists', name: 'add' }],
      execution({ probes: { 'typeof add': { ok: false, value: 'function' } } }),
    )
    expect(outcomes[0]?.passed).toBe(false)
  })

  it('keeps per-test logs isolated from outputEquals and from other test cases', () => {
    const checks: ChallengeCheck[] = [
      { type: 'outputEquals', value: 'top' },
      { type: 'functionReturns', name: 'double', args: [2], value: 4 },
      { type: 'functionReturns', name: 'double', args: [3], value: 6 },
    ]
    const outcomes = evaluateChecks(
      checks,
      execution({
        logs: ['top'],
        probes: {
          'typeof double': { ok: true, value: 'function' },
          'double(2)': { ok: true, value: 3, snapshot: snapshotValue(3), logs: ['in 2'] },
          'double(3)': { ok: true, value: 6, snapshot: snapshotValue(6), logs: ['in 3'] },
        },
      }),
    )
    expect(outcomes[0]).toMatchObject({ status: 'passed', passed: true })
    expect(outcomes[0]?.logs).toBeUndefined()
    expect(outcomes[1]).toMatchObject({ status: 'failed', logs: ['in 2'] })
    expect(outcomes[2]).toMatchObject({ status: 'passed', logs: ['in 3'] })
  })

  it('never completes an empty evaluator set', () => {
    expect(isComplete([])).toBe(false)
  })

  describe('arrayEquals and objectEquals', () => {
    it('arrayEquals exact match and ordering', () => {
      const checks: ChallengeCheck[] = [
        { type: 'arrayEquals', name: 'arr', value: [1, 2, 3] },
      ]
      const result = execution({ probes: { arr: { ok: true, value: [1, 2, 3] } } })
      const outcomes = evaluateChecks(checks, result)
      expect(outcomes[0]?.passed).toBe(true)

      // ordering matters
      const result2 = execution({ probes: { arr: { ok: true, value: [3, 2, 1] } } })
      const outcomes2 = evaluateChecks(checks, result2)
      expect(outcomes2[0]?.passed).toBe(false)
    })

    it('arrayEquals nested values and wrong length', () => {
      const checks: ChallengeCheck[] = [
        { type: 'arrayEquals', name: 'arr', value: [[1, 2], { a: 3 }] },
      ]
      const result = execution({ probes: { arr: { ok: true, value: [[1, 2], { a: 3 }] } } })
      expect(evaluateChecks(checks, result)[0]?.passed).toBe(true)

      const result2 = execution({ probes: { arr: { ok: true, value: [[1, 2]] } } })
      expect(evaluateChecks(checks, result2)[0]?.passed).toBe(false)
    })

    it('objectEquals exact match, missing key, nested and primitive mismatch', () => {
      const checks: ChallengeCheck[] = [
        { type: 'objectEquals', name: 'obj', value: { x: 1, y: { z: 2 } } },
      ]
      const result = execution({ probes: { obj: { ok: true, value: { y: { z: 2 }, x: 1 } } } })
      // key order should not matter
      expect(evaluateChecks(checks, result)[0]?.passed).toBe(true)

      const result2 = execution({ probes: { obj: { ok: true, value: { x: 1 } } } })
      expect(evaluateChecks(checks, result2)[0]?.passed).toBe(false)

      const result3 = execution({ probes: { obj: { ok: true, value: { x: 1, y: { z: 3 } } } } })
      expect(evaluateChecks(checks, result3)[0]?.passed).toBe(false)
    })
  })
})
