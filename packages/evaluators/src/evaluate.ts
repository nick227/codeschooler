import type { ChallengeCheck } from '@code-trainer/content-schema'
import {
  formatSnapshot,
  snapshotValue,
  truncateErrorText,
  type ExecutionResult,
  type ProbeResult,
  type ValueSnapshot,
} from '@code-trainer/language-javascript'
import type { TypeDiagnostic } from '@code-trainer/language-typescript'
import { checkCallExpression, rendersProbeExpression } from './probes'

export type CheckStatus = 'passed' | 'failed' | 'error'

export type CheckFailureReason =
  | 'missing-binding'
  | 'wrong-binding-type'
  | 'wrong-value'
  | 'wrong-output'
  | 'runtime-error'
  | 'type-error'

export interface CheckOutcomeError {
  name?: string
  message: string
  raw: string
}

export interface CheckOutcome {
  check: ChallengeCheck
  status: CheckStatus
  passed: boolean
  /** Neutral title describing what is tested, never implying an outcome. */
  label: string
  /** Full operation tested (e.g. countKeys({ a: 1, b: 2 }) or variable/output target). */
  operation: string
  expected?: ValueSnapshot
  actual?: ValueSnapshot
  failureReason?: CheckFailureReason
  detail?: string
  error?: CheckOutcomeError
  logs?: string[]
  logsTruncated?: boolean
}

function formatCallArgs(args: unknown[], maxLength?: number): string {
  const rendered = args.map((arg) => formatSnapshot(snapshotValue(arg), { compact: true })).join(', ')
  if (maxLength && rendered.length > maxLength) {
    return `${rendered.slice(0, Math.max(1, maxLength - 1))}…`
  }
  return rendered
}

/** Describes the exact operation or binding inspected by a check. */
export function describeCheckOperation(check: ChallengeCheck): string {
  switch (check.type) {
    case 'variableExists':
    case 'variableEquals':
    case 'arrayEquals':
    case 'objectEquals':
    case 'functionExists':
      return check.name
    case 'functionReturns':
      return `${check.name}(${formatCallArgs(check.args ?? [])})`
    case 'outputEquals':
    case 'outputContains':
      return 'console.log output'
    case 'typeCheck':
      return check.typeTests ? 'TypeScript compiler, with type tests' : 'TypeScript compiler'
    case 'renders':
      return jsxCall(check.component, check.props ?? {})
  }
}

/** The component as JSX with its props, such as <StockBadge count={0} />. Long values are shortened. */
function jsxCall(component: string, props: Record<string, unknown>): string {
  const attributes = Object.entries(props).map(([name, value]) => {
    if (typeof value === 'string') return `${name}=${JSON.stringify(value)}`
    if (value && typeof value === 'object' && '$spy' in value) return `${name}={${String((value as { $spy: unknown }).$spy)}}`
    const json = JSON.stringify(value) ?? 'undefined'
    return `${name}={${json.length > 60 ? `${json.slice(0, 57)}…` : json}}`
  })
  return `<${[component, ...attributes].join(' ')} />`
}

/** Neutral, outcome-free title describing what a check verifies. */
export function describeCheckTitle(check: ChallengeCheck): string {
  if (check.label) return check.label
  switch (check.type) {
    case 'variableExists':
      return `Declare variable ${check.name}`
    case 'variableEquals':
      return `Value of ${check.name}`
    case 'arrayEquals':
      return `Array ${check.name}`
    case 'objectEquals':
      return `Object ${check.name}`
    case 'functionExists':
      return `Define function ${check.name}`
    case 'functionReturns':
      return `${check.name}(${formatCallArgs(check.args ?? [], 72)})`
    case 'outputEquals':
      return 'Console output'
    case 'outputContains':
      return `Console output includes ${formatSnapshot(snapshotValue(check.value), { compact: true, maxLength: 48 })}`
    case 'typeCheck':
      return check.typeTests ? 'The code type-checks and the type tests pass' : 'The code type-checks'
    case 'renders':
      return `${check.component} renders and responds as expected`
  }
}

function buildOutcomeError(probe: ProbeResult | undefined): CheckOutcomeError {
  const rawMessage = probe?.error ?? 'Unknown error'
  const name = probe?.errorName
  const formatted = name && !rawMessage.startsWith(name) ? `${name}: ${rawMessage}` : rawMessage
  const bounded = truncateErrorText(formatted)
  return {
    ...(name ? { name } : {}),
    message: bounded,
    raw: truncateErrorText(rawMessage),
  }
}

function probeLogMeta(probe: ProbeResult | undefined): Pick<CheckOutcome, 'logs' | 'logsTruncated'> {
  if (!probe?.logs?.length) return {}
  return {
    logs: probe.logs,
    ...(probe.logsTruncated ? { logsTruncated: true } : {}),
  }
}

function describeTypedValue(snapshot: ValueSnapshot): string {
  const formatted = formatSnapshot(snapshot, { compact: true, maxLength: 60 })
  if (snapshot.kind === 'undefined' || snapshot.kind === 'null') {
    return formatted
  }
  const typeLabel = snapshotTypeLabel(snapshot)
  if (formatted.startsWith('[') || formatted.startsWith(`${typeLabel}(`)) {
    return formatted
  }
  return `${typeLabel} ${formatted}`
}

function mismatchDetail(expected: ValueSnapshot, actual: ValueSnapshot): string | undefined {
  const expectedType = snapshotTypeLabel(expected)
  const actualType = snapshotTypeLabel(actual)
  if (expectedType !== actualType) {
    return `Expected ${describeTypedValue(expected)}, received ${describeTypedValue(actual)}.`
  }
  return undefined
}

function snapshotTypeLabel(snapshot: ValueSnapshot): string {
  switch (snapshot.kind) {
    case 'undefined':
    case 'null':
    case 'boolean':
    case 'number':
    case 'string':
    case 'bigint':
    case 'symbol':
    case 'function':
    case 'array':
    case 'object':
      return snapshot.kind
    case 'date':
      return 'Date'
    case 'regexp':
      return 'RegExp'
    case 'error':
      return snapshot.name
    case 'map':
      return 'Map'
    case 'set':
      return 'Set'
    case 'circular':
      return 'circular reference'
    case 'unserializable':
      return snapshot.tag
  }
}

function snapshotMatchesExpected(snapshot: ValueSnapshot, expected: unknown, fallbackValue: unknown): boolean {
  switch (snapshot.kind) {
    case 'undefined':
    case 'bigint':
    case 'symbol':
    case 'function':
    case 'date':
    case 'regexp':
    case 'error':
    case 'circular':
    case 'map':
    case 'set':
    case 'unserializable':
      return false
    case 'null':
      return expected === null
    case 'boolean':
      return expected === snapshot.value
    case 'number':
      if (snapshot.special === 'NaN' || snapshot.special === 'Infinity' || snapshot.special === '-Infinity') {
        return false
      }
      if (snapshot.special === '-0') {
        return typeof expected === 'number' && expected === 0
      }
      return Object.is(snapshot.value, expected)
    case 'string':
      if (typeof expected !== 'string') return false
      if (snapshot.truncated) {
        return snapshot.length === expected.length && expected.startsWith(snapshot.value) && deepEqual(fallbackValue, expected)
      }
      return snapshot.value === expected
    case 'array': {
      if (!Array.isArray(expected) || snapshot.length !== expected.length) return false
      const fallbackArray = Array.isArray(fallbackValue) ? fallbackValue : undefined
      for (let index = 0; index < snapshot.items.length; index += 1) {
        if (!snapshotMatchesExpected(snapshot.items[index]!, expected[index], fallbackArray?.[index])) {
          return false
        }
      }
      return snapshot.truncated ? deepEqual(fallbackValue, expected) : true
    }
    case 'object': {
      if (typeof expected !== 'object' || expected === null || Array.isArray(expected)) return false
      const expectedRecord = expected as Record<string, unknown>
      const expectedKeys = Object.keys(expectedRecord)
      if (snapshot.keysCount !== expectedKeys.length) return false
      const fallbackRecord =
        typeof fallbackValue === 'object' && fallbackValue !== null && !Array.isArray(fallbackValue)
          ? (fallbackValue as Record<string, unknown>)
          : undefined
      for (const [key, entrySnapshot] of snapshot.entries) {
        if (!Object.prototype.hasOwnProperty.call(expectedRecord, key)) return false
        if (!snapshotMatchesExpected(entrySnapshot, expectedRecord[key], fallbackRecord?.[key])) {
          return false
        }
      }
      return snapshot.truncated ? deepEqual(fallbackValue, expected) : true
    }
  }
}

function matchesExpected(probe: ProbeResult, expected: unknown): boolean {
  if (probe.snapshot) {
    return snapshotMatchesExpected(probe.snapshot, expected, probe.value)
  }
  return deepEqual(probe.value, expected)
}

function actualSnapshotOf(probe: ProbeResult): ValueSnapshot {
  return probe.snapshot ?? snapshotValue(probe.value)
}

/**
 * Facts Judgment needs that Execution does not produce. For TypeScript, the
 * compiler's errors, keyed by each typeCheck's typeTests ('' for none).
 */
export interface JudgmentContext {
  typeChecks?: Record<string, TypeDiagnostic[]>
}

type CheckEvaluator = (check: ChallengeCheck, result: ExecutionResult, context: JudgmentContext) => CheckOutcome

/** The key typeCheck results are stored under. */
export function typeCheckKey(check: { typeTests?: string }): string {
  return check.typeTests ?? ''
}

function describeTypeErrors(diagnostics: TypeDiagnostic[]): string {
  const [first] = diagnostics
  if (!first) return ''
  const where = first.inTypeTests ? 'Type tests' : `Line ${first.line}`
  const more = diagnostics.length > 1 ? ` (${diagnostics.length - 1} more type error${diagnostics.length > 2 ? 's' : ''})` : ''
  return `${where}: ${first.learnerMessage}${more}`
}

const evaluatorRegistry = {
  renders: ((check, result) => {
    if (check.type !== 'renders') return incompatibleCheck(check)
    const label = describeCheckTitle(check)
    const operation = describeCheckOperation(check)
    const probe = result.probes[rendersProbeExpression(check)]
    if (!probe?.ok) {
      return { check, status: 'error', passed: false, label, operation, failureReason: 'runtime-error', error: buildOutcomeError(probe), ...probeLogMeta(probe) }
    }
    const value = probe.value as { failures?: unknown; missing?: unknown } | undefined
    const failures = Array.isArray(value?.failures) ? value.failures.map(String) : ['The React runtime did not report a result.']
    if (failures.length === 0) return { check, status: 'passed', passed: true, label, operation }
    return {
      check,
      status: 'failed',
      passed: false,
      label,
      operation,
      failureReason: value?.missing === true ? 'missing-binding' : 'wrong-value',
      detail: failures[0],
      ...probeLogMeta(probe),
    }
  }) satisfies CheckEvaluator,

  typeCheck: ((check, _result, context) => {
    if (check.type !== 'typeCheck') return incompatibleCheck(check)
    const label = describeCheckTitle(check)
    const operation = describeCheckOperation(check)
    const diagnostics = context.typeChecks?.[typeCheckKey(check)]
    if (!diagnostics) {
      return {
        check,
        status: 'error',
        passed: false,
        label,
        operation,
        failureReason: 'type-error',
        error: { message: 'This code was not type-checked.', raw: 'missing TypeScript compile result' },
      }
    }
    if (diagnostics.length === 0) return { check, status: 'passed', passed: true, label, operation }
    return { check, status: 'failed', passed: false, label, operation, failureReason: 'type-error', detail: describeTypeErrors(diagnostics) }
  }) satisfies CheckEvaluator,

  variableExists: ((check, result) => {
    if (check.type !== 'variableExists') return incompatibleCheck(check)
    const probe = result.probes[`typeof ${check.name}`]
    const label = describeCheckTitle(check)
    const operation = describeCheckOperation(check)
    if (probe?.ok && probe.value !== 'undefined') {
      return { check, status: 'passed', passed: true, label, operation }
    }
    return {
      check,
      status: 'failed',
      passed: false,
      label,
      operation,
      failureReason: 'missing-binding',
      detail: `${check.name} is not defined.`,
    }
  }) satisfies CheckEvaluator,

  variableEquals: ((check, result) => {
    if (check.type !== 'variableEquals') return incompatibleCheck(check)
    const typeProbe = result.probes[`typeof ${check.name}`]
    const valueProbe = result.probes[check.name]
    const label = describeCheckTitle(check)
    const operation = describeCheckOperation(check)
    const expected = snapshotValue(check.value)

    if (!typeProbe?.ok || typeProbe.value === 'undefined') {
      return {
        check,
        status: 'failed',
        passed: false,
        label,
        operation,
        expected,
        failureReason: 'missing-binding',
        detail: `${check.name} is not defined.`,
      }
    }
    if (!valueProbe?.ok) {
      return {
        check,
        status: 'error',
        passed: false,
        label,
        operation,
        expected,
        failureReason: 'runtime-error',
        error: buildOutcomeError(valueProbe),
        ...probeLogMeta(valueProbe),
      }
    }

    const actual = actualSnapshotOf(valueProbe)
    const passed = matchesExpected(valueProbe, check.value)
    return {
      check,
      status: passed ? 'passed' : 'failed',
      passed,
      label,
      operation,
      expected,
      actual,
      ...probeLogMeta(valueProbe),
      ...(passed ? {} : { failureReason: 'wrong-value' as const, detail: mismatchDetail(expected, actual) }),
    }
  }) satisfies CheckEvaluator,

  outputEquals: ((check, result) => {
    if (check.type !== 'outputEquals') return incompatibleCheck(check)
    const actualText = result.logs.join('\n').trim()
    const expectedText = check.value.trim()
    const passed = actualText === expectedText
    const expected = snapshotValue(expectedText)
    const actual = snapshotValue(actualText)
    return {
      check,
      status: passed ? 'passed' : 'failed',
      passed,
      label: describeCheckTitle(check),
      operation: describeCheckOperation(check),
      expected,
      actual,
      ...(passed
        ? {}
        : {
            failureReason: 'wrong-output' as const,
            detail: result.logs.length === 0 ? 'Nothing was printed to the console.' : undefined,
          }),
    }
  }) satisfies CheckEvaluator,

  outputContains: ((check, result) => {
    if (check.type !== 'outputContains') return incompatibleCheck(check)
    const actualText = result.logs.join('\n')
    const passed = actualText.includes(check.value)
    const expected = snapshotValue(check.value)
    const actual = snapshotValue(actualText)
    return {
      check,
      status: passed ? 'passed' : 'failed',
      passed,
      label: describeCheckTitle(check),
      operation: describeCheckOperation(check),
      expected,
      actual,
      ...(passed
        ? {}
        : {
            failureReason: 'wrong-output' as const,
            detail:
              result.logs.length === 0
                ? 'Nothing was printed to the console.'
                : `Console output did not include ${formatSnapshot(expected, { compact: true, maxLength: 60 })}.`,
          }),
    }
  }) satisfies CheckEvaluator,

  functionExists: ((check, result) => {
    if (check.type !== 'functionExists') return incompatibleCheck(check)
    const probe = result.probes[`typeof ${check.name}`]
    const label = describeCheckTitle(check)
    const operation = describeCheckOperation(check)
    if (probe?.ok && probe.value === 'function') {
      return { check, status: 'passed', passed: true, label, operation }
    }
    const wrongType = probe?.ok && typeof probe.value === 'string' && probe.value !== 'undefined'
    return {
      check,
      status: 'failed',
      passed: false,
      label,
      operation,
      failureReason: wrongType ? 'wrong-binding-type' : 'missing-binding',
      detail: wrongType
        ? `${check.name} is a ${String(probe.value)}, not a function.`
        : `Function ${check.name} is not defined.`,
    }
  }) satisfies CheckEvaluator,

  functionReturns: ((check, result) => {
    if (check.type !== 'functionReturns') return incompatibleCheck(check)
    const typeProbe = result.probes[`typeof ${check.name}`]
    const callProbe = result.probes[checkCallExpression(check.name, check.args ?? [])]
    const label = describeCheckTitle(check)
    const operation = describeCheckOperation(check)
    const expected = snapshotValue(check.value)

    if (!typeProbe?.ok || typeProbe.value === 'undefined') {
      return {
        check,
        status: 'failed',
        passed: false,
        label,
        operation,
        expected,
        failureReason: 'missing-binding',
        detail: `Function ${check.name} is not defined.`,
      }
    }
    if (typeProbe.value !== 'function') {
      return {
        check,
        status: 'failed',
        passed: false,
        label,
        operation,
        expected,
        failureReason: 'wrong-binding-type',
        detail: `${check.name} is a ${String(typeProbe.value)}, not a function.`,
      }
    }
    if (!callProbe?.ok) {
      return {
        check,
        status: 'error',
        passed: false,
        label,
        operation,
        expected,
        failureReason: 'runtime-error',
        error: buildOutcomeError(callProbe),
        ...probeLogMeta(callProbe),
      }
    }

    const actual = actualSnapshotOf(callProbe)
    const passed = matchesExpected(callProbe, check.value)
    return {
      check,
      status: passed ? 'passed' : 'failed',
      passed,
      label,
      operation,
      expected,
      actual,
      ...probeLogMeta(callProbe),
      ...(passed ? {} : { failureReason: 'wrong-value' as const, detail: mismatchDetail(expected, actual) }),
    }
  }) satisfies CheckEvaluator,

  arrayEquals: ((check, result) => {
    if (check.type !== 'arrayEquals') return incompatibleCheck(check)
    const typeProbe = result.probes[`typeof ${check.name}`]
    const valueProbe = result.probes[check.name]
    const label = describeCheckTitle(check)
    const operation = describeCheckOperation(check)
    const expected = snapshotValue(check.value)

    if ((typeProbe?.ok && typeProbe.value === 'undefined') || (!typeProbe && !valueProbe)) {
      return {
        check,
        status: 'failed',
        passed: false,
        label,
        operation,
        expected,
        failureReason: 'missing-binding',
        detail: `${check.name} is not defined.`,
      }
    }
    if (!valueProbe?.ok) {
      return {
        check,
        status: 'error',
        passed: false,
        label,
        operation,
        expected,
        failureReason: 'runtime-error',
        error: buildOutcomeError(valueProbe),
        ...probeLogMeta(valueProbe),
      }
    }

    const actual = actualSnapshotOf(valueProbe)
    if (actual.kind !== 'array') {
      return {
        check,
        status: 'failed',
        passed: false,
        label,
        operation,
        expected,
        actual,
        ...probeLogMeta(valueProbe),
        failureReason: 'wrong-binding-type',
        detail: `Expected an array for ${check.name}, received ${snapshotTypeLabel(actual)}.`,
      }
    }

    const passed = matchesExpected(valueProbe, check.value)
    return {
      check,
      status: passed ? 'passed' : 'failed',
      passed,
      label,
      operation,
      expected,
      actual,
      ...probeLogMeta(valueProbe),
      ...(passed ? {} : { failureReason: 'wrong-value' as const }),
    }
  }) satisfies CheckEvaluator,

  objectEquals: ((check, result) => {
    if (check.type !== 'objectEquals') return incompatibleCheck(check)
    const typeProbe = result.probes[`typeof ${check.name}`]
    const valueProbe = result.probes[check.name]
    const label = describeCheckTitle(check)
    const operation = describeCheckOperation(check)
    const expected = snapshotValue(check.value)

    if ((typeProbe?.ok && typeProbe.value === 'undefined') || (!typeProbe && !valueProbe)) {
      return {
        check,
        status: 'failed',
        passed: false,
        label,
        operation,
        expected,
        failureReason: 'missing-binding',
        detail: `${check.name} is not defined.`,
      }
    }
    if (!valueProbe?.ok) {
      return {
        check,
        status: 'error',
        passed: false,
        label,
        operation,
        expected,
        failureReason: 'runtime-error',
        error: buildOutcomeError(valueProbe),
        ...probeLogMeta(valueProbe),
      }
    }

    const actual = actualSnapshotOf(valueProbe)
    if (actual.kind !== 'object') {
      return {
        check,
        status: 'failed',
        passed: false,
        label,
        operation,
        expected,
        actual,
        ...probeLogMeta(valueProbe),
        failureReason: 'wrong-binding-type',
        detail: `Expected an object for ${check.name}, received ${snapshotTypeLabel(actual)}.`,
      }
    }

    const passed = matchesExpected(valueProbe, check.value)
    return {
      check,
      status: passed ? 'passed' : 'failed',
      passed,
      label,
      operation,
      expected,
      actual,
      ...probeLogMeta(valueProbe),
      ...(passed ? {} : { failureReason: 'wrong-value' as const }),
    }
  }) satisfies CheckEvaluator,
} satisfies Record<ChallengeCheck['type'], CheckEvaluator>

/** The declared-check registry is the sole correctness authority. */
export function evaluateChecks(checks: ChallengeCheck[], result: ExecutionResult, context: JudgmentContext = {}): CheckOutcome[] {
  return checks.map((check) => evaluatorRegistry[check.type](check, result, context))
}

export function isComplete(outcomes: CheckOutcome[]): boolean {
  return outcomes.length > 0 && outcomes.every((outcome) => outcome.passed)
}

function incompatibleCheck(check: ChallengeCheck): never {
  throw new Error(`Evaluator received an incompatible check: ${JSON.stringify(check)}`)
}

function deepEqual(left: unknown, right: unknown, seen = new WeakMap<object, object>()): boolean {
  if (Object.is(left, right)) return true
  if (typeof left !== 'object' || left === null || typeof right !== 'object' || right === null) return false
  if (Array.isArray(left) !== Array.isArray(right)) return false

  const previous = seen.get(left)
  if (previous) return previous === right
  seen.set(left, right)

  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((value, index) => deepEqual(value, right[index], seen))
  }

  const leftRecord = left as Record<string, unknown>
  const rightRecord = right as Record<string, unknown>
  const leftKeys = Object.keys(leftRecord).sort()
  const rightKeys = Object.keys(rightRecord).sort()
  return (
    leftKeys.length === rightKeys.length &&
    leftKeys.every((key, index) => key === rightKeys[index] && deepEqual(leftRecord[key], rightRecord[key], seen))
  )
}
