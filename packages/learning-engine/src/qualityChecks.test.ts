import assert from 'node:assert/strict'
import test from 'node:test'
import { loadAndValidateCatalog } from './validate'
import { runSharedQualityChecks } from './qualityChecks'

test('shared quality checks pass on the current curriculum', () => {
  const { catalog, errors } = loadAndValidateCatalog()
  assert.deepEqual(errors, [])
  const findings = runSharedQualityChecks(catalog).filter((finding) => finding.severity === 'error')
  assert.deepEqual(findings, [])
})

test('detects duplicate titles inside one pillar', () => {
  const { catalog } = loadAndValidateCatalog()
  const first = catalog.sections[0]?.lessons[0]?.challenges[0]
  const second = catalog.sections[0]?.lessons[1]?.challenges[0]
  assert(first && second)
  second.title = first.title
  const findings = runSharedQualityChecks(catalog)
  assert(findings.some((finding) => finding.requirement.includes('unique within a pillar')))
})
