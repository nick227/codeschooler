import { describe, expect, it } from 'vitest'
import { cumulativeSolutionFiles, getChallenge, listProjects } from '@code-trainer/learning-engine'
import { buildProgram, type ExecutionResult } from '@code-trainer/language-javascript'
import { probesForChecks } from '@code-trainer/evaluators'
import type { Challenge } from '@code-trainer/content-schema'
import { AuthoritativeEvaluationService } from './AuthoritativeEvaluationService'
import { prepareEvaluationInput, resolveEvaluationInput } from './ProgressService'

const probe = (execution: ExecutionResult, name: string) => execution.probes[name]
const service = new AuthoritativeEvaluationService()
const base = getChallenge('js-create-variable-004')!
const challenge = (checks: Challenge['checks']): Challenge => ({ ...base, requiresRun: false, checks })
const call = (name: string, value: unknown): Challenge['checks'][number] => ({ type: 'functionReturns', name, args: [], value }) as Challenge['checks'][number]

function linked(project: ReturnType<typeof listProjects>[number], index: number) {
  return resolveEvaluationInput({
    clientAttemptId: 'probe-ordering', challengeId: project.milestones[index]!.challenge.id,
    source: 'throw new Error("do not trust client source")', projectId: project.id,
    projectFiles: cumulativeSolutionFiles(project, index), hintsUsed: 0, durationMs: 1,
  }).source
}

const applications = listProjects().filter((project) => project.application)
describe('complete submitted-file milestone authority', () => {
  for (const project of applications) for (const [index, milestone] of project.milestones.entries()) {
    it(`${project.id}: ${milestone.challenge.id} passes its complete check set`, async () => {
      // The path ProgressService takes: TypeScript projects are compiled before they are linked.
      const input = await prepareEvaluationInput({
        clientAttemptId: 'probe-ordering', challengeId: milestone.challenge.id,
        source: 'throw new Error("do not trust client source")', projectId: project.id,
        projectFiles: cumulativeSolutionFiles(project, index), hintsUsed: 0, durationMs: 1,
      })
      const result = await service.check(input.source, milestone.challenge, input.lastSuccessfulRunSource, input.prepared)
      expect(result.execution.success).toBe(true)
      expect(result.outcomes, JSON.stringify(result.outcomes.filter((item) => !item.passed))).toHaveLength(milestone.challenge.checks.length)
      expect(result.outcomes.every((item) => item.passed)).toBe(true)
      expect(result.complete).toBe(true)
    })
  }
  it('keeps concurrent Auth and CRUD submissions independent', async () => {
    const projects = applications.filter((project) => ['js-project-auth-app', 'js-project-crud-app'].includes(project.id))
    const results = await Promise.all(Array.from({ length: 6 }, (_, i) => {
      const project = projects[i % projects.length]!
      return service.check(linked(project, project.milestones.length - 1), project.milestones.at(-1)!.challenge)
    }))
    expect(results.every((result) => result.complete)).toBe(true)
  })
  for (const id of ['js-project-auth-app', 'js-project-crud-app']) {
    it(`${id}: incorrect client solutions still fail the full final set`, async () => {
      const project = applications.find((item) => item.id === id)!
      const milestone = project.milestones.at(-1)!
      const files = cumulativeSolutionFiles(project, project.milestones.length - 1).map((file) => file.path === '/client/main.js'
        ? { ...file, content: file.content.replace(/export function mount(Auth|Library)\([^)]*\)\s*\{/, '$&\nreturn;') }
        : file)
      expect(files.find((file) => file.path === '/client/main.js')!.content).not.toBe(cumulativeSolutionFiles(project, project.milestones.length - 1).find((file) => file.path === '/client/main.js')!.content)
      const { source } = resolveEvaluationInput({ clientAttemptId: 'broken-client', challengeId: milestone.challenge.id, source: '', projectId: id, projectFiles: files, hintsUsed: 0, durationMs: 1 })
      expect((await service.check(source, milestone.challenge)).complete).toBe(false)
    })
  }
})

describe('QuickJS ordered probe parity', () => {
  it('runs source once and preserves awaited order, snapshots and per-probe logs', async () => {
    const source = `let state = 0; console.log('learner once');
      async function first() { state = 1; console.log('first before'); await Promise.resolve(); console.log('first after'); return state; }
      async function second() { state = 2; await Promise.resolve(); console.log('second'); return { state, values: [undefined, NaN, -0] }; }
      function last() { return state; }`
    const ch = challenge([call('first', 1), call('second', {}), call('last', 2)])
    const browser = await new Function(buildProgram(source, probesForChecks(ch.checks)))()
    const server = await service.check(source, ch)
    expect(server.execution.success).toBe(true)
    expect(server.execution.logs).toEqual(['learner once'])
    expect(server.execution.probes).toEqual(browser.probes)
    expect(probe(server.execution, 'first()')!.logs).toEqual(['first before', 'first after'])
    expect(probe(server.execution, 'second()')!.logs).toEqual(['second'])
  })
  it('handles rejected promises, throws and thenables without skipping later probes', async () => {
    const source = `let count = 0;
      async function rejected() { await Promise.resolve(); console.log('rejected'); throw new TypeError('no'); }
      function thrown() { throw new RangeError('bad'); }
      function getter() { return { get then() { throw new Error('getter'); } }; }
      function thenable() { return { then(resolve, reject) { count++; resolve(7); resolve(9); reject(new Error('ignored')); } }; }
      function last() { return count; }`
    const ch = challenge(['rejected', 'thrown', 'getter', 'thenable', 'last'].map((name) => call(name, 0)))
    const browser = await new Function(buildProgram(source, probesForChecks(ch.checks)))()
    const server = await service.check(source, ch)
    expect(server.execution.probes).toEqual(browser.probes)
    expect(probe(server.execution, 'thenable()')!.value).toBe(7)
    expect(probe(server.execution, 'last()')!.value).toBe(1)
    expect(server.complete).toBe(false)
  })
  it('does not run later probes or complete when a promise never settles', async () => {
    const ch = challenge([call('pending', 1), call('later', 2)])
    const result = await service.check('function pending(){return new Promise(()=>{})} function later(){console.log("must not run");return 2}', ch)
    expect(result.complete).toBe(false)
    expect(result.execution.success).toBe(false)
    expect(result.execution.error?.message).toMatch(/settle/i)
    expect(probe(result.execution, 'later()')).toBeUndefined()
  })
  it('shares one deadline across all probes instead of resetting the budget', async () => {
    const ch = challenge([call('first', 1), call('second', 2)])
    const source = 'function work(){const until=Date.now()+70;while(Date.now()<until){}} async function first(){await Promise.resolve();work();return 1} async function second(){await Promise.resolve();work();return 2}'
    const result = await service.check(source, { ...ch, runtime: { ...ch.runtime, timeoutMs: 100 } })
    expect(result.complete).toBe(false)
    expect(result.execution.timedOut).toBe(true)
  })
  it('interrupts an infinite microtask chain within the unchanged total budget', async () => {
    const ch = challenge([call('forever', 1)])
    const result = await service.check('function forever(){function tick(){Promise.resolve().then(tick)} tick();return new Promise(()=>{})}', { ...ch, runtime: { ...ch.runtime, timeoutMs: 100 } })
    expect(result.complete).toBe(false)
    expect(result.execution.timedOut).toBe(true)
  })
})
