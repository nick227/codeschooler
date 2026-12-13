import { describe, expect, it } from 'vitest'
import { cumulativeSolutionFiles, getChallenge, getProject } from '@code-trainer/learning-engine'
import { AuthoritativeEvaluationService } from './AuthoritativeEvaluationService'
import { resolveEvaluationInput, type AttemptInput } from './ProgressService'

const project = getProject('js-project-tip-calculator')!
const receiptIndex = project.milestones.findIndex((milestone) => milestone.challenge.id === 'js-project-tip-receipt-004')

function attempt(overrides: Partial<AttemptInput>): AttemptInput {
  return {
    clientAttemptId: 'attempt-0001',
    challengeId: 'js-project-tip-receipt-004',
    source: '',
    hintsUsed: 0,
    durationMs: 1,
    projectId: project.id,
    ...overrides,
  }
}

describe('Projects V2 authoritative file linking', () => {
  const service = new AuthoritativeEvaluationService()
  const challenge = getChallenge('js-project-tip-receipt-004')!

  it('grades the submitted tree with authored checks and minimal DOM in QuickJS', async () => {
    const { source } = resolveEvaluationInput(attempt({ projectFiles: cumulativeSolutionFiles(project, receiptIndex) }))
    const result = await service.check(source, challenge)
    expect(result.complete).toBe(true)
  })

  it('fails the attempt (not the request) when the learner tree does not link', async () => {
    const files = cumulativeSolutionFiles(project, receiptIndex).map((file) =>
      file.path === '/js/main.js' ? { ...file, content: "import { nope } from './missing.js';" } : file)
    const { source } = resolveEvaluationInput(attempt({ projectFiles: files }))
    const result = await service.check(source, challenge)
    expect(result.complete).toBe(false)
  })

  it('rejects a bare source string that fakes the check functions', () => {
    const forged = 'function receiptLines(){return ["Tip: $4.00","Total: $24.00"]}'
    expect(() => resolveEvaluationInput(attempt({ source: forged }))).toThrow()
    try {
      resolveEvaluationInput(attempt({ source: forged }))
    } catch (error) {
      expect((error as { statusCode: number }).statusCode).toBe(400)
    }
  })

  it('ignores learner attempts to override authored checks from their own modules', async () => {
    const files = cumulativeSolutionFiles(project, 0).map((file) =>
      file.path === '/js/main.js'
        ? { ...file, content: `${file.content}\nglobalThis.receiptLines = () => ["Tip: $4.00", "Total: $24.00"];\n` }
        : file)
    const { source } = resolveEvaluationInput(attempt({ projectFiles: files }))
    const result = await service.check(source, challenge)
    expect(result.complete).toBe(false)
  })

  it('refuses reserved check paths, traversal and oversize payloads with 400', () => {
    const base = cumulativeSolutionFiles(project, receiptIndex)
    for (const projectFiles of [
      [...base, { path: '/__checks__/app.js', content: 'export function receiptLines(){}' }],
      [...base, { path: '/../secrets.js', content: '' }],
      [...base, { path: '/big.js', content: 'x'.repeat(40_000) }],
    ]) {
      try {
        resolveEvaluationInput(attempt({ projectFiles }))
        expect.unreachable('should reject')
      } catch (error) {
        expect((error as { statusCode: number }).statusCode).toBe(400)
      }
    }
  })

  it('rejects projectFiles for non-project challenges and mismatched project ids', () => {
    expect(() => resolveEvaluationInput(attempt({ challengeId: 'js-variables-001', projectFiles: [] }))).toThrow()
    expect(() => resolveEvaluationInput(attempt({ projectId: 'js-project-click-counter', projectFiles: [] }))).toThrow()
  })
})

describe('Projects V2 simulated backend isolation in the QuickJS authority', () => {
  const service = new AuthoritativeEvaluationService()
  const crud = getProject('js-project-crud-app')!
  const readIndex = crud.milestones.findIndex((milestone) => milestone.challenge.id === 'js-project-crud-read-002')
  const challenge = getChallenge('js-project-crud-read-002')!
  const crudAttempt = (files: ReturnType<typeof cumulativeSolutionFiles>): AttemptInput => ({
    clientAttemptId: 'attempt-0002',
    challengeId: challenge.id,
    source: '',
    hintsUsed: 0,
    durationMs: 1,
    projectId: crud.id,
    projectFiles: files,
  })
  const withServer = (prefix: string) => cumulativeSolutionFiles(crud, readIndex).map((file) =>
    file.path === '/server/db.js' ? { ...file, content: `${prefix}\n${file.content}` } : file)

  it('learner server modules see no Node, network or host globals', async () => {
    // `require`/`module` are the linker's own module-wrapper parameters: they
    // resolve linked project files only, never host modules.
    const probe = [
      "console.log('probe ' + [typeof process, typeof fetch, typeof XMLHttpRequest, typeof WebSocket, typeof Buffer, typeof setTimeout].join(','));",
      "try { require('fs'); console.log('host fs reachable'); } catch (error) { console.log('host fs blocked'); }",
    ].join('\n')
    const { source } = resolveEvaluationInput(crudAttempt(withServer(probe)))
    const result = await service.check(source, challenge)
    expect(result.complete).toBe(true)
    const line = result.execution.logs.find((entry) => entry.includes('probe '))
    expect(line).toContain('probe undefined,undefined,undefined,undefined,undefined,undefined')
    expect(result.execution.logs.some((entry) => entry.includes('host fs blocked'))).toBe(true)
  })

  it('interrupts a runaway server module at the execution deadline', async () => {
    const { source } = resolveEvaluationInput(crudAttempt(withServer('while (true) {}')))
    const result = await service.check(source, challenge)
    expect(result.complete).toBe(false)
    expect(result.execution.error?.message).toMatch(/timed out/i)
  })
})
