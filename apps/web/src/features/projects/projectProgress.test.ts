import { describe, expect, it } from 'vitest'
import { summarizeProjectProgress } from './ProjectsCatalogPage'

describe('summarizeProjectProgress', () => {
  const item = { id: 'p', milestoneChallengeIds: ['a', 'b', 'c'] }
  it('counts completed milestones and finds the next open one', () => {
    const stages: Record<string, 'not_started' | 'in_progress' | 'completed'> = { a: 'completed', b: 'not_started', c: 'not_started' }
    expect(summarizeProjectProgress(item, (id) => stages[id]!)).toEqual({ completed: 1, total: 3, status: 'in-progress', nextMilestone: 2 })
  })
  it('reports not started and completed', () => {
    expect(summarizeProjectProgress(item, () => 'not_started').status).toBe('not-started')
    expect(summarizeProjectProgress(item, () => 'completed')).toMatchObject({ status: 'completed', completed: 3 })
  })
  it('falls back to the single challenge for legacy items', () => {
    expect(summarizeProjectProgress({ id: 'x', challengeId: 'c1' }, (id) => (id === 'c1' ? 'in_progress' : 'not_started'))).toMatchObject({ total: 1, status: 'in-progress' })
  })
})
