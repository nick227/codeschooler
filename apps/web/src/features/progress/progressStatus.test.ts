import { describe, expect, it } from 'vitest'
import { aggregateProgress, formatCompletedAt } from './progressStatus'

describe('aggregateProgress', () => {
  it('reports not started for empty and untouched groups', () => {
    expect(aggregateProgress([])).toEqual({ stage: 'not_started', completed: 0, inProgress: 0, total: 0 })
    expect(aggregateProgress([{ stage: 'not_started' }, { stage: 'not_started' }])).toEqual({
      stage: 'not_started', completed: 0, inProgress: 0, total: 2,
    })
  })

  it('reports in progress for mixed groups', () => {
    expect(aggregateProgress([
      { stage: 'completed', completedAt: '2026-03-01T00:00:00.000Z' },
      { stage: 'not_started' },
    ])).toEqual({ stage: 'in_progress', completed: 1, inProgress: 0, total: 2 })
  })

  it('counts active work separately from completion', () => {
    expect(aggregateProgress([{ stage: 'completed' }, { stage: 'in_progress' }, { stage: 'not_started' }])).toEqual({
      stage: 'in_progress', completed: 1, inProgress: 1, total: 3,
    })
  })

  it('reports completed with the latest completion date', () => {
    expect(aggregateProgress([
      { stage: 'completed', completedAt: '2026-03-01T00:00:00.000Z' },
      { stage: 'completed', completedAt: '2026-03-11T12:00:00.000Z' },
    ])).toEqual({
      stage: 'completed',
      completed: 2,
      inProgress: 0,
      total: 2,
      completedAt: '2026-03-11T12:00:00.000Z',
    })
  })
})

describe('formatCompletedAt', () => {
  it('formats a valid ISO date', () => {
    expect(formatCompletedAt('2026-03-11T15:00:00.000Z')).toMatch(/2026/)
  })
})
