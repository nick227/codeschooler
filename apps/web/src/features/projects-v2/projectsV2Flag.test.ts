import { beforeEach, describe, expect, it } from 'vitest'
import { modeItemWorkspacePath } from '../completion/resolveModuleContinue'
import { isProjectsV2Enabled, isProjectsV2Pilot } from './projectsV2Flag'

describe('Projects V2 flag', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('defaults off and recognizes the tip calculator pilot id', () => {
    expect(isProjectsV2Enabled()).toBe(false)
    expect(isProjectsV2Pilot('js-project-tip-calculator')).toBe(true)
    expect(isProjectsV2Pilot('js-project-click-counter')).toBe(false)
  })

  it('routes tip calculator to v2 when the flag is set', () => {
    localStorage.setItem('code-trainer:projects-v2', '1')
    expect(isProjectsV2Enabled()).toBe(true)
    expect(modeItemWorkspacePath('project', {
      id: 'js-project-tip-calculator',
      challengeId: 'js-project-tip-total-001',
    })).toBe('/projects/v2/js-project-tip-calculator')
    expect(modeItemWorkspacePath('project', {
      id: 'js-project-click-counter',
      challengeId: 'js-project-click-001',
    })).toBe('/projects/js-project-click-001')
  })
})
