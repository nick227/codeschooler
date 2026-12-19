import type { Challenge } from '@code-trainer/content-schema'
import { buildProgram, installMinimalDom, type ExecutionResult } from '@code-trainer/language-javascript'
import { TYPESCRIPT_PROJECT_PARITY as parity } from '@code-trainer/language-typescript'
import { nodeTypeScriptProjectCompiler } from '@code-trainer/language-typescript/node'
import { overlayProjectFiles } from '@code-trainer/project-runtime'
import { describe, expect, it, vi } from 'vitest'

const { executeMock } = vi.hoisted(() => ({ executeMock: vi.fn<(source: string, probes?: string[]) => Promise<ExecutionResult>>() }))

vi.mock('@code-trainer/language-javascript', async (importOriginal) => {
  const original = await importOriginal<typeof import('@code-trainer/language-javascript')>()
  return { ...original, execute: executeMock, executeDom: (source: string, options: { probes?: string[] }) => executeMock(source, options.probes) }
})

import { checkProject } from '../run'

/** Runs the linked project in this process with the minimal DOM, like the curriculum fixture suite. */
executeMock.mockImplementation(async (source, probes = []) => {
  const restore = installMinimalDom()
  try {
    const run = new Function(buildProgram(source, probes)) as () => Promise<{ logs: string[]; probes: ExecutionResult['probes']; runtimeError?: string }>
    const raw = await run()
    return { success: raw.runtimeError === undefined, logs: raw.logs, probes: raw.probes, durationMs: 0, ...(raw.runtimeError ? { error: { message: raw.runtimeError, raw: raw.runtimeError } } : {}) }
  } finally {
    restore()
  }
})

const challenge = parity.challenge as unknown as Challenge
const check = (files = parity.files) => checkProject(parity.definition, '/__checks__/app.js', files, challenge, { compileTypeScriptProject: nodeTypeScriptProjectCompiler() })

describe('TypeScript projects', () => {
  it('compiles each file, links ./client.js to client.ts and passes every check', async () => {
    const result = await check()
    expect(result.execution.error).toBeUndefined()
    expect(result.outcomes.map((outcome) => outcome.passed)).toEqual([true, true, true])
    expect(result.typeDiagnostics).toEqual([])
  })

  for (const [name, wrong] of Object.entries(parity.wrong)) {
    it(`fails only the check aimed at the mistake: ${name}`, async () => {
      const result = await check(overlayProjectFiles(parity.files, [{ path: wrong.path, content: wrong.content }]))
      expect(result.outcomes.map((outcome) => outcome.passed)).toEqual([0, 1, 2].map((index) => index !== wrong.failedCheck))
    })
  }

  it('reports type errors with their file and still runs the code', async () => {
    const broken = overlayProjectFiles(parity.files, [{ path: '/js/store.ts', content: "import type { Ticket } from './types.js'\n\nexport function openCount(tickets: readonly Ticket[]): number {\n  return tickets.filter((ticket) => ticket.status === 'opened').length\n}\n" }])
    const result = await check(broken)
    expect(result.execution.success).toBe(true)
    expect(result.typeDiagnostics?.[0]).toMatchObject({ path: '/js/store.ts', line: 4 })
    expect(result.outcomes[0]!.passed).toBe(false)
  })

  it('needs a project compiler', async () => {
    await expect(checkProject(parity.definition, '/__checks__/app.js', parity.files, challenge)).rejects.toThrow('needs a TypeScript compiler')
  })
})
