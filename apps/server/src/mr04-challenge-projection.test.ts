/**
 * MR04 — ContentService is a thin 404 adapter over learning-engine projection.
 */
import { describe, expect, it } from 'vitest'
import {
  getChallengePublic,
  LEARNER_SAFE_CHALLENGE_ALLOWLIST,
  loadAndValidateCatalog,
  resetContentCache,
} from '@code-trainer/learning-engine'
import { ContentService } from './services/ContentService'

describe('MR04 learner-safe Challenge HTTP projection', () => {
  resetContentCache()
  const { errors } = loadAndValidateCatalog()
  const content = new ContentService()

  it('keeps authored curriculum valid', () => {
    expect(errors).toEqual([])
  })

  it('matches learning-engine getChallengePublic field-for-field', () => {
    for (const id of [
      'js-create-variable-004',
      'js-project-status-show-001',
      'js-dom-create-paragraph-044',
      'js-transfer-variables-008',
    ]) {
      expect(content.getChallenge(id)).toEqual(getChallengePublic(id))
    }
  })

  it('never exposes hints or authoring on the HTTP projection', () => {
    const projected = content.getChallenge('js-dom-create-paragraph-044') as Record<string, unknown>
    expect(projected).not.toHaveProperty('hints')
    expect(projected).not.toHaveProperty('authoring')
    for (const key of Object.keys(projected)) {
      expect(LEARNER_SAFE_CHALLENGE_ALLOWLIST.includes(key as (typeof LEARNER_SAFE_CHALLENGE_ALLOWLIST)[number])).toBe(true)
    }
  })

  it('includes runtime on DOM Challenges', () => {
    expect(content.getChallenge('js-project-status-show-001').runtime.environment).toBe('dom')
  })

  it('includes authored references and examples on Learn Challenges and suppresses references on transfer Challenges', () => {
    const projected = content.getChallenge('js-create-variable-004')
    expect(projected.references).toBeDefined()
    expect(projected.references?.length).toBeGreaterThan(0)
    expect(projected.examples).toEqual([{ label: 'Expected variable', output: 'score === 10' }])
    const transfer = content.getChallenge('js-transfer-variables-008')
    expect(transfer.references).toBeUndefined()
  })
})
