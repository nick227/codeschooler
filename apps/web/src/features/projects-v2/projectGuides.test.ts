import { describe, expect, it } from 'vitest'
import { PROJECT_GUIDES } from './projectGuides'

const PROJECTS = [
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
  'js-project-image-carousel',
  'js-project-autocomplete-search',
  'js-project-parallax-website',
  'js-project-rest-api',
  'js-project-caching-service',
  'js-project-document-db',
  'js-project-safe-rendering',
  'js-project-chat-widget',
  'js-project-delivery-tracker',
]

describe('PROJECT_GUIDES', () => {
  it('provides concise natural-prose guides for all nineteen projects', () => {
    for (const id of PROJECTS) {
      const guide = PROJECT_GUIDES[id]
      expect(guide).toBeDefined()
      expect(guide!.paragraphs.length).toBeGreaterThanOrEqual(2)
      expect(guide!.requirements.length).toBeGreaterThanOrEqual(3)
    }
  })
})
