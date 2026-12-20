import type { ChallengeCheck } from '@code-trainer/content-schema'

/** Canonical probe key for a function call — shared by probes and Judgment. */
export function checkCallExpression(name: string, args: unknown[]): string {
  return `${name}(${args.map((argument) => JSON.stringify(argument)).join(', ')})`
}

/**
 * Probe for a renders check (React, docs/40). The helper the React runtime
 * defines mounts the component and returns { failures }. The spec is JSON, so
 * authored content cannot inject code; the component name is an identifier.
 */
export function rendersProbeExpression(check: Extract<ChallengeCheck, { type: 'renders' }>): string {
  const { component, props, steps, expect } = check
  const spec = JSON.stringify({ props: props ?? {}, steps: steps ?? [], expect })
  return `__ct_renders(typeof ${component} === "undefined" ? undefined : ${component}, ${JSON.stringify(component)}, ${spec})`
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
      case 'renders':
        probes.add(rendersProbeExpression(check))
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
