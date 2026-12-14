import { readFileSync } from 'fs'
import { resolve } from 'path'
import { load } from 'js-yaml'
import { CHALLENGE_CHECK_TYPES } from '@code-trainer/content-schema'
import {
  INTERVIEW_SAFE_CHALLENGE_ALLOWLIST,
  LEARNER_SAFE_CHALLENGE_ALLOWLIST,
} from '@code-trainer/learning-engine'
import { SPEC_PATH } from './app'

export type OpenApiComponents = {
  components: {
    schemas: Record<
      string,
      {
        required?: string[]
        properties?: Record<string, unknown>
        $ref?: string
      }
    >
  }
  paths: Record<string, unknown>
}

export function loadSpec(): OpenApiComponents {
  return load(readFileSync(SPEC_PATH, 'utf-8')) as OpenApiComponents
}

export function schemaPropertyNames(spec: OpenApiComponents, schemaName: string): string[] {
  const schema = spec.components.schemas[schemaName]
  return Object.keys(schema?.properties ?? {})
}

export function challengeCheckTypeEnum(spec: OpenApiComponents): string[] {
  const check = spec.components.schemas.ChallengeCheck as {
    properties?: { type?: { enum?: string[] } }
  }
  return check.properties?.type?.enum ?? []
}

/** Every learner-safe Challenge field must be declared or noAdditional strips it. */
export function missingChallengeOpenApiFields(spec: OpenApiComponents = loadSpec()): string[] {
  const declared = new Set(schemaPropertyNames(spec, 'Challenge'))
  return LEARNER_SAFE_CHALLENGE_ALLOWLIST.filter((field) => !declared.has(field))
}

/** Every interview-safe Challenge field must be declared without leaking references/hints/authoring. */
export function missingInterviewChallengeOpenApiFields(spec: OpenApiComponents = loadSpec()): string[] {
  const declared = new Set(schemaPropertyNames(spec, 'InterviewChallenge'))
  return INTERVIEW_SAFE_CHALLENGE_ALLOWLIST.filter((field) => !declared.has(field))
}

export function interviewItemChallengeRef(spec: OpenApiComponents = loadSpec()): string | undefined {
  const interviewItem = spec.components.schemas.InterviewItem as {
    properties?: { challenge?: { $ref?: string } }
  } | undefined
  return interviewItem?.properties?.challenge?.$ref
}

/** ChallengeCheck.type enum must match content-schema. */
export function challengeCheckEnumDrift(spec: OpenApiComponents = loadSpec()): {
  missingInOpenApi: string[]
  extraInOpenApi: string[]
} {
  const openApi = new Set(challengeCheckTypeEnum(spec))
  const authored = new Set<string>(CHALLENGE_CHECK_TYPES)
  return {
    missingInOpenApi: CHALLENGE_CHECK_TYPES.filter((type) => !openApi.has(type)),
    extraInOpenApi: [...openApi].filter((type) => !authored.has(type)),
  }
}

export function sdkTypesSource(): string {
  return readFileSync(resolve(__dirname, '../../../packages/sdk/src/generated/types.ts'), 'utf-8')
}

export function modeCatalogItemRef(spec: OpenApiComponents = loadSpec()): string | undefined {
  const path = spec.paths['/modes/{mode}'] as {
    get?: {
      responses?: {
        '200'?: {
          content?: {
            'application/json'?: {
              schema?: {
                properties?: {
                  data?: {
                    properties?: {
                      items?: { items?: { $ref?: string } }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
  return path.get?.responses?.['200']?.content?.['application/json']?.schema?.properties?.data?.properties?.items?.items?.$ref
}
