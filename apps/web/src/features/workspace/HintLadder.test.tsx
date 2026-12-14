import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HintLadder } from './HintLadder'
import type { WorkspaceViewState } from './workspace.types'

afterEach(() => {
  cleanup()
})

function makeState(overrides: Partial<WorkspaceViewState> = {}): WorkspaceViewState {
  return {
    phase: 'editing',
    source: '',
    sourceVersion: 0,
    parseResult: { valid: true },
    observation: { state: 'empty', runnable: false },
    outcomes: [],
    evaluation: { status: 'idle', seq: 0 },
    runtime: { visible: false, status: 'idle' },
    hintLevel: 0,
    hintsUsed: 0,
    hints: [],
    hintPending: false,
    saveStatus: 'idle',
    ...overrides,
  }
}

describe('HintLadder', () => {
  it('renders empty state with Show first hint button', () => {
    const onHint = vi.fn()
    render(<HintLadder state={makeState()} onHint={onHint} onReveal={vi.fn()} />)

    expect(screen.getByText(/Hints build step by step/i)).toBeInTheDocument()
    const button = screen.getByRole('button', { name: 'Show first hint' })
    fireEvent.click(button)
    expect(onHint).toHaveBeenCalledTimes(1)
  })

  it('appends hints 1 through 4 so all earlier hints stay visible and formatted', () => {
    const hints = [
      { level: 1, message: 'Understand: Arrays start at index `0`, so `items[0]` reads the first entry.' },
      { level: 2, message: 'Approach: Use bracket notation with `items.length - 1` for the tail.' },
      { level: 3, message: 'Implement: Return `[items[0], items[items.length - 1]]`.' },
      {
        level: 4,
        message: [
          'Solution: Reading index `0` and `items.length - 1` grabs both ends in constant time.',
          '',
          '```js',
          'function ends(items) {',
          '  return [items[0], items[items.length - 1]]',
          '}',
          '```',
        ].join('\n'),
      },
    ]

    const { rerender } = render(
      <HintLadder
        state={makeState({ hintLevel: 1, hintsUsed: 1, hints: hints.slice(0, 1) })}
        onHint={vi.fn()}
        onReveal={vi.fn()}
      />,
    )
    expect(screen.getByText('Hint 1 · Understand')).toBeInTheDocument()
    expect(screen.getByText(/Arrays start at index/)).toBeInTheDocument()
    expect(screen.queryByText(/^Understand:/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next hint' })).toBeInTheDocument()

    rerender(
      <HintLadder
        state={makeState({ hintLevel: 2, hintsUsed: 2, hints: hints.slice(0, 2) })}
        onHint={vi.fn()}
        onReveal={vi.fn()}
      />,
    )
    expect(screen.getByText('Hint 1 · Understand')).toBeInTheDocument()
    expect(screen.getByText('Hint 2 · Approach')).toBeInTheDocument()
    expect(screen.getByText(/Arrays start at index/)).toBeInTheDocument()
    expect(screen.getByText(/Use bracket notation/)).toBeInTheDocument()
    expect(screen.queryByText(/^Approach:/)).not.toBeInTheDocument()

    rerender(
      <HintLadder
        state={makeState({ hintLevel: 3, hintsUsed: 3, hints: hints.slice(0, 3) })}
        onHint={vi.fn()}
        onReveal={vi.fn()}
      />,
    )
    expect(screen.getByText('Hint 3 · Implement')).toBeInTheDocument()
    expect(screen.queryByText(/^Implement:/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Next hint' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show worked solution' })).toBeInTheDocument()

    rerender(
      <HintLadder
        state={makeState({ hintLevel: 4, hintsUsed: 4, hints })}
        onHint={vi.fn()}
        onReveal={vi.fn()}
      />,
    )
    expect(screen.getByText('Hint 1 · Understand')).toBeInTheDocument()
    expect(screen.getByText('Hint 2 · Approach')).toBeInTheDocument()
    expect(screen.getByText('Hint 3 · Implement')).toBeInTheDocument()
    expect(screen.getByText('Worked solution')).toBeInTheDocument()
    expect(screen.getByText(/grabs both ends in constant time/)).toBeInTheDocument()
    expect(screen.queryByText(/^Solution:/)).not.toBeInTheDocument()

    // The shared CodeBlock: captioned, numbered, highlighted, scrollable.
    const block = screen.getByRole('region', { name: 'JavaScript, 3 lines' })
    expect(block).toHaveTextContent('function ends(items)')
    expect(block.querySelector('.tok-keyword')).toHaveTextContent('function')
    expect(block.closest('.hint-code-block')).not.toBeNull()
    expect(screen.getByText('items[0]')).toHaveClass('inline-code')

    expect(screen.queryByRole('button', { name: 'Show worked solution' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show the answer' })).not.toBeInTheDocument()
  })

  it('requires inline confirmation before revealing the worked solution', () => {
    const onReveal = vi.fn()
    render(
      <HintLadder
        state={makeState({
          hintLevel: 3,
          hintsUsed: 3,
          hints: [
            { level: 1, message: 'First concept explanation.' },
            { level: 2, message: 'Second approach explanation.' },
            { level: 3, message: 'Third implementation blueprint.' },
          ],
        })}
        onHint={vi.fn()}
        onReveal={onReveal}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Show worked solution' }))
    expect(screen.getByRole('region', { name: 'Confirm worked solution reveal' })).toBeInTheDocument()
    expect(screen.getByText(/ends eligibility for a no-solution award/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Not yet' }))
    expect(onReveal).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Show worked solution' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Show worked solution' }))
    fireEvent.click(screen.getByRole('button', { name: 'Show solution' }))
    expect(onReveal).toHaveBeenCalledTimes(1)
  })

  it('keeps previously revealed hints visible when an error occurs', () => {
    render(
      <HintLadder
        state={makeState({
          hintLevel: 1,
          hintsUsed: 1,
          hints: [{ level: 1, message: 'First hint remains visible.' }],
          hintError: 'Could not load the next hint right now. Try again in a moment.',
        })}
        onHint={vi.fn()}
        onReveal={vi.fn()}
      />,
    )

    expect(screen.getByText('First hint remains visible.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the next hint right now.')
  })

  it('preserves revealed hints on completion and hides action buttons', () => {
    const { rerender } = render(
      <HintLadder
        state={makeState({
          phase: 'complete',
          hintLevel: 2,
          hintsUsed: 2,
          hints: [
            { level: 1, message: 'Concept hint.' },
            { level: 2, message: 'Approach hint.' },
          ],
        })}
        onHint={vi.fn()}
        onReveal={vi.fn()}
      />,
    )

    expect(screen.getByText('Concept hint.')).toBeInTheDocument()
    expect(screen.getByText('Approach hint.')).toBeInTheDocument()
    expect(screen.getByText('Activity complete — no further hints needed.')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()

    rerender(
      <HintLadder
        state={makeState({ phase: 'complete', hintLevel: 0, hintsUsed: 0, hints: [] })}
        onHint={vi.fn()}
        onReveal={vi.fn()}
      />,
    )
    expect(screen.getByText('Activity complete — you solved this without hints.')).toBeInTheDocument()
  })

  it('reflows wrapped prose paragraphs while preserving line breaks in numbered steps', () => {
    render(
      <HintLadder
        state={makeState({
          hintLevel: 4,
          hintsUsed: 2,
          hints: [
            {
              level: 3,
              message: '1. Initialize `let total = 0`.\n2. Loop over `nums` and add each value.',
            },
            {
              level: 4,
              message: [
                'Wrapping `Hello` in quotes creates a string literal',
                'instead of an identifier.',
                '',
                '```js',
                'console.log("Hello")',
                '```',
              ].join('\n'),
            },
          ],
        })}
        onHint={vi.fn()}
        onReveal={vi.fn()}
      />,
    )

    expect(
      screen.getByText(
        (_content, node) =>
          node?.classList.contains('hint-card__text') === true &&
          node.textContent === 'Wrapping Hello in quotes creates a string literal instead of an identifier.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        (_content, node) =>
          node?.classList.contains('hint-card__text') === true &&
          node.textContent === '1. Initialize let total = 0.\n2. Loop over nums and add each value.',
      ),
    ).toBeInTheDocument()
  })

  it('preserves explanation prose after Solution — or Worked solution prefixes and handles unclosed fences', () => {
    render(
      <HintLadder
        state={makeState({
          hintLevel: 4,
          hintsUsed: 2,
          hints: [
            {
              level: 3,
              message: 'Worked solution uses linear scan.\n\n```js\nconst unclosed = true',
            },
            {
              level: 4,
              message: 'Solution — `let` allows reassignment on each loop pass:\n\n```js\nlet counter = 0;\n```',
            },
          ],
        })}
        onHint={vi.fn()}
        onReveal={vi.fn()}
      />,
    )

    expect(screen.getByText(/allows reassignment on each loop pass/)).toBeInTheDocument()
    expect(screen.queryByText(/^Solution/)).not.toBeInTheDocument()
    expect(screen.getByText(/Worked solution uses linear scan\./)).toBeInTheDocument()
  })

  it('highlights a hint fence in its own language', async () => {
    const { container } = render(
      <HintLadder
        state={makeState({ hintLevel: 3, hintsUsed: 3, hints: [{ level: 3, message: 'Implement:\n\n```sql\nSELECT id FROM orders\n```' }] })}
        onHint={vi.fn()}
        onReveal={vi.fn()}
      />,
    )
    expect(screen.getByRole('region', { name: 'SQL, 1 line' })).toBeInTheDocument()
    await waitFor(() => expect(container.querySelector('.hint-code-block .tok-keyword')).toHaveTextContent('SELECT'))
  })

  it('hides hintError alert once the activity is complete', () => {
    render(
      <HintLadder
        state={makeState({
          phase: 'complete',
          hintError: 'Could not load the next hint right now. Try again in a moment.',
        })}
        onHint={vi.fn()}
        onReveal={vi.fn()}
      />,
    )

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
