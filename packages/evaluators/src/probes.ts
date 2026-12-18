import type { ChallengeCheck } from '@code-trainer/content-schema'

/** Canonical probe key for a function call — shared by probes and Judgment. */
export function checkCallExpression(name: string, args: unknown[]): string {
  return `${name}(${args.map((argument) => JSON.stringify(argument)).join(', ')})`
}

/** The set of expressions Execution must evaluate so Judgment can grade every Check. */
export function probesForChecks(checks: ChallengeCheck[]): string[] {
  const probes = new Set<string>()

  for (const check of checks) {
    switch (check.type) {
      case 'variableExists':
      case 'functionExists':
        probes.add(`typeof ${check.name}`)
        break
      case 'variableEquals':
      case 'arrayEquals':
      case 'objectEquals':
        probes.add(`typeof ${check.name}`)
        probes.add(check.name)
        break
      case 'functionReturns':
        probes.add(`typeof ${check.name}`)
        probes.add(checkCallExpression(check.name, check.args ?? []))
        break
      case 'outputEquals':
      case 'outputContains':
      case 'typeCheck':
        // Judged from captured console output or from compiler errors — no probe expression needed.
        break
    }
  }

  return [...probes]
}
