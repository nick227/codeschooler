import { describe, expect, it } from 'vitest'
import { loadAiConfig } from '../ai/config'

describe('test isolation from the development AI configuration', () => {
  it('runs every server test with AI off and no provider credentials', () => {
    expect(Object.keys(process.env).filter((key) => key.startsWith('AI_') || key.startsWith('OPENAI_'))).toEqual([])
    expect(loadAiConfig()).toMatchObject({ enabled: false, provider: 'mock' })
  })
})
