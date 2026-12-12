#!/usr/bin/env tsx
/**
 * MR09 — consolidation regression harness.
 * Cross-runtime wrap + Judgment + projection + pedagogy + Attempt lifecycle.
 * Does not change product behavior; fails if any seam suite regresses.
 */
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const ROOT = resolve(__dirname, '..')

const suites: { label: string; args: string[] }[] = [
  {
    label: 'Judgment parity + curriculum fixtures (evaluators)',
    args: [
      '--filter',
      '@code-trainer/evaluators',
      'exec',
      'vitest',
      'run',
      'src/__tests__/mr02-judgment-parity.test.ts',
      'src/__tests__/curriculum-fixtures.test.ts',
    ],
  },
  {
    label: 'Sandbox wrap + minimal-DOM (language-javascript)',
    args: [
      '--filter',
      '@code-trainer/language-javascript',
      'exec',
      'vitest',
      'run',
      'src/__tests__/sandboxWrap.test.ts',
      'src/__tests__/minimalDom.test.ts',
    ],
  },
  {
    label: 'Pedagogical findings + Challenge projection (learning-engine)',
    args: [
      '--filter',
      '@code-trainer/learning-engine',
      'exec',
      'tsx',
      '--test',
      'src/pedagogicalFindings.test.ts',
      'src/challengeProjection.test.ts',
    ],
  },
  {
    label: 'Attempt lifecycle (web)',
    args: ['--filter', 'web', 'exec', 'vitest', 'run', 'src/features/workspace/attemptLifecycle.test.ts'],
  },
  {
    label: 'Server Judgment / DOM / projection parity',
    args: [
      '--filter',
      'server',
      'exec',
      'vitest',
      'run',
      'src/services/mr02-judgment-parity.test.ts',
      'src/services/mr03-minimal-dom-parity.test.ts',
      'src/mr04-challenge-projection.test.ts',
    ],
  },
  {
    label: 'Pedagogical content gate',
    args: ['content:gate', '--', '--only', 'pedagogical', '--skip-behavioral', '--skip-coverage'],
  },
]

function run(suite: { label: string; args: string[] }): boolean {
  console.log(`\n▸ ${suite.label}`)
  const result = spawnSync('pnpm', suite.args, { cwd: ROOT, encoding: 'utf8', stdio: 'inherit' })
  if (result.status !== 0) {
    console.error(`✗ failed: ${suite.label}`)
    return false
  }
  console.log(`✓ ${suite.label}`)
  return true
}

function main() {
  const failed: string[] = []
  for (const suite of suites) {
    if (!run(suite)) failed.push(suite.label)
  }
  console.log('')
  if (failed.length > 0) {
    console.error(`architecture regression failed (${failed.length}):`)
    for (const label of failed) console.error(`  - ${label}`)
    process.exit(1)
  }
  console.log(`architecture regression passed (${suites.length} suites)`)
}

main()
