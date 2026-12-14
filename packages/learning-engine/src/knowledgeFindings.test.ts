import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { QuestionSchema, QuestionOptionSchema, type QuizSet } from '@code-trainer/content-schema'
import { runKnowledgeQuestionGate } from './knowledgeFindings'
import { loadAndValidateCatalog } from './validate'

const EXPLANATION = 'The callback runs once for each element, and map collects every return value into a brand new array of equal length.'

function question(overrides: Record<string, unknown> = {}) {
  return QuestionSchema.parse({
    id: 'fixture-001', revision: 1, skills: ['javascript.arrays'], type: 'multiple-choice', prompt: 'What does map return?',
    options: [{ id: 'a', label: 'A new array' }, { id: 'b', label: 'The same array' }, { id: 'c', label: 'A number' }],
    answer: { correctOptionIds: ['a'], explanation: EXPLANATION },
    ...overrides,
  })
}

function quiz(questions: ReturnType<typeof question>[], id = 'fixture-quiz'): QuizSet {
  return { id, revision: 1, category: 'javascript', title: 'Fixture', description: 'Fixture', mode: 'practice', purpose: 'knowledge', questions }
}

function requirements(quizSets: QuizSet[]) {
  return runKnowledgeQuestionGate(quizSets).map((finding) => finding.requirement)
}

describe('Knowledge question gate', () => {
  it('passes the authored Knowledge catalog', () => {
    const { catalog } = loadAndValidateCatalog()
    assert.deepEqual(runKnowledgeQuestionGate(catalog.quizSets), [])
  })

  it('rejects an option whose label was cut off by an unquoted YAML comma', () => {
    assert.equal(QuestionOptionSchema.safeParse({ id: 'rev', label: 'Finds mid', 'reverses second half': null }).success, false)
  })

  it('flags a true-false prompt written as a question', () => {
    const found = requirements([quiz([question({ type: 'true-false', prompt: 'Which value is falsy?', options: undefined, answer: { value: true, explanation: EXPLANATION } })])])
    assert.ok(found.some((text) => text.includes('true-false prompt is a statement')))
  })

  it('flags explanations that are too short or only restate the answer', () => {
    assert.ok(requirements([quiz([question({ answer: { correctOptionIds: ['a'], explanation: 'map returns a new array.' } })])]).some((text) => text.includes('at least 15 words')))
    const restated = question({
      options: [{ id: 'a', label: 'A new array of every callback return value, same length as the input array, never the original' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }],
      answer: { correctOptionIds: ['a'], explanation: 'A new array of every callback return value, same length as the input array, never the original array.' },
    })
    assert.ok(requirements([quiz([restated])]).some((text) => text.includes('beyond restating')))
  })

  it('requires code for predict-output, three options, and one correct option', () => {
    const found = requirements([quiz([question({ type: 'predict-output', options: [{ id: 'a', label: '1' }, { id: 'b', label: '2' }], answer: { correctOptionIds: ['a', 'b'], explanation: EXPLANATION } })])])
    assert.ok(found.some((text) => text.includes('code field')))
    assert.ok(found.some((text) => text.includes('at least three options')))
    assert.ok(found.some((text) => text.includes('exactly one correct option')))
  })

  it('flags repeated questions across sets', () => {
    const found = requirements([quiz([question()], 'one'), quiz([question({ id: 'fixture-002' })], 'two')])
    assert.ok(found.some((text) => text.includes('not repeated')))
  })

  it('flags a set whose answers always sit in the same position', () => {
    const set = quiz([1, 2, 3].map((n) => question({ id: `q-${n}`, prompt: `Question ${n}?` })))
    assert.ok(requirements([set]).some((text) => text.includes('same position')))
  })

  it('flags a catalog where true is almost always the answer', () => {
    const statements = Array.from({ length: 10 }, (_, n) => question({ id: `tf-${n}`, type: 'true-false', prompt: `Statement ${n}.`, options: undefined, answer: { value: n !== 0, explanation: EXPLANATION } }))
    assert.ok(requirements([quiz(statements)]).some((text) => text.includes('true-false answers')))
  })

  it('flags a correct option far longer than every distractor', () => {
    const giveaway = question({ options: [{ id: 'a', label: 'A new array holding each callback return value, same length as the input' }, { id: 'b', label: 'The input' }, { id: 'c', label: 'A number' }] })
    assert.ok(requirements([quiz([giveaway])]).some((text) => text.includes('conspicuously longer')))
  })
})
