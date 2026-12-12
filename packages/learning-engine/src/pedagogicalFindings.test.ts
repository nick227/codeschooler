import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import type { InterviewProblem } from '@code-trainer/content-schema'
import {
  findingsForCatalog,
  findingsForInterviewCandidate,
} from './pedagogicalFindings'
import { loadAndValidateCatalog } from './validate'
import { resetContentCache } from './queries'
import { scoreInterviewProblem } from './qualityScorer'
import { runPedagogicalGate } from './gatePedagogy'

const mockProblem: InterviewProblem = {
  id: 'test-prob-001',
  revision: 1,
  title: 'Unique Two Sum Solution',
  summary: 'Distinct test problem summary',
  difficulty: 'easy',
  pattern: 'hash-maps',
  progression: 'intro',
  challenge: {
    id: 'test-prob-001-c',
    revision: 1,
    language: 'javascript',
    title: 'Unique Two Sum Solution',
    instruction: 'Find two unique numbers in an array that add up to target.',
    starterCode: 'function twoSum() {}',
    skills: ['javascript.algorithms_hash_maps'],
    guidance: 'guided',
    checks: [{ type: 'functionExists', name: 'twoSum' }],
    hints: [
      { level: 1, message: 'Hint level 1' },
      { level: 2, message: 'Hint level 2' },
      { level: 3, message: 'Hint level 3' },
      { level: 4, message: 'return function solution()' },
    ],
    reward: { xp: 50 },
    requiresRun: false,
    runtime: {
      environment: 'worker',
      timeoutMs: 2000,
      maxOutputBytes: 16384,
      capabilities: { network: false, storage: false, timers: false, dom: false },
    },
    authoring: {
      referenceSolution: 'function twoSum(nums, target) { return [0, 1]; }',
      acceptedSolutions: [{ name: 'standard', source: 'function twoSum(nums, target) { return [0, 1]; }' }],
      rejectedSolutions: [{ name: 'returns null', source: 'function twoSum() { return null; }' }],
    },
  },
}

describe('MR06 shared pedagogical findings', () => {
  it('catalog gate and findingsForCatalog agree on errors for current curriculum', () => {
    resetContentCache()
    const { catalog, errors } = loadAndValidateCatalog()
    assert.deepEqual(errors, [])
    const fromFindings = findingsForCatalog(catalog).filter((finding) => finding.severity === 'error')
    const fromGate = runPedagogicalGate(catalog).filter((finding) => finding.severity === 'error')
    assert.equal(fromFindings.length, fromGate.length)
    assert.deepEqual(fromFindings.map((f) => f.requirement).sort(), fromGate.map((f) => f.requirement).sort())
  })

  it('batch scorer and interview candidate findings share hint/progression codes', () => {
    const bad: InterviewProblem = {
      ...mockProblem,
      difficulty: 'hard',
      progression: 'intro',
      challenge: {
        ...mockProblem.challenge,
        hints: [{ level: 1, message: 'Only one hint' }],
      },
    }
    const findings = findingsForInterviewCandidate(bad, [])
    const scored = scoreInterviewProblem(bad, [])
    assert.ok(findings.some((finding) => finding.code === 'hint_quality' && finding.severity === 'error'))
    assert.ok(findings.some((finding) => finding.code === 'progression_mismatch' && finding.severity === 'error'))
    assert.equal(scored.passed, false)
    assert.ok(scored.issues.some((issue) => issue.code === 'hint_quality'))
    assert.ok(scored.issues.some((issue) => issue.code === 'progression_mismatch'))
  })
})
