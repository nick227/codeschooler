import { describe, expect, it } from 'vitest'
import { projectHref, projectRowMeta, summarizeProjectProgress } from './projectProgress'

type Stage = 'not_started' | 'in_progress' | 'completed'

describe('summarizeProjectProgress', () => {
  const item = { id: 'p', milestoneChallengeIds: ['a', 'b', 'c'] }
  it('counts completed milestones and finds the next open one', () => {
    const stages: Record<string, Stage> = { a: 'completed', b: 'not_started', c: 'not_started' }
    expect(summarizeProjectProgress(item, (id) => stages[id]!)).toEqual({ completed: 1, total: 3, stage: 'in_progress', nextMilestone: 2 })
  })
  it('reports not started and completed', () => {
    expect(summarizeProjectProgress(item, () => 'not_started').stage).toBe('not_started')
    expect(summarizeProjectProgress(item, () => 'completed')).toMatchObject({ stage: 'completed', completed: 3 })
  })
  it('falls back to the single challenge when milestones are not listed', () => {
    expect(summarizeProjectProgress({ id: 'x', challengeId: 'c1' }, (id) => (id === 'c1' ? 'in_progress' : 'not_started'))).toMatchObject({ total: 1, stage: 'in_progress' })
  })
})

describe('project rows', () => {
  const started = summarizeProjectProgress({ id: 'p', milestoneChallengeIds: ['a', 'b', 'c', 'd', 'e'] }, (id) => (id === 'a' ? 'completed' : 'not_started'))
  it('shows difficulty, milestone progress, stack and distinctive technologies only', () => {
    expect(projectRowMeta({ difficulty: 'hard', virtualApi: true, technologies: ['html', 'css', 'javascript', 'modules', 'fetch', 'simulated REST API', 'sessions'] }, started))
      .toBe('Hard · 1 of 5 milestones · client + simulated server · modules, fetch, simulated REST API')
    const fresh = summarizeProjectProgress({ id: 'p', milestoneChallengeIds: ['a', 'b'] }, () => 'not_started')
    expect(projectRowMeta({ difficulty: 'easy', technologies: ['html', 'javascript'] }, fresh)).toBe('Easy · 2 milestones')
  })
  it('deep-links in-progress projects to the next milestone', () => {
    expect(projectHref({ id: 'js-project-crud-app' }, started)).toBe('/projects/v2/js-project-crud-app?milestone=2')
  })
})
