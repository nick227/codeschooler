import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CheckOutcome } from '@code-trainer/evaluators'
import { snapshotValue } from '@code-trainer/language-javascript'
import { DiagnosticsDock } from './DiagnosticsDock'
import { TestResultsList } from './TestResultsList'
import type { PublicChallenge, PublicCheck, WorkspaceViewState } from './workspace.types'

afterEach(() => {
  cleanup()
})

const checks: PublicCheck[] = [
  { type: 'functionExists', name: 'countKeys' },
  { type: 'functionReturns', name: 'countKeys', args: [{ a: 1, b: 2 }], value: 2 },
  { type: 'functionReturns', name: 'countKeys', args: [{}], value: 0 },
  { type: 'functionReturns', name: 'countKeys', args: [{ name: 'Ada' }], value: 1 },
]

const sampleOutcomes: CheckOutcome[] = [
  { check: checks[0] as CheckOutcome['check'], status: 'passed', passed: true, label: 'Define function countKeys', operation: 'countKeys' },
  {
    check: checks[1] as CheckOutcome['check'],
    status: 'failed',
    passed: false,
    label: 'countKeys({ a: 1, b: 2 })',
    operation: 'countKeys({ a: 1, b: 2 })',
    expected: snapshotValue(2),
    actual: snapshotValue(undefined),
    failureReason: 'wrong-value',
    detail: 'Expected number 2, received undefined.',
    logs: ['keys: a,b'],
  },
  {
    check: checks[2] as CheckOutcome['check'],
    status: 'error',
    passed: false,
    label: 'countKeys({})',
    operation: 'countKeys({})',
    expected: snapshotValue(0),
    failureReason: 'runtime-error',
    error: { name: 'TypeError', message: 'TypeError: boom', raw: 'boom' },
  },
  {
    check: checks[3] as CheckOutcome['check'],
    status: 'failed',
    passed: false,
    label: 'countKeys({ name: "Ada" })',
    operation: 'countKeys({ name: "Ada" })',
    expected: snapshotValue(1),
    actual: snapshotValue('1'),
    failureReason: 'wrong-value',
  },
]

describe('TestResultsList', () => {
  it('renders neutral untested state before any run', () => {
    render(
      <TestResultsList
        checks={checks}
        outcomes={[]}
        evaluationStatus="idle"
        evaluationSeq={0}
      />,
    )
    expect(screen.getByText(/Not run yet/i)).toBeInTheDocument()
    expect(screen.getByText('Define function countKeys')).toBeInTheDocument()
    expect(screen.getByText('countKeys({ a: 1, b: 2 })')).toBeInTheDocument()
    expect(screen.queryByText('✕')).not.toBeInTheDocument()
  })

  it('auto-expands only the first failure, supports Expand all, and shows logs only when present', () => {
    render(
      <TestResultsList
        checks={checks}
        outcomes={sampleOutcomes}
        evaluationStatus="evaluated"
        evaluationSeq={1}
      />,
    )

    expect(screen.getByText('1 passed · 2 failed · 1 error')).toBeInTheDocument()
    const toggles = screen.getAllByRole('button', { expanded: false })
    const expanded = screen.getAllByRole('button', { expanded: true })
    expect(expanded).toHaveLength(1)
    expect(expanded[0]).toHaveTextContent('countKeys({ a: 1, b: 2 })')
    expect(toggles.length).toBe(3)

    // First failure shows Expected, Received, and per-test Console logs.
    expect(screen.getByText('keys: a,b')).toBeInTheDocument()
    expect(screen.queryByText('TypeError: boom')).toBeInTheDocument() // compact preview on collapsed error row

    // Expand all opens all remaining failing/errored rows.
    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }))
    expect(screen.getAllByRole('button', { expanded: true })).toHaveLength(3)
    expect(screen.getByRole('button', { name: 'Collapse all' })).toBeInTheDocument()

    // Collapse all collapses them.
    fireEvent.click(screen.getByRole('button', { name: 'Collapse all' }))
    expect(screen.queryAllByRole('button', { expanded: true })).toHaveLength(0)
  })

  it('shows blocked runtime errors cleanly instead of claiming tests were not evaluated', () => {
    const onOpenConsole = vi.fn()
    render(
      <TestResultsList
        checks={checks}
        outcomes={[]}
        evaluationStatus="blocked-runtime"
        evaluationSeq={2}
        blockedError={{
          title: 'Runtime error',
          message: 'ReferenceError: x is not defined',
          hasConsoleLogs: true,
          onOpenConsole,
        }}
      />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('ReferenceError: x is not defined')
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Console logs' }))
    expect(onOpenConsole).toHaveBeenCalledTimes(1)
  })

  it('displays stale badge while preserving prior results', () => {
    render(
      <TestResultsList
        checks={checks}
        outcomes={sampleOutcomes}
        evaluationStatus="evaluated"
        evaluationSeq={1}
        isStale
      />,
    )
    expect(screen.getByText(/Outdated/i)).toBeInTheDocument()
    expect(screen.getByText('1 passed · 2 failed · 1 error')).toBeInTheDocument()
  })
})

describe('DiagnosticsDock', () => {
  const challenge: PublicChallenge = {
    id: 'js-object-keys-count-103',
    revision: 1,
    language: 'javascript',
    title: 'Count Object Keys',
    instruction: 'Count keys.',
    starterCode: '',
    skills: ['javascript.objects'],
    guidance: 'guided',
    checks,
    reward: { xp: 20 },
    requiresRun: false,
    runtime: {
      environment: 'worker',
      timeoutMs: 2000,
      maxOutputBytes: 16384,
      capabilities: { network: false, storage: false, timers: false, dom: false },
    },
  }

  it('omits Trace tab and shows pre-crash logs alongside runtime error in Console', () => {
    const state: WorkspaceViewState = {
      phase: 'feedback',
      source: 'console.log("before"); boom()',
      sourceVersion: 1,
      parseResult: { valid: true },
      observation: { state: 'valid', runnable: true },
      outcomes: [],
      evaluation: {
        status: 'blocked-runtime',
        action: 'run',
        sourceVersion: 1,
        error: { message: 'ReferenceError: boom is not defined', raw: 'boom is not defined' },
        logs: ['before'],
        seq: 1,
      },
      runtime: {
        visible: true,
        status: 'error',
        result: {
          success: false,
          logs: ['before'],
          probes: {},
          durationMs: 2,
          error: { message: 'ReferenceError: boom is not defined', raw: 'boom is not defined' },
        },
      },
      hintLevel: 0,
      hintsUsed: 0,
      hints: [],
      hintPending: false,
      saveStatus: 'idle',
    }

    render(<DiagnosticsDock challenge={challenge} state={state} />)
    expect(screen.queryByRole('tab', { name: /Trace/i })).not.toBeInTheDocument()
    // Run with runtime error auto-switches to Console and displays pre-crash logs + error
    expect(screen.getByText('Output before error:')).toBeInTheDocument()
    expect(screen.getByText('before')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('ReferenceError: boom is not defined')
  })
})
