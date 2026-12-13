import { describe, expect, it } from 'vitest'
import { modeItemWorkspacePath } from './resolveModuleContinue'

describe('mode item workspace paths', () => {
  it('opens every project in the multi-file workspace', () => {
    expect(modeItemWorkspacePath('project', { id: 'js-project-tip-calculator', challengeId: 'js-project-tip-total-001', kind: 'application' }))
      .toBe('/projects/v2/js-project-tip-calculator')
  })

  it('opens knowledge quizzes and interview items on their own routes', () => {
    expect(modeItemWorkspacePath('knowledge', { id: 'variables-concept-check' })).toBe('/knowledge/quiz/variables-concept-check')
    expect(modeItemWorkspacePath('interview', { id: 'two-sum', challengeId: 'js-interview-two-sum-001' })).toBe('/interview/js-interview-two-sum-001')
  })
})
