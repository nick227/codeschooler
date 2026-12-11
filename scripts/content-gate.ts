#!/usr/bin/env tsx
import { spawnSync } from 'child_process'
import { resolve } from 'path'
import {
  formatFinding,
  loadAndValidateCatalog,
  runCoverageGate,
  runPedagogicalGate,
  type GateFinding,
} from '@code-trainer/learning-engine'

const ROOT = resolve(__dirname, '..')
const json = process.argv.includes('--json')
const skipBehavioral = process.argv.includes('--skip-behavioral')
const strictCoverage = process.argv.includes('--strict-coverage')

function printFindings(findings: GateFinding[]) {
  if (json) {
    console.log(JSON.stringify({ findings }, null, 2))
    return
  }
  for (const finding of findings) {
    const prefix = finding.severity === 'error' ? '✗' : finding.severity === 'warning' ? '!' : '·'
    console.log(`${prefix} ${formatFinding(finding)}`)
  }
}

function main() {
  const findings: GateFinding[] = []

  const { catalog, errors } = loadAndValidateCatalog()
  for (const error of errors) {
    findings.push({
      concern: 'structural',
      severity: 'error',
      requirement: 'Catalog must pass cross-document validation',
      action: 'Fix the reported structural issue in YAML',
      detail: error,
    })
  }

  findings.push(...runPedagogicalGate(catalog))
  findings.push(...runCoverageGate(catalog))

  if (!skipBehavioral) {
    const result = spawnSync(
      'pnpm',
      ['--filter', '@code-trainer/evaluators', 'exec', 'vitest', 'run', 'src/__tests__/curriculum-fixtures.test.ts'],
      { cwd: ROOT, encoding: 'utf8' },
    )
    if (result.status !== 0) {
      findings.push({
        concern: 'behavioral',
        severity: 'error',
        file: 'packages/evaluators/src/__tests__/curriculum-fixtures.test.ts',
        requirement: 'Accepted fixtures must pass and rejected fixtures must fail',
        action: 'Fix challenge checks or authoring fixtures until curriculum-fixtures tests pass',
        detail: (result.stderr || result.stdout || 'vitest failed').slice(0, 2000),
      })
    }
  }

  const errorsOnly = findings.filter((finding) => {
    if (finding.severity !== 'error') return false
    if (finding.concern === 'coverage' && !strictCoverage) return false
    return true
  })

  printFindings(findings)

  if (!json) {
    const errorCount = errorsOnly.length
    const otherCount = findings.length - errorCount
    console.log(
      errorCount === 0
        ? `\n✓ content:gate passed (${findings.length} finding(s), ${otherCount} non-blocking)`
        : `\n✗ content:gate failed — ${errorCount} error(s), ${otherCount} non-blocking finding(s)`,
    )
  }

  process.exitCode = errorsOnly.length > 0 ? 1 : 0
}

main()
