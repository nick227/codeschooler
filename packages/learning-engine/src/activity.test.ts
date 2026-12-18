import { describe, it } from 'node:test'
import assert from 'node:assert'
import { computeStreaks } from './activity'

const d = (s: string) => new Date(`${s}T12:00:00Z`)
const now = d('2026-12-17')

describe('computeStreaks', () => {
  it('handles no activity', () => assert.deepStrictEqual(computeStreaks([], now), { currentStreak: 0, longestStreak: 0, activeDays: 0 }))
  it('counts consecutive days and dedupes same-day events', () => {
    const s = computeStreaks([d('2026-12-15'), d('2026-12-15'), d('2026-12-16'), d('2026-12-17')], now)
    assert.deepStrictEqual(s, { currentStreak: 3, longestStreak: 3, activeDays: 3 })
  })
  it('keeps the streak alive through yesterday but not older', () => {
    assert.strictEqual(computeStreaks([d('2026-12-15'), d('2026-12-16')], now).currentStreak, 2)
    assert.strictEqual(computeStreaks([d('2026-12-14'), d('2026-12-15')], now).currentStreak, 0)
  })
  it('tracks the longest past streak separately', () => {
    const s = computeStreaks([d('2026-12-01'), d('2026-12-02'), d('2026-12-03'), d('2026-12-17')], now)
    assert.deepStrictEqual(s, { currentStreak: 1, longestStreak: 3, activeDays: 4 })
  })
})
