import { format } from 'node:util'
import { createContext, runInContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { getChallenge, listInterviewProblems, listProjectCumulativeFixtures, loadAllKnowledgeLessons, listProjects, listQuizSets, listSectionsForTrack } from '@code-trainer/learning-engine'
import { buildProgram, installMinimalDom, MINIMAL_DOM_FACTORY, type ExecutionResult } from '@code-trainer/language-javascript'
import { createTypeScriptCompilers } from '@code-trainer/language-typescript'
import { readNodeLib } from '@code-trainer/language-typescript/node'
import { evaluateChecks, isComplete } from '../evaluate'
import { prepareFixture } from '../typescript'
import { evaluationPrelude } from '../run'
import { nodeReactPrelude, nodeReactTypeFiles } from '@code-trainer/language-react/node'
import { probesForChecks } from '../probes'
import type { Challenge, ProjectFile } from '@code-trainer/content-schema'

// These fixtures ask whether each solution is judged correct, not whether
// type checking beats the learner-facing wall-clock limit. Under a parallel
// `pnpm -r test` a busy machine can push a fast check past 2 seconds, so the
// suite gets its own compilers with a generous limit. compile.test.ts covers
// the limit itself with a fake clock.
const compilers = createTypeScriptCompilers(
  readNodeLib,
  { timeLimitMs: 60_000, projectTimeLimitMs: 60_000 },
  (path) => nodeReactTypeFiles()[path],
)

async function evaluate(source: string, challenge: Challenge, projectFiles?: ProjectFile[]) {
  const restore = challenge.runtime.environment === 'dom' ? installMinimalDom() : undefined
  const hadTimers = challenge.runtime?.capabilities?.timers === true
  const prevTimers = hadTimers
    ? {
        setTimeout: globalThis.setTimeout,
        clearTimeout: globalThis.clearTimeout,
        setInterval: globalThis.setInterval,
        clearInterval: globalThis.clearInterval,
        __ct_timers: (globalThis as Record<string, unknown>).__ct_timers,
      }
    : undefined
  try {
    // TypeScript is compiled and type-checked first, as in the browser and on the server.
    const prepared = await prepareFixture(source, challenge, projectFiles, { compile: compilers.compile, compileProject: compilers.compileProject })
    const runnable = `${await evaluationPrelude(challenge, nodeReactPrelude)}${prepared.source}`
    const program = buildProgram(runnable, probesForChecks(challenge.checks))
    const run = new Function(program) as () => Promise<{
      logs: string[]
      probes: ExecutionResult['probes']
      outputTruncated: boolean
      runtimeError?: string
    }>
    const raw = await run()
    const execution: ExecutionResult = {
      success: raw.runtimeError === undefined,
      logs: raw.logs,
      probes: raw.probes,
      durationMs: 0,
      outputTruncated: raw.outputTruncated,
      ...(raw.runtimeError ? { error: { message: raw.runtimeError, raw: raw.runtimeError } } : {}),
    }
    return execution.success && isComplete(evaluateChecks(challenge.checks, execution, { typeChecks: prepared.typeChecks }))
  } finally {
    if (prevTimers) {
      globalThis.setTimeout = prevTimers.setTimeout
      globalThis.clearTimeout = prevTimers.clearTimeout
      globalThis.setInterval = prevTimers.setInterval
      globalThis.clearInterval = prevTimers.clearInterval
      if (prevTimers.__ct_timers === undefined) delete (globalThis as Record<string, unknown>).__ct_timers
      else (globalThis as Record<string, unknown>).__ct_timers = prevTimers.__ct_timers
    }
    restore?.()
  }
}

describe('authored curriculum solution fixtures', () => {
  const challenges = [
    ...listSectionsForTrack('javascript-fundamentals').flatMap((section) =>
      section.lessons.flatMap((lesson) => lesson.challenges)),
    ...listProjects().flatMap((project) => project.milestones.map((milestone) => milestone.challenge)),
    ...listInterviewProblems().map((problem) => problem.challenge),
  ]

  for (const challenge of challenges) {
      it(`${challenge.id} accepts its reference and alternate solutions`, async () => {
        expect(await evaluate(challenge.authoring.referenceSolution, challenge, challenge.authoring.referenceProjectFiles)).toBe(true)
        for (const fixture of challenge.authoring.acceptedSolutions) {
          expect(await evaluate(fixture.source, challenge, fixture.projectFiles), fixture.name).toBe(true)
        }
      })

      it(`${challenge.id} rejects known incorrect solutions`, async () => {
        for (const fixture of challenge.authoring.rejectedSolutions) {
          expect(await evaluate(fixture.source, challenge, fixture.projectFiles), fixture.name).toBe(false)
        }
      })
  }
})

describe('application project cumulative milestones', () => {
  for (const project of listProjects()) {
    for (const fixture of listProjectCumulativeFixtures(project)) {
      it(`${project.id}: ${fixture.name}`, async () => {
        expect(await evaluate(fixture.source, getChallenge(fixture.challengeId)!, fixture.projectFiles)).toBe(true)
      })
    }
  }
})

/**
 * Runs a Knowledge predict-output program and returns what it logs, including
 * logs from promise callbacks and timers. Repo content is trusted; the vm keeps
 * its globals apart from the test runner's.
 */
async function programOutput(source: string): Promise<string[]> {
  const lines: string[] = []
  const context = createContext({
    console: { log: (...args: unknown[]) => lines.push(format(...args)) },
    setTimeout, clearTimeout, setInterval, clearInterval, Promise, URL, URLSearchParams,
    AbortController, AbortSignal, DOMException, Response, EventTarget, Event, CustomEvent,
  })
  // A fresh document per program supports the same DOM subset as challenge fixtures.
  runInContext(`globalThis.document = ${MINIMAL_DOM_FACTORY}()`, context, { timeout: 1000 })
  runInContext(source, context, { timeout: 1000 })
  // Timer-based examples (up to ~50 ms) need longer to finish than promise-only ones.
  await new Promise((resolve) => setTimeout(resolve, /setTimeout/.test(source) ? 150 : 20))
  return lines
}

/** Compares output while ignoring spacing and quote style, so "[2, 4, 6]" matches Node's "[ 2, 4, 6 ]". */
function comparable(text: string) {
  return text.replace(/`/g, '').replace(/'/g, '"').replace(/\s+/g, '')
}

/** An answer label lists outputs in order, separated by ", then " or by line. */
function expectedLines(label: string) {
  return label.split(/,\s*then\s+|\n/).map((line) => line.trim())
}

describe('Knowledge predict-output answers', () => {
  const questions = listQuizSets().flatMap((quiz) => quiz.questions).filter((question) => question.type === 'predict-output')

  for (const question of questions) {
    it(`${question.id} logs its marked answer`, async () => {
      if (!('options' in question) || !question.code) throw new Error('predict-output needs code and options')
      const correct = question.options.find((option) => option.id === question.answer.correctOptionIds[0])!
      const logged = await programOutput(question.code.source)
      const expected = expectedLines(correct.label)
      if (expected.length === logged.length) {
        expect(logged.map(comparable)).toEqual(expected.map(comparable))
      } else {
        // One label can describe several log lines ("1, 2" for a loop), or one line holding several values.
        expect(comparable(logged.join(','))).toBe(comparable(expected.join(',')))
      }
      for (const option of question.options.filter((entry) => entry.id !== correct.id)) {
        expect(comparable(option.label), `distractor ${option.id} matches the real output`).not.toBe(comparable(logged.join(',')))
      }
    })
  }
})

describe('Knowledge lesson examples', () => {
  // Every lesson, drafts included: an example is wrong before it is published.
  const examples = loadAllKnowledgeLessons().flatMap((lesson) => lesson.sections.flatMap((section) =>
    section.blocks.flatMap((block) => block.kind === 'example' && block.output
      ? [{ id: `${lesson.id}#${section.id} ${block.title}`, example: block, output: block.output }] : [])))

  for (const { id, example, output } of examples) {
    it(`${id} prints its stated output`, async () => {
      const logged = await programOutput(example.code.source)
      expect(logged.join('\n')).toBe(output)
    })
  }
})
