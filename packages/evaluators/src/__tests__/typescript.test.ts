import type { Challenge } from '@code-trainer/content-schema'
import { buildProgram, installMinimalDom, type ExecutionResult } from '@code-trainer/language-javascript'
import { TYPESCRIPT_PARITY_CASES, typeScriptParityChallenge } from '@code-trainer/language-typescript'
import { nodeTypeScriptCompiler } from '@code-trainer/language-typescript/node'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { executeMock } = vi.hoisted(() => ({
  executeMock: vi.fn<(source: string, probes?: string[]) => Promise<ExecutionResult>>(),
}))

vi.mock('@code-trainer/language-javascript', async (importOriginal) => {
  const original = await importOriginal<typeof import('@code-trainer/language-javascript')>()
  return { ...original, execute: executeMock, executeDom: (source: string, options: { probes?: string[] }) => executeMock(source, options.probes) }
})

import { checkChallenge } from '../run'

/** Runs JavaScript in this process, the way the curriculum fixture suite does. */
async function runHere(source: string, probes: string[] = []): Promise<ExecutionResult> {
  const run = new Function(buildProgram(source, probes)) as () => Promise<{ logs: string[]; probes: ExecutionResult['probes']; runtimeError?: string }>
  const raw = await run()
  return {
    success: raw.runtimeError === undefined,
    logs: raw.logs,
    probes: raw.probes,
    durationMs: 0,
    ...(raw.runtimeError ? { error: { message: raw.runtimeError, raw: raw.runtimeError } } : {}),
  }
}

const challenge = {
  language: 'typescript',
  requiresRun: false,
  runtime: { environment: 'worker', timeoutMs: 1000, maxOutputBytes: 10000, capabilities: { network: false, storage: false, timers: false, dom: false } },
  checks: [
    { type: 'typeCheck', typeTests: "// @ts-expect-error a price must be a number\nformatPrice('12')" },
    { type: 'functionReturns', name: 'formatPrice', args: [1250], value: '$12.50' },
  ],
} as unknown as Challenge

const context = { compileTypeScript: nodeTypeScriptCompiler() }
const body = "return '$' + (cents / 100).toFixed(2)"

describe('TypeScript Judgment', () => {
  beforeEach(() => {
    executeMock.mockReset()
    executeMock.mockImplementation(runHere)
  })

  it('passes correct, well-typed code', async () => {
    const result = await checkChallenge(`function formatPrice(cents: number): string { ${body} }`, challenge, context)
    expect(result.outcomes.map((outcome) => outcome.status)).toEqual(['passed', 'passed'])
    expect(result.complete).toBe(true)
    expect(result.typeDiagnostics).toEqual([])
    expect(executeMock.mock.calls[0]?.[0]).not.toContain(': number')
  })

  it('fails only the type check when the types accept misuse', async () => {
    const result = await checkChallenge(`function formatPrice(cents: any): string { ${body} }`, challenge, context)
    expect(result.outcomes.map((outcome) => outcome.status)).toEqual(['failed', 'passed'])
    expect(result.outcomes[0]).toMatchObject({ failureReason: 'type-error' })
    expect(result.outcomes[0]?.detail).toBe("Type tests: Your types accept something they should reject: `formatPrice('12')` should be a type error (a price must be a number).")
    expect(result.complete).toBe(false)
  })

  it('runs code that has type errors, and fails the type check', async () => {
    const result = await checkChallenge(`function formatPrice(cents: number): number { ${body} }`, challenge, context)
    expect(result.execution.success).toBe(true)
    expect(result.outcomes.map((outcome) => outcome.status)).toEqual(['failed', 'passed'])
    expect(result.outcomes[0]?.detail).toBe('Line 1: A value of type string is used where the type number is required.')
    expect(result.typeDiagnostics?.map((diagnostic) => diagnostic.code)).toEqual([2322])
  })

  it('fails the behavior check on wrong values even when the types are right', async () => {
    const result = await checkChallenge('function formatPrice(cents: number): string { return String(cents) }', challenge, context)
    expect(result.outcomes.map((outcome) => outcome.status)).toEqual(['passed', 'failed'])
  })

  it('requires a compiler for TypeScript challenges', async () => {
    await expect(checkChallenge('const x = 1', challenge)).rejects.toThrow('needs a TypeScript compiler')
  })
})

describe('TypeScript parity corpus in Node', () => {
  beforeEach(() => {
    executeMock.mockReset()
    executeMock.mockImplementation(runHere)
  })

  for (const parityCase of TYPESCRIPT_PARITY_CASES) {
    it(parityCase.id, async () => {
      const restore = parityCase.environment === 'dom' ? installMinimalDom() : undefined
      try {
        const result = await checkChallenge(parityCase.source, typeScriptParityChallenge(parityCase) as unknown as Challenge, context)
        expect(result.typeDiagnostics?.map((diagnostic) => diagnostic.code)).toEqual(parityCase.expectedCodes)
        expect(result.outcomes.map((outcome) => outcome.status)).toEqual(parityCase.expectedStatuses)
      } finally {
        restore?.()
      }
    })
  }
})
