#!/usr/bin/env tsx
/**
 * Targeted structural + pedagogical checks for one content id or file stem.
 * Full behavioral/coverage stays on `pnpm content:gate`.
 */
import { basename } from 'path'
import {
  formatFinding,
  loadAndValidateCatalog,
  runPedagogicalGate,
  type GateFinding,
} from '@code-trainer/learning-engine'

function usage(): never {
  console.error('Usage: pnpm content:validate:target --id <item-id> | --file <path-or-stem>')
  process.exit(1)
}

function argValue(argv: string[], name: string): string | undefined {
  const index = argv.indexOf(name)
  if (index === -1) return undefined
  return argv[index + 1]
}

function matchesTarget(itemId: string | undefined, detail: string | undefined, needle: string): boolean {
  const haystacks = [itemId, detail].filter(Boolean).join(' ')
  return haystacks.includes(needle)
}

function main() {
  const argv = process.argv.slice(2)
  const id = argValue(argv, '--id')
  const file = argValue(argv, '--file')
  if (!id && !file) usage()
  const needle = id ?? basename(file!, '.yaml')

  const { catalog, errors } = loadAndValidateCatalog()
  const findings: GateFinding[] = []

  for (const error of errors) {
    if (matchesTarget(undefined, error, needle)) {
      findings.push({
        concern: 'structural',
        severity: 'error',
        itemId: needle,
        requirement: 'Catalog must pass cross-document validation',
        action: 'Fix the reported structural issue in YAML',
        detail: error,
      })
    }
  }

  for (const finding of runPedagogicalGate(catalog)) {
    if (matchesTarget(finding.itemId, finding.detail, needle) || finding.file?.includes(needle)) {
      findings.push(finding)
    }
  }

  if (findings.length === 0) {
    console.log(`✓ No structural/pedagogical issues for "${needle}" (full catalog still valid: ${errors.length === 0})`)
    if (errors.length > 0) {
      console.log('Note: other catalog errors exist — run pnpm content:validate')
      process.exitCode = 1
    }
    return
  }

  for (const finding of findings) console.log(`✗ ${formatFinding(finding)}`)
  process.exitCode = findings.some((finding) => finding.severity === 'error') ? 1 : 0
}

main()
