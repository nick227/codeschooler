import { describe, expect, it } from 'vitest'
import { matchFactualAnswer, normalizeFactual } from '../factual'

const answer = (accepted: string[], match = {}, incorrect: Array<{ value: string; feedback?: string }> = []) => ({ accepted, incorrect, match })

describe('factual answers (docs/27 §3.2)', () => {
  it('trims, collapses whitespace and ignores case by default', () => {
    expect(matchFactualAnswer('  Cache-Control ', answer(['cache-control']))).toMatchObject({ outcome: 'correct' })
    expect(matchFactualAnswer('o(log   n)', answer(['O(log n)']))).toMatchObject({ outcome: 'correct' })
  })

  it('keeps case for code when the item says so', () => {
    const constKeyword = answer(['const'], { case: 'sensitive' })
    expect(matchFactualAnswer('const', constKeyword).outcome).toBe('correct')
    expect(matchFactualAnswer('Const', constKeyword).outcome).toBe('unrecognized')
    expect(matchFactualAnswer('JSON.parse', answer(['JSON.parse'], { case: 'sensitive' })).outcome).toBe('correct')
    expect(matchFactualAnswer('json.parse', answer(['JSON.parse'], { case: 'sensitive' })).outcome).toBe('unrecognized')
  })

  it('strips surrounding quotes, backticks and one final full stop only', () => {
    const item = answer(['const'], { case: 'sensitive' })
    for (const text of ['"const"', "'const'", '`const`', '“const”', 'const.', '`const`.']) {
      expect(matchFactualAnswer(text, item).outcome, text).toBe('correct')
    }
    expect(normalizeFactual('a.b')).toBe('a.b')
    expect(normalizeFactual('...')).toBe('...')
    expect(normalizeFactual('arr[0].')).toBe('arr[0]')
  })

  it('preserves meaningful programming punctuation', () => {
    const strict = answer(['==='])
    expect(matchFactualAnswer('===', strict).outcome).toBe('correct')
    expect(matchFactualAnswer('==', strict).outcome).toBe('unrecognized')
    expect(matchFactualAnswer('?.', answer(['?.'])).outcome).toBe('correct')
    expect(matchFactualAnswer('.', answer(['?.'])).outcome).toBe('unrecognized')
    expect(normalizeFactual('=>')).toBe('=>')
  })

  it('strips articles and sentence wrappers only when the item allows them', () => {
    expect(matchFactualAnswer('the HAVING clause', answer(['HAVING clause'])).outcome).toBe('unrecognized')
    expect(matchFactualAnswer('the HAVING clause', answer(['HAVING clause'], { articles: true })).outcome).toBe('correct')
    const wrapped = answer(['const'], { case: 'sensitive', wrappers: ['it is', 'the answer is'] })
    expect(matchFactualAnswer('The answer is "const".', wrapped).outcome).toBe('correct')
    expect(matchFactualAnswer('It is const', wrapped).outcome).toBe('correct')
    expect(matchFactualAnswer('I think it is const', wrapped).outcome).toBe('unrecognized')
  })

  it('compares numbers only when numeric matching is on', () => {
    expect(matchFactualAnswer('201.0', answer(['201'])).outcome).toBe('unrecognized')
    expect(matchFactualAnswer('201.0', answer(['201'], { numeric: true })).outcome).toBe('correct')
    expect(matchFactualAnswer('2.01e2', answer(['201'], { numeric: true })).outcome).toBe('correct')
    expect(matchFactualAnswer('-1', answer(['-1'], { numeric: true })).outcome).toBe('correct')
    expect(matchFactualAnswer('1', answer(['-1'], { numeric: true })).outcome).toBe('unrecognized')
  })

  it('separates known wrong answers from unrecognized ones', () => {
    const created = answer(['201', '201 Created'], { numeric: true }, [{ value: '200', feedback: '200 means OK.' }])
    expect(matchFactualAnswer('201 created', created)).toMatchObject({ outcome: 'correct', matched: '201 Created' })
    expect(matchFactualAnswer('200', created)).toEqual({ outcome: 'incorrect', matched: '200', feedback: '200 means OK.' })
    expect(matchFactualAnswer('two hundred and one', created)).toEqual({ outcome: 'unrecognized' })
    expect(matchFactualAnswer('   ', created)).toEqual({ outcome: 'unrecognized' })
  })

  it('does no fuzzy matching', () => {
    expect(matchFactualAnswer('filtr', answer(['filter'])).outcome).toBe('unrecognized')
    expect(matchFactualAnswer('filter method', answer(['filter'])).outcome).toBe('unrecognized')
  })
})
