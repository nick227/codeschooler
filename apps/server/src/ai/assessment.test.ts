import { describe, expect, it } from 'vitest'
import { ASSESSMENT_JSON_SCHEMA, quoteAppears, validateAssessment, type Assessment, type AssessmentEvidence } from './assessment'

const evidence: AssessmentEvidence = {
  role: 'Frontend Developer (JavaScript)',
  seniority: 'mid',
  mode: 'mock',
  discussion: [{
    itemId: 'iq-fe-short-event-delegation',
    question: 'What is event delegation?',
    answer: 'I attach one listener to the list’s parent and use event.target, because clicks bubble up.  It also works for rows added later.',
    criteria: [{ id: 'ancestor', point: 'One listener on a common ancestor' }, { id: 'bubbling', point: 'Bubbling' }, { id: 'benefits', point: 'Benefits' }],
  }],
  coding: [{ itemId: 'variables-1', task: 'Sum', source: 'const total = a + b', checks: [{ label: 'adds', passed: false }] }],
  objective: [{ itemId: 'iq-fact-http-created', subjectId: 'http-apis', result: 'correct' }],
  subjects: ['dom', 'http-apis'],
}

const valid = (): Assessment => ({
  answers: [{
    itemId: 'iq-fe-short-event-delegation',
    strengths: [{ criterionId: 'ancestor', quote: "one listener to the list's parent", note: 'Clear mechanism.' }],
    gaps: [{ criterionId: 'benefits', note: 'Memory savings were not mentioned.' }],
    misconceptions: [],
    suggestions: ['Mention which events do not bubble.'],
    alternatives: [],
  }],
  code: [{ itemId: 'variables-1', comments: [{ aspect: 'readability', note: 'Name the function after what it returns.' }] }],
  overall: { communication: ['Concise and direct.'], technical: [], experience: [] },
  nextSteps: [{ subjectId: 'dom', reason: 'Practise events that do not bubble.' }],
})

describe('assessment contract (docs/27 §7)', () => {
  it('accepts grounded findings', () => {
    const result = validateAssessment(valid(), evidence)
    expect(result).toMatchObject({ ok: true, dropped: [] })
  })

  it('keeps only the gap when a criterion is listed as both a strength and a gap', () => {
    const output = valid()
    output.answers[0]!.gaps.push({ criterionId: 'ancestor', note: 'Named, but not explained.' })
    const result = validateAssessment(output, evidence)
    expect(result.ok && result.value.answers[0]!.strengths).toEqual([])
    expect(result.ok && result.value.answers[0]!.gaps.map((gap) => gap.criterionId)).toEqual(['benefits', 'ancestor'])
    expect(result.ok && result.dropped).toEqual(['iq-fe-short-event-delegation: strength also listed as a gap (ancestor)'])
  })

  it('matches quotes across curly quotes, spacing and case, but never invents them', () => {
    expect(quoteAppears('Clicks bubble up', evidence.discussion[0]!.answer)).toBe(true)
    expect(quoteAppears('"works for rows added later."', evidence.discussion[0]!.answer)).toBe(true)
    expect(quoteAppears('I have ten years of React experience', evidence.discussion[0]!.answer)).toBe(false)
    expect(quoteAppears('a', evidence.discussion[0]!.answer)).toBe(false)
  })

  it('drops fabricated quotes, unknown criteria, unknown items and unknown subjects', () => {
    const output = valid()
    output.answers[0]!.strengths.push({ criterionId: 'bubbling', quote: 'I use capture phase listeners', note: 'Invented.' })
    output.answers[0]!.gaps.push({ criterionId: 'made-up', note: 'x' })
    output.answers.push({ ...output.answers[0]!, itemId: 'iq-not-in-this-interview' })
    output.nextSteps.push({ subjectId: 'cooking', reason: 'x' })
    const result = validateAssessment(output, evidence)
    if (!result.ok) throw new Error(result.error)
    expect(result.value.answers).toHaveLength(1)
    expect(result.value.answers[0]!.strengths).toHaveLength(1)
    expect(result.value.answers[0]!.gaps).toHaveLength(1)
    expect(result.value.nextSteps).toEqual([{ subjectId: 'dom', reason: 'Practise events that do not bubble.' }])
    expect(result.dropped).toHaveLength(4)
  })

  it('drops code comments that claim correctness: only recorded checks decide that', () => {
    const output = valid()
    output.code[0]!.comments.push({ aspect: 'approach', note: 'This solution is correct and passes.' })
    const result = validateAssessment(output, evidence)
    if (!result.ok) throw new Error(result.error)
    expect(result.value.code[0]!.comments).toHaveLength(1)
  })

  it('rejects scores, ratings and hiring verdicts in the model’s own words', () => {
    for (const phrase of ['Strong hire.', 'I would hire this candidate.', 'Overall 7/10.', 'Score: 8', 'You passed the interview.', 'Not ready for the role.']) {
      const output = valid()
      output.overall.communication = [phrase]
      expect(validateAssessment(output, evidence), phrase).toMatchObject({ ok: false })
    }
  })

  it('does not reject because of what the candidate wrote', () => {
    const withRating = { ...evidence, discussion: [{ ...evidence.discussion[0]!, answer: `${evidence.discussion[0]!.answer} I'd rate my DOM skills 8/10.` }] }
    const output = valid()
    output.answers[0]!.misconceptions.push({ quote: "I'd rate my DOM skills 8/10", correction: 'Show evidence instead of a self-rating.' })
    expect(validateAssessment(output, withRating)).toMatchObject({ ok: true })
  })

  it('rejects malformed output and caps list lengths', () => {
    expect(validateAssessment({ answers: 'x' }, evidence)).toMatchObject({ ok: false })
    const output = valid()
    output.answers[0]!.suggestions = ['a', 'b', 'c', 'd', 'e']
    const result = validateAssessment(output, evidence)
    expect(result.ok && result.value.answers[0]!.suggestions).toHaveLength(3)
  })

  it('has a strict provider schema: every object closed, every property required', () => {
    const walk = (node: unknown): void => {
      if (!node || typeof node !== 'object') return
      const schema = node as Record<string, unknown>
      if (schema.type === 'object') {
        expect(schema.additionalProperties).toBe(false)
        expect(Object.keys(schema.properties as object).sort()).toEqual([...(schema.required as string[])].sort())
      }
      Object.values(schema).forEach(walk)
    }
    walk(ASSESSMENT_JSON_SCHEMA)
  })
})
