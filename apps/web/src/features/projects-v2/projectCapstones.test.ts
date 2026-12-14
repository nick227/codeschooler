import { describe, expect, it } from 'vitest'
import { PROJECT_CAPSTONES } from './projectCapstones'

const TEN_PROJECTS = [
  'js-project-click-counter',
  'js-project-filtered-list',
  'js-project-http-toolkit',
  'js-project-auth-app',
  'js-project-crud-app',
  'js-project-expense-tracker',
  'js-project-form-builder',
  'js-project-shopping-cart',
  'js-project-task-board',
  'js-project-tip-calculator',
]

describe('PROJECT_CAPSTONES', () => {
  it('provides an optional capstone extension for all ten projects', () => {
    for (const id of TEN_PROJECTS) {
      const capstone = PROJECT_CAPSTONES[id]
      expect(capstone).toBeDefined()
      expect(capstone!.ideas.length).toBeGreaterThanOrEqual(2)
    }
  })
})
