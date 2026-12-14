import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { RichText } from './RichText'

afterEach(() => {
  cleanup()
})

describe('Interview RichText', () => {
  it('renders fenced code blocks and double-backtick template literals without stray backticks or info strings', () => {
    const { container } = render(
      <RichText
        text={[
          'Compare using `` `Seat ${row}` `` before returning.',
          '',
          '```js',
          'function solve(row) {',
          '  return `Seat ${row}`',
          '}',
          '```',
        ].join('\n')}
      />,
    )

    expect(container.textContent).not.toContain('``')
    expect(screen.getByText('`Seat ${row}`').tagName).toBe('CODE')
    const pre = container.querySelector('pre.interview-code-block')
    expect(pre).not.toBeNull()
    expect(pre?.textContent).toContain('function solve(row)')
    expect(pre?.textContent).not.toMatch(/^js\b/)
  })
})
