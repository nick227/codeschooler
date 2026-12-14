import { describe, expect, it } from 'vitest'
import { advanceActiveDuration, formatActiveDuration, isActiveInterviewPhase } from './activeTimer'

describe('activeTimer', () => {
  it('formats durations as M:SS under an hour and H:MM:SS at an hour or more', () => {
    expect(formatActiveDuration(-5000)).toBe('0:00')
    expect(formatActiveDuration(0)).toBe('0:00')
    expect(formatActiveDuration(59_999)).toBe('0:59')
    expect(formatActiveDuration(60_000)).toBe('1:00')
    expect(formatActiveDuration(3_599_000)).toBe('59:59')
    expect(formatActiveDuration(3_600_000)).toBe('1:00:00')
    expect(formatActiveDuration(3_661_000)).toBe('1:01:01')
  })

  it('advances only on normal visible ticks and ignores sleep or away gaps', () => {
    expect(advanceActiveDuration(10_000, 1_000)).toBe(11_000)
    expect(advanceActiveDuration(10_000, 0)).toBe(10_000)
    expect(advanceActiveDuration(10_000, -500)).toBe(10_000)
    expect(advanceActiveDuration(10_000, 6_000)).toBe(10_000)
    expect(advanceActiveDuration(10_000, 22_400_000)).toBe(10_000)
  })

  it('tracks active phases only', () => {
    expect(isActiveInterviewPhase('not-started')).toBe(false)
    expect(isActiveInterviewPhase('asking')).toBe(true)
    expect(isActiveInterviewPhase('evaluating')).toBe(true)
    expect(isActiveInterviewPhase('answered')).toBe(true)
    expect(isActiveInterviewPhase('complete')).toBe(false)
  })
})
