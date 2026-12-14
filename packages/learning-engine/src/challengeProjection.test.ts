import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import type { Challenge } from '@code-trainer/content-schema'
import {
  getChallengePublic,
  INTERVIEW_SAFE_CHALLENGE_ALLOWLIST,
  LEARNER_SAFE_CHALLENGE_ALLOWLIST,
  toInterviewSafeChallenge,
  toLearnerSafeChallenge,
} from './challengeProjection'
import { resetContentCache } from './queries'
import { loadAndValidateCatalog } from './validate'

const sample = {
  id: 'proj-sample',
  revision: 1,
  language: 'javascript',
  title: 'Sample',
  instruction: 'Do the thing',
  examples: [
    { input: 'score = 1', output: '1', explanation: 'Sets `score` to `1`.' },
  ],
  starterCode: '// start',
  skills: ['javascript.variables'],
  references: [
    {
      title: 'Variable Declaration (`const`)',
      summary: 'Creates a block-scoped binding that cannot be reassigned.',
      relevance: 'Declare `score` with `const` to store the starting value.',
    },
  ],
  level: 2,
  difficultyScore: 15,
  tags: ['sample'],
  guidance: 'guided',
  checks: [{ type: 'variableExists', name: 'score' }],
  hints: [{ level: 1, message: 'secret' }],
  reward: { xp: 10 },
  requiresRun: false,
  runtime: {
    environment: 'worker',
    timeoutMs: 1000,
    maxOutputBytes: 4096,
    capabilities: { network: false, storage: false, timers: false, dom: false },
  },
  evidence: { sequenceId: 'seq', role: 'guided-practice' },
  authoring: {
    referenceSolution: 'const score = 1',
    acceptedSolutions: [{ name: 'ok', source: 'const score = 1' }],
    rejectedSolutions: [{ name: 'bad', source: 'const score = 0' }],
  },
} as Challenge

describe('MR04 learner-safe Challenge projection', () => {
  it('omits hints and authoring while keeping allowlisted fields', () => {
    const projected = toLearnerSafeChallenge(sample)
    assert.equal('hints' in projected, false)
    assert.equal('authoring' in projected, false)
    assert.equal(projected.id, 'proj-sample')
    assert.deepEqual(projected.examples, sample.examples)
    assert.deepEqual(projected.references, sample.references)
    assert.deepEqual(projected.runtime, sample.runtime)
    assert.deepEqual(projected.evidence, sample.evidence)
    assert.equal(projected.level, 2)
    assert.deepEqual(projected.tags, ['sample'])
    for (const key of Object.keys(projected)) {
      assert.ok(
        (LEARNER_SAFE_CHALLENGE_ALLOWLIST as readonly string[]).includes(key),
        `unexpected field ${key}`,
      )
    }
  })

  it('suppresses references on transfer mastery challenges in toLearnerSafeChallenge', () => {
    const transferSample: Challenge = {
      ...sample,
      evidence: { sequenceId: 'seq', role: 'transfer' },
    }
    const projected = toLearnerSafeChallenge(transferSample)
    assert.equal('references' in projected, false)
  })

  it('omits references, hints, and authoring in toInterviewSafeChallenge', () => {
    const projected = toInterviewSafeChallenge(sample)
    assert.equal('references' in projected, false)
    assert.equal('hints' in projected, false)
    assert.equal('authoring' in projected, false)
    assert.equal(projected.id, 'proj-sample')
    assert.deepEqual(projected.examples, sample.examples)
    for (const key of Object.keys(projected)) {
      assert.ok(
        (INTERVIEW_SAFE_CHALLENGE_ALLOWLIST as readonly string[]).includes(key),
        `unexpected interview field ${key}`,
      )
    }
  })

  it('loads catalog Challenges through getChallengePublic without secrets', () => {
    resetContentCache()
    assert.deepEqual(loadAndValidateCatalog().errors, [])
    const projected = getChallengePublic('js-create-variable-004')
    assert.ok(projected)
    assert.equal('hints' in projected, false)
    assert.equal('authoring' in projected, false)
    assert.equal(projected.runtime.environment, 'worker')
  })
})
