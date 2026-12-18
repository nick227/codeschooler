import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HintCard, HintLadder } from './HintLadder'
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
  it('renders only guided hints and offers retry on error', () => {
    const onHint = vi.fn()
    render(<HintLadder state={makeState({ hintLevel: 4, hints: [{ level: 4, message: 'Complete answer' }], hintError: 'Try again.' })} onHint={onHint} />)
    expect(screen.queryByText('Complete answer')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Try again.')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onHint).toHaveBeenCalledOnce()
    expect(screen.queryByText(/confirm|penalty|eligibility/i)).not.toBeInTheDocument()
  })

  it('keeps earlier hints and errors visible without revealing solutions', () => {
    render(<HintLadder state={makeState({ hints: [{ level: 1, message: 'Understand: Keep a running total.' }], hintLevel: 1, hintError: 'Try again.' })} onHint={vi.fn()} />)
    expect(screen.getByText('Keep a running total.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Try again.')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible()
  })

  it('highlights a hint fence in its own language', async () => {
    const { container } = render(<HintLadder state={makeState({ hints: [{ level: 3, message: 'Implement:\n\n```sql\nSELECT id FROM orders\n```' }] })} onHint={vi.fn()} />)
    expect(screen.getByRole('region', { name: 'SQL, 1 line' })).toBeInTheDocument()
    await waitFor(() => expect(container.querySelector('.tok-keyword')).toHaveTextContent('SELECT'))
  })

  it('allows project hints to reuse the shared card with clickable text rendering', () => {
    render(
      <ol>
        <HintCard
          hint={{ level: 1, message: 'Open the project file.' }}
          className="project-hint"
          renderText={(text) => <button type="button">{text}</button>}
        />
      </ol>,
    )

    expect(screen.getByRole('button', { name: 'Open the project file.' })).toBeInTheDocument()
    expect(screen.getByText(/Hint 1 · Understand/)).toBeInTheDocument()
  })
})
