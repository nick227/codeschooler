import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useWorkspaceController } from './useWorkspaceController'
import type { PublicChallenge } from './workspace.types'

const mutateHint = vi.fn()
const mutateSubmit = vi.fn()
const mockCheckChallenge = vi.fn()

vi.mock('@code-trainer/sdk', () => ({
  useAssistantHint: () => ({ mutateAsync: mutateHint }),
  useCurrentUser: () => ({ data: null }),
  useSubmitAttempt: () => ({ mutateAsync: mutateSubmit }),
}))

vi.mock('@code-trainer/evaluators', () => ({
  checkChallenge: (...args: unknown[]) => mockCheckChallenge(...args),
}))

const challenge: PublicChallenge = {
  id: 'js-create-variable-004',
  revision: 1,
  language: 'javascript',
  title: 'Create a Score',
  instruction: 'Create a variable named score with the value 10.',
  starterCode: '',
  skills: ['javascript.variables'],
  guidance: 'guided',
  checks: [
    { type: 'variableExists', name: 'score' },
    { type: 'variableEquals', name: 'score', value: 10 },
  ],
  reward: { xp: 20 },
  requiresRun: false,
  runtime: {
    environment: 'worker',
    timeoutMs: 2000,
    maxOutputBytes: 16384,
    capabilities: { network: false, storage: false, timers: false, dom: false },
  },
}

describe('useWorkspaceController hints', () => {
  beforeEach(() => {
    localStorage.clear()
    mutateHint.mockReset()
    mutateSubmit.mockReset()
    mockCheckChallenge.mockReset()
    mockCheckChallenge.mockResolvedValue({
      execution: { success: true, logs: [], durationMs: 1, probes: {} },
      outcomes: [
        { check: challenge.checks[0], status: 'failed', passed: false, label: 'Declare score' },
        { check: challenge.checks[1], status: 'failed', passed: false, label: 'score equals 10' },
      ],
      checksPassed: false,
      complete: false,
    })
  })

  afterEach(() => {
    cleanup()
  })

  it('appends hints across editing and running without clearing earlier hints', async () => {
    mutateHint
      .mockResolvedValueOnce({ level: 1, message: 'Understand variables first.' })
      .mockResolvedValueOnce({ level: 2, message: 'Use const to bind score.' })

    const { result } = renderHook(() => useWorkspaceController(challenge))

    await act(async () => {
      await result.current.requestHint()
    })
    expect(result.current.state.hintLevel).toBe(1)
    expect(result.current.state.hints).toEqual([
      { level: 1, message: 'Understand variables first.' },
    ])

    act(() => {
      result.current.changeSource('const score = 5')
    })
    expect(result.current.state.hints).toEqual([
      { level: 1, message: 'Understand variables first.' },
    ])

    await act(async () => {
      await result.current.run()
    })
    expect(result.current.state.hints).toEqual([
      { level: 1, message: 'Understand variables first.' },
    ])

    await act(async () => {
      await result.current.requestHint()
    })
    expect(mutateHint).toHaveBeenLastCalledWith(
      expect.objectContaining({ previousHintLevel: 1, userRequestedReveal: false }),
    )
    expect(result.current.state.hintLevel).toBe(2)
    expect(result.current.state.hintsUsed).toBe(2)
    expect(result.current.state.hints).toEqual([
      { level: 1, message: 'Understand variables first.' },
      { level: 2, message: 'Use const to bind score.' },
    ])
  })

  it('surfaces an error without advancing hintLevel or falling back to hardcoded variable prose', async () => {
    mutateHint
      .mockResolvedValueOnce({ level: 1, message: 'First real hint.' })
      .mockRejectedValueOnce(new Error('Network down'))

    const { result } = renderHook(() => useWorkspaceController(challenge))

    await act(async () => {
      await result.current.requestHint()
    })

    await act(async () => {
      await result.current.requestHint()
    })

    expect(result.current.state.hintLevel).toBe(1)
    expect(result.current.state.hintsUsed).toBe(1)
    expect(result.current.state.hints).toEqual([
      { level: 1, message: 'First real hint.' },
    ])
    expect(result.current.state.hintError).toMatch(/could not load the next hint/i)
    expect(JSON.stringify(result.current.state.hints)).not.toContain('const score = ___')
  })

  it('reports worked-solution copy when reveal fails and clears hintError upon completion', async () => {
    mutateHint
      .mockResolvedValueOnce({ level: 1, message: 'Hint 1' })
      .mockResolvedValueOnce({ level: 2, message: 'Hint 2' })
      .mockResolvedValueOnce({ level: 3, message: 'Hint 3' })
      .mockRejectedValueOnce(new Error('Network down'))
    mockCheckChallenge.mockResolvedValueOnce({
      execution: { success: true, logs: [], durationMs: 1, probes: {} },
      outcomes: challenge.checks.map((check) => ({ check, status: 'passed', passed: true, label: 'ok' })),
      checksPassed: true,
      complete: true,
    })

    const { result } = renderHook(() => useWorkspaceController(challenge))

    await act(async () => { await result.current.requestHint() })
    await act(async () => { await result.current.requestHint() })
    await act(async () => { await result.current.requestHint() })
    await act(async () => { await result.current.requestHint(true) })

    expect(result.current.state.hintError).toMatch(/could not load the worked solution/i)

    await act(async () => {
      result.current.changeSource('const score = 10')
      await result.current.check()
    })

    expect(result.current.state.phase).toBe('complete')
    expect(result.current.state.hintError).toBeUndefined()
  })

  it('ignores a late-resolving hint if the challenge completes while the hint request is in flight', async () => {
    let resolveHint!: (value: { level: number; message: string }) => void
    mutateHint.mockImplementationOnce(() => new Promise((resolve) => { resolveHint = resolve }))
    mockCheckChallenge.mockResolvedValueOnce({
      execution: { success: true, logs: [], durationMs: 1, probes: {} },
      outcomes: challenge.checks.map((check) => ({ check, status: 'passed', passed: true, label: 'ok' })),
      checksPassed: true,
      complete: true,
    })

    const { result } = renderHook(() => useWorkspaceController(challenge))

    let pendingHint!: Promise<void>
    act(() => {
      pendingHint = result.current.requestHint()
    })
    await act(async () => {
      result.current.changeSource('const score = 10')
      await result.current.check()
    })
    await act(async () => {
      resolveHint({ level: 1, message: 'Late hint' })
      await pendingHint
    })

    expect(result.current.state.phase).toBe('complete')
    expect(result.current.state.hints).toEqual([])
    expect(result.current.state.hintLevel).toBe(0)
    expect(result.current.state.teaching?.kind).toBe('complete')
  })
})
