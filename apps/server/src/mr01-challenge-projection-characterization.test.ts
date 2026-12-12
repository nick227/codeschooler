/**
 * MR01 characterization — frozen learner-safe Challenge allowlist (docs/adr/0002).
 * Production projection behavior is unchanged; this pins the public contract.
 */
import { describe, expect, it } from 'vitest'
import { loadAndValidateCatalog, resetContentCache } from '@code-trainer/learning-engine'
import { ContentService } from './services/ContentService'

/** Frozen public allowlist — new fields require explicit approval. */
export const LEARNER_SAFE_CHALLENGE_ALLOWLIST = [
  'id',
  'revision',
  'language',
  'title',
  'instruction',
  'starterCode',
  'skills',
  'level',
  'difficultyScore',
  'tags',
  'guidance',
  'checks',
  'reward',
  'requiresRun',
  'runtime',
  'evidence',
] as const

const FORBIDDEN_PUBLIC_FIELDS = ['hints', 'authoring'] as const

describe('MR01 learner-safe Challenge projection characterization', () => {
  resetContentCache()
  const { errors } = loadAndValidateCatalog()
  const content = new ContentService()

  it('keeps authored curriculum valid', () => {
    expect(errors).toEqual([])
  })

  it('omits hints and authoring from every sampled public Challenge', () => {
    for (const id of [
      'js-create-variable-004',
      'js-project-status-show-001',
      'js-dom-create-paragraph-044',
      'js-transfer-variables-008',
    ]) {
      const projected = content.getChallenge(id) as Record<string, unknown>
      for (const field of FORBIDDEN_PUBLIC_FIELDS) {
        expect(projected, id).not.toHaveProperty(field)
      }
    }
  })

  it('only emits allowlisted public fields (plus no extras)', () => {
    const projected = content.getChallenge('js-dom-create-paragraph-044') as Record<string, unknown>
    const keys = Object.keys(projected).sort()
    const allowed = new Set<string>(LEARNER_SAFE_CHALLENGE_ALLOWLIST)
    for (const key of keys) {
      expect(allowed.has(key), `unexpected public field: ${key}`).toBe(true)
    }
  })

  it('includes runtime on DOM Challenges so Execution host selection is possible', () => {
    const projected = content.getChallenge('js-project-status-show-001') as {
      runtime?: { environment?: string }
    }
    expect(projected.runtime?.environment).toBe('dom')
  })
})
