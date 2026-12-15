import { describe, expect, it } from 'vitest'
import { narrationSentences } from './narrationText'

describe('narration sentences', () => {
  it('preserves inline code and whitespace while identifying sentences', () => {
    const text = 'Use `items.length` to count items.  Check `foo?.bar` next.'
    expect(narrationSentences(text)).toEqual(['Use `items.length` to count items.  ', 'Check `foo?.bar` next.'])
    expect(narrationSentences(text).join('')).toBe(text)
  })
  it('handles a single sentence and empty prose', () => {
    expect(narrationSentences('Read this.')).toEqual(['Read this.'])
    expect(narrationSentences('   ')).toEqual([])
  })
  it('does not split double-backtick code containing punctuation', () => {
    const text = 'Use ``a?.b`` here. Try again!'
    expect(narrationSentences(text)).toEqual(['Use ``a?.b`` here. ', 'Try again!'])
  })
})
