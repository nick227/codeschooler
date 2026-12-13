import { beforeEach, describe, expect, it } from 'vitest'
import { modeItemWorkspacePath } from '../completion/resolveModuleContinue'
import { isProjectsV2Enabled, isProjectsV2Pilot } from './projectsV2Flag'

describe('Projects V2 flag', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('defaults on and recognizes project ids', () => {
    expect(isProjectsV2Enabled()).toBe(true)
    expect(isProjectsV2Pilot('js-project-tip-calculator')).toBe(true)
    expect(isProjectsV2Pilot('other')).toBe(false)
  })

  it('can force legacy off via localStorage', () => {
    localStorage.setItem('code-trainer:projects-v2', '0')
    expect(isProjectsV2Enabled()).toBe(false)
  })

  it('routes tip calculator to v2 when enabled', () => {
    expect(modeItemWorkspacePath('project', {
      id: 'js-project-tip-calculator',
      challengeId: 'js-project-tip-total-001',
      kind: 'application',
    })).toBe('/projects/v2/js-project-tip-calculator')
    expect(modeItemWorkspacePath('project', {
      id: 'js-project-status-panel',
      challengeId: 'js-project-status-show-001',
      kind: 'legacy',
    })).toBe('/projects/js-project-status-show-001')
  })
})
