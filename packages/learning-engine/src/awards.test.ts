import { describe, it } from 'node:test'
import assert from 'node:assert'
import { evaluateAwards } from './awards'

const unlocked = (totalXp: number, completedChallengeCount: number) =>
  evaluateAwards({ totalXp, completedChallengeCount }).filter((a) => a.unlocked).map((a) => a.id)

describe('evaluateAwards', () => {
  it('unlocks nothing for a new learner', () => assert.deepStrictEqual(unlocked(0, 0), []))
  it('unlocks by challenge count and XP', () => {
    assert.deepStrictEqual(unlocked(10, 1), ['first-code'])
    assert.deepStrictEqual(unlocked(150, 3), ['first-code', 'syntax-master', 'build-streak', 'bullseye'])
    assert.strictEqual(unlocked(200, 5).length, 6)
  })
  it('does not leak the predicate', () => assert.ok(!('isUnlocked' in evaluateAwards({ totalXp: 0, completedChallengeCount: 0 })[0]!)))
})
