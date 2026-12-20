#!/usr/bin/env tsx
/**
 * Lightweight drift check: architecture/platform.yaml vs the real code.
 *   evaluators       <- CHALLENGE_CHECK_TYPES (content-schema)
 *   telemetryEvents  <- LearningTelemetryEventSchema (telemetry-contract)
 *   modes (keys)     <- CONTENT_MODES (learning-engine)
 * Exits 1 on any mismatch. guidancePolicies is intentionally not checked here.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { load as parseYaml } from 'js-yaml'
import { CHALLENGE_CHECK_TYPES } from '@code-trainer/content-schema'
import { CONTENT_MODES } from '@code-trainer/learning-engine'
import { LearningTelemetryEventSchema } from '@code-trainer/telemetry-contract'

interface PlatformManifest {
  registries?: { evaluators?: string[]; telemetryEvents?: string[] }
  modes?: Record<string, unknown>
}

export function diffSets(label: string, manifest: string[], code: readonly string[]): string[] {
  const errors: string[] = []
  const m = new Set(manifest)
  const c = new Set(code)
  for (const name of [...c].sort()) {
    if (!m.has(name)) errors.push(`${label}: "${name}" exists in code but is missing from architecture/platform.yaml`)
  }
  for (const name of [...m].sort()) {
    if (!c.has(name)) errors.push(`${label}: "${name}" is in architecture/platform.yaml but not in code`)
  }
  if (manifest.length !== m.size) errors.push(`${label}: architecture/platform.yaml contains duplicate entries`)
  return errors
}

export function checkManifest(manifest: PlatformManifest): string[] {
  return [
    ...diffSets('evaluators', manifest.registries?.evaluators ?? [], CHALLENGE_CHECK_TYPES),
    ...diffSets(
      'telemetryEvents',
      manifest.registries?.telemetryEvents ?? [],
      LearningTelemetryEventSchema.options.map((option) => option.shape.name.value),
    ),
    ...diffSets('modes', Object.keys(manifest.modes ?? {}), CONTENT_MODES),
  ]
}

function main() {
  const path = resolve(__dirname, '../architecture/platform.yaml')
  const manifest = parseYaml(readFileSync(path, 'utf8')) as PlatformManifest
  const errors = checkManifest(manifest)
  if (errors.length > 0) {
    console.error('❌  architecture/platform.yaml has drifted from the code:')
    for (const error of errors) console.error(`    - ${error}`)
    console.error('    Update architecture/platform.yaml (or the code) so they agree.')
    process.exit(1)
  }
  console.log('✓  architecture/platform.yaml matches evaluators, telemetry events and modes')
}

if (require.main === module) main()
