import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { parseInstructionBlocks, ProblemStatement } from './ProblemStatement'

describe('parseInstructionBlocks', () => {
  it('folds hard-wrapped lines inside a prose paragraph and preserves paragraph breaks', () => {
    const blocks = parseInstructionBlocks(
      'Given an m x n matrix,\nreturn its transpose.\n\nDo not mutate the input.',
    )
    expect(blocks).toEqual([
      { kind: 'paragraph', text: 'Given an m x n matrix, return its transpose.' },
      { kind: 'paragraph', text: 'Do not mutate the input.' },
    ])
  })

  it('parses subheadings, unordered lists, ordered lists, and fenced code blocks', () => {
    const blocks = parseInstructionBlocks([
      'Rules:',
      '- Open brackets must match',
      '- Order must be valid',
      '',
      'Steps:',
      '1. Read the first element',
      '2. Return the result',
      '',
      '```js',
      'const x = 1',
      '```',
    ].join('\n'))

    expect(blocks).toEqual([
      { kind: 'subheading', text: 'Rules:' },
      { kind: 'list', ordered: false, items: ['Open brackets must match', 'Order must be valid'] },
      { kind: 'subheading', text: 'Steps:' },
      { kind: 'list', ordered: true, items: ['Read the first element', 'Return the result'] },
      { kind: 'code', text: '```js\nconst x = 1\n```' },
    ])
  })
})

describe('ProblemStatement', () => {
  it('renders formatted prose with inline code chips and compact input/output examples', () => {
    const { container } = render(
      <ProblemStatement
        instruction={'Return `true` when valid.\n\nRules:\n- Match `()`\n- Match `[]`'}
        examples={[
          { input: 's = "()"', output: 'true', explanation: 'Contains one valid `()` pair.' },
          { input: 's = "(]"', output: 'false' },
        ]}
      />,
    )

    expect(container.querySelectorAll('.problem-paragraph')).toHaveLength(1)
    expect(container.querySelector('.problem-subheading')!.textContent).toBe('Rules:')
    expect(container.querySelectorAll('.problem-list li')).toHaveLength(2)
    expect([...container.querySelectorAll('code.inline-code')].map((el) => el.textContent)).toEqual([
      'true',
      '()',
      '[]',
      '()',
    ])
    expect(screen.getByText('Example 1')).toBeInTheDocument()
    expect(screen.getByText('Example 2')).toBeInTheDocument()
    expect(screen.getByText('s = "()"')).toBeInTheDocument()
    expect(screen.getByText('false')).toBeInTheDocument()
    expect(container.querySelector('.problem-example__code')).toBeInTheDocument()
  })

  it('renders non-input examples with an Expected label and multi-line preformatted values', () => {
    const { container } = render(
      <ProblemStatement
        instruction="Use `console.log` to print `Hello`."
        examples={[
          { label: 'Expected console output', output: 'Hello' },
          { label: 'Multi-line', input: 'line1\nline2', output: 'ok' },
        ]}
      />,
    )

    expect(screen.getByText('Expected console output')).toBeInTheDocument()
    expect(screen.getByText('Expected')).toBeInTheDocument()
    expect(container.querySelector('pre.problem-example__pre')!.textContent).toBe('line1\nline2')
  })

  it('uses CodeBlock for fenced code inside instructions', () => {
    const { container } = render(
      <ProblemStatement
        instruction={'Use this starter shape:\n\n```js\nfunction demo() {\n  return 1\n}\n```'}
      />,
    )

    expect(container.querySelector('.code-block')).toBeInTheDocument()
  })
})
