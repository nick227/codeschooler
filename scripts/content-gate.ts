#!/usr/bin/env tsx
import { spawnSync } from 'child_process'
import { resolve } from 'path'
import {
  formatFinding,
  loadAndValidateCatalog,
  runCoverageGate,
  runPedagogicalGate,
  runInterviewGate,
  runCommunityFeaturedGate,
  runCommunityAnnouncementsGate,
  type GateFinding,
} from '@code-trainer/learning-engine'

const ROOT = resolve(__dirname, '..')
const json = process.argv.includes('--json')
const skipBehavioral = process.argv.includes('--skip-behavioral')
const skipCoverage = process.argv.includes('--skip-coverage')
const only = (() => {
  const index = process.argv.indexOf('--only')
  return index === -1 ? undefined : process.argv[index + 1]
})() as 'structural' | 'behavioral' | 'pedagogical' | 'coverage' | undefined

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

  const runStructural = !only || only === 'structural'
  const runPedagogical = !only || only === 'pedagogical'
  const runCoverage = (!only || only === 'coverage') && !skipCoverage
  const runBehavioral = (!only || only === 'behavioral') && !skipBehavioral

  const { catalog, errors } = loadAndValidateCatalog()
  if (runStructural) {
    for (const error of errors) {
      findings.push({
        concern: 'structural',
        severity: 'error',
        requirement: 'Catalog must pass cross-document validation',
        action: 'Fix the reported structural issue in YAML',
        detail: error,
      })
    }
  }

  if (runStructural) findings.push(...runInterviewGate().filter((finding) => !only || finding.concern === only))
  if (runStructural) findings.push(...runCommunityFeaturedGate())
  if (runStructural) findings.push(...runCommunityAnnouncementsGate())
  if (runPedagogical) findings.push(...runPedagogicalGate(catalog))
  if (runCoverage) findings.push(...runCoverageGate(catalog))

  if (runBehavioral) {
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

  // Coverage errors are baseline regressions only; known gaps are severity "finding".
  const errorsOnly = findings.filter((finding) => finding.severity === 'error')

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
