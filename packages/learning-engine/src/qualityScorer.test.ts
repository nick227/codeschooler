import { describe, it } from 'node:test'
import assert from 'node:assert'
import { scoreInterviewProblem } from './qualityScorer'
import type { InterviewProblem } from '@code-trainer/content-schema'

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
    examples: [
      { input: 'nums = [2, 7, 11, 15], target = 9', output: '[0, 1]' },
    ],
    starterCode: 'function twoSum() {}',
    skills: ['javascript.algorithms_hash_maps'],
    references: [
      {
        title: 'Hash Map Lookup (`Map`)',
        summary: 'Stores previously seen values by key so complements can be checked in constant time.',
        relevance: 'Track each visited number and its index while scanning the input array once.',
      },
    ],
    guidance: 'guided',
    checks: [{ type: 'functionExists', name: 'twoSum' }],
    hints: [
      { level: 1, message: 'Understand what target pair you are searching for and how revisiting earlier numbers affects time complexity.' },
      { level: 2, message: 'Use a hash map to remember each element value and its index while scanning left to right.' },
      { level: 3, message: 'Check `seen.has(target - nums[i])` before inserting `nums[i]` into `seen`.' },
      {
        level: 4,
        message: [
          'Checking the complement before recording the current number avoids pairing an index with itself while running in linear time.',
          '',
          '```js',
          'function twoSum(nums, target) { return [0, 1]; }',
          '```',
        ].join('\n'),
      },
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

describe('qualityScorer module', () => {
  it('passes high-quality unique problem with score >= 70', () => {
    const result = scoreInterviewProblem(mockProblem, [])
    assert.strictEqual(result.passed, true)
    assert.ok(result.score >= 70)
    assert.strictEqual(result.issues.length, 0)
  })

  it('rejects duplicate problem with title/instruction similarity', () => {
    const duplicateCandidate: InterviewProblem = {
      ...mockProblem,
      id: 'dup-prob-002',
    }
    const result = scoreInterviewProblem(duplicateCandidate, [mockProblem])
    assert.strictEqual(result.passed, false)
    assert.ok(result.issues.some((i) => i.code === 'duplicate_similarity'))
    assert.ok(result.reviewFlags.length > 0)
  })

  it('flags incomplete hint ladders and progression mismatches', () => {
    const badProblem: InterviewProblem = {
      ...mockProblem,
      difficulty: 'hard',
      progression: 'intro', // Invalid pairing
      challenge: {
        ...mockProblem.challenge,
        hints: [{ level: 1, message: 'Only one hint' }],
      },
    }
    const result = scoreInterviewProblem(badProblem, [])
    assert.strictEqual(result.passed, false)
    assert.ok(result.issues.some((i) => i.code === 'hint_quality'))
    assert.ok(result.issues.some((i) => i.code === 'progression_mismatch'))
  })

  it('flags missing references as missing_references issue in scoreInterviewProblem', () => {
    const missingRefs: InterviewProblem = {
      ...mockProblem,
      challenge: {
        ...mockProblem.challenge,
        references: undefined,
      },
    }
    const result = scoreInterviewProblem(missingRefs, [])
    assert.strictEqual(result.passed, false)
    assert.ok(result.issues.some((i) => i.code === 'missing_references'))
  })
})
