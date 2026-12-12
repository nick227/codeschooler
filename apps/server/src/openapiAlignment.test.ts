import { describe, expect, it } from 'vitest'
import { LEARNER_SAFE_CHALLENGE_ALLOWLIST } from '@code-trainer/learning-engine'
import {
  challengeCheckEnumDrift,
  loadSpec,
  missingChallengeOpenApiFields,
  modeCatalogItemRef,
  schemaPropertyNames,
  sdkTypesSource,
} from './openapiAlignment'

describe('MR05 OpenAPI alignment', () => {
  const spec = loadSpec()

  it('declares every learner-safe Challenge field so noAdditional cannot strip them', () => {
    expect(missingChallengeOpenApiFields(spec)).toEqual([])
    for (const field of LEARNER_SAFE_CHALLENGE_ALLOWLIST) {
      expect(schemaPropertyNames(spec, 'Challenge')).toContain(field)
    }
    expect(spec.components.schemas.Challenge?.required).toContain('runtime')
  })

  it('keeps ChallengeCheck.type enum aligned with content-schema', () => {
    expect(challengeCheckEnumDrift(spec)).toEqual({ missingInOpenApi: [], extraInOpenApi: [] })
  })

  it('names ModeCatalogItem and references it from GET /modes/{mode}', () => {
    expect(spec.components.schemas).toHaveProperty('ModeCatalogItem')
    expect(schemaPropertyNames(spec, 'ModeCatalogItem')).toEqual(
      expect.arrayContaining(['topic', 'skills', 'pattern', 'difficulty', 'purpose']),
    )
    expect(modeCatalogItemRef(spec)).toBe('#/components/schemas/ModeCatalogItem')
  })

  it('declares PublicQuizSet learner fields without answer', () => {
    const props = schemaPropertyNames(spec, 'PublicQuizSet')
    expect(props).toEqual(
      expect.arrayContaining(['id', 'revision', 'category', 'purpose', 'evidenceSequenceId', 'questions']),
    )
    expect(props).not.toContain('answer')
  })

  it('keeps aligned shapes in generated SDK types', () => {
    const types = sdkTypesSource()
    expect(types).toContain('RuntimeManifest')
    expect(types).toContain('environment: "worker" | "dom"')
    expect(types).toContain('ModeCatalogItem')
    expect(types).toContain('arrayEquals')
    expect(types).toContain('objectEquals')
    expect(types).toContain('difficultyScore?: number')
    expect(types).toContain('evidenceSequenceId?: string')
    // Challenge.guidance matches content-schema (assessment may remain on LessonSummary only).
    const guidance = spec.components.schemas.Challenge?.properties?.guidance as { enum?: string[] } | undefined
    expect(guidance?.enum).toEqual(['guided', 'supported', 'independent'])
  })
})
