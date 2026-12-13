import { describe, expect, it } from 'vitest'
import { redactResume } from './redact'

const resume = `Jordan Q. Rivera
jordan.rivera@example.com | +1 (415) 555-0142 | linkedin.com/in/jrivera | https://jr.dev
1200 Market Street, San Francisco, CA 94103
London flat: 12 Baker Lane, NW1 6XE

Senior Engineer, Example Corp (2019 - 2023)
Cut p95 latency from 900 ms to 120 ms for 3,000,000 daily requests.
Managed a budget of 250000 and a team of 6.`

describe('résumé redaction (docs/27 §6.3)', () => {
  it('removes the name line, emails, phones, links, street addresses and postcodes', () => {
    const { text, removed } = redactResume(resume)
    expect(text).not.toMatch(/Jordan|Rivera|jordan\.rivera|555-0142|linkedin|jr\.dev|Market Street|Baker Lane|94103|NW1 6XE/)
    expect(text.split('\n')[0]).toBe('[name]')
    expect(removed).toEqual({ name: 1, emails: 1, phones: 1, urls: 2, addresses: 4 })
  })

  it('keeps years, metrics and professional content', () => {
    const { text } = redactResume(resume)
    expect(text).toContain('Senior Engineer, Example Corp (2019 - 2023)')
    expect(text).toContain('Cut p95 latency from 900 ms to 120 ms for 3,000,000 daily requests.')
    expect(text).toContain('Managed a budget of 250000 and a team of 6.')
  })

  it('leaves a heading that is not a name alone', () => {
    expect(redactResume('Curriculum vitae 2024\nSkills: TypeScript').removed.name).toBe(0)
    expect(redactResume('PROFILE\nSkills').text.startsWith('PROFILE')).toBe(true)
  })
})
