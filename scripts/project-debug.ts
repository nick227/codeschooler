#!/usr/bin/env tsx
/**
 * Debug an application project's milestone fixtures: prints each check's
 * probe value for the reference (cumulative solution) and rejected trees.
 *   pnpm exec tsx scripts/project-debug.ts js-project-tip-calculator [challengeId]
 */
import { getProject } from '@code-trainer/learning-engine'
import { buildProgram, installMinimalDom, type ExecutionResult } from '@code-trainer/language-javascript'
import { evaluateChecks, probesForChecks } from '@code-trainer/evaluators'
import type { Challenge } from '@code-trainer/content-schema'

async function run(source: string, challenge: Challenge) {
  const restore = challenge.runtime.environment === 'dom' ? installMinimalDom() : undefined
  try {
    const raw = await (new Function(buildProgram(source, probesForChecks(challenge.checks))) as () => Promise<{ logs: string[]; probes: ExecutionResult['probes']; runtimeError?: string }>)()
    return raw
  } finally {
    restore?.()
  }
}

async function main() {
  const [projectId, only] = process.argv.slice(2)
  const project = getProject(projectId!)
  if (!project) throw new Error(`No project ${projectId}`)
  for (const milestone of project.milestones) {
    const challenge = milestone.challenge
    if (only && challenge.id !== only) continue
    const fixtures = [{ name: 'reference', source: challenge.authoring.referenceSolution, expect: true }, ...challenge.authoring.rejectedSolutions.map((f) => ({ ...f, expect: false }))]
    for (const fixture of fixtures) {
      const raw = await run(fixture.source, challenge)
      const execution: ExecutionResult = { success: raw.runtimeError === undefined, logs: raw.logs, probes: raw.probes, durationMs: 0 }
      const outcomes = execution.success ? evaluateChecks(challenge.checks, execution) : []
      const passed = execution.success && outcomes.every((o) => o.passed)
      const flag = passed === fixture.expect ? 'ok ' : 'BAD'
      console.log(`${flag} ${challenge.id} [${fixture.name}] passed=${passed}${raw.runtimeError ? ` runtimeError=${raw.runtimeError}` : ''}`)
      if (passed !== fixture.expect || process.env.VERBOSE) {
        for (const outcome of outcomes) console.log(`     ${outcome.passed ? '✓' : '✗'} ${outcome.label}`)
        for (const [key, value] of Object.entries(raw.probes)) console.log(`       ${key} => ${JSON.stringify(value).slice(0, 300)}`)
        if (raw.logs.length) console.log(`       logs: ${raw.logs.join(' | ').slice(0, 300)}`)
      }
    }
  }
}
main()
