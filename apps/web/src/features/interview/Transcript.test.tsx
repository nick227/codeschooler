import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ConversationEntry } from '@code-trainer/interview-engine'
import { itemsWithCode, Transcript } from './InterviewRoomPage'

const at = '2026-12-13T10:00:00.000Z'

describe('Transcript', () => {
  it('points at the code on screen instead of repeating it', () => {
    const entries: ConversationEntry[] = [
      { speaker: 'interviewer', kind: 'question', text: 'What does this print?', itemId: 'knowledge:functions-return-001', at },
      { speaker: 'interviewer', kind: 'question', text: 'What does `typeof null` return?', itemId: 'iq-typeof', at },
      { speaker: 'interviewer', kind: 'question', text: 'Why does `this` change here?', itemId: 'iq-this', at },
    ]
    const { container } = render(<Transcript entries={entries} interviewerName="Sam" codeItemIds={itemsWithCode([{ id: 'knowledge:functions-return-001', code: { language: 'javascript', source: 'x()' } }, { id: 'iq-typeof' }, { id: 'iq-this', code: { language: 'javascript', source: 'obj.method()' } }])} />)
    expect(container.querySelectorAll('.code-reference')).toHaveLength(2)
    expect(screen.getByText('this').closest('li')).toHaveTextContent('code on screen')
    expect(screen.getByText('What does this print?').closest('li')).toHaveTextContent('code on screen')
    expect(screen.getByText('typeof null').closest('li')).not.toHaveTextContent('code on screen')
  })

  it('keeps an older transcript with an inline program readable and conversational', () => {
    const entries: ConversationEntry[] = [
      { speaker: 'interviewer', kind: 'question', text: 'What does this print? `function add(a, b) { return a + b; } console.log(add(2, 3));`', itemId: 'knowledge:functions-return-001', at },
    ]
    entries.push({ speaker: 'candidate', kind: 'answer', text: 'let timer; return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms) }', itemId: 'iq-fe-review-debounce', at })
    const { container } = render(<Transcript entries={entries} interviewerName="Sam" codeItemIds={new Set(['knowledge:functions-return-001'])} />)
    expect(container.querySelector('li')).toHaveTextContent('What does this print? code on screen')
    // The old debounce answer was a bare program (the option label before it became a fenced block).
    expect(container.querySelectorAll('li')[1]).toHaveTextContent(/^Youcode on screen$/)
    expect(container.querySelectorAll('.code-reference')).toHaveLength(2)
    expect(container.querySelector('.code-block')).toBeNull()
  })

  it('omits repeated speaker labels on consecutive messages and respects scrolled-up reading position', () => {
    const initial: ConversationEntry[] = [
      { speaker: 'interviewer', kind: 'intro', text: 'Welcome.', at },
      { speaker: 'interviewer', kind: 'question', text: 'First question?', at },
    ]
    const { container, rerender } = render(
      <div data-testid="stream" style={{ height: '300px', overflowY: 'auto' }}>
        <Transcript entries={initial} interviewerName="Sam" />
      </div>,
    )
    expect(container.querySelectorAll('.interview-transcript__speaker')).toHaveLength(1)

    const stream = screen.getByTestId('stream')
    Object.defineProperty(stream, 'scrollHeight', { value: 1000, configurable: true })
    Object.defineProperty(stream, 'clientHeight', { value: 300, configurable: true })
    stream.scrollTop = 100
    fireEvent.scroll(stream)

    rerender(
      <div data-testid="stream" style={{ height: '300px', overflowY: 'auto' }}>
        <Transcript entries={[...initial, { speaker: 'candidate', kind: 'answer', text: 'My answer', at }]} interviewerName="Sam" />
      </div>,
    )
    expect(stream.scrollTop).toBe(100)

    stream.scrollTop = 680
    fireEvent.scroll(stream)
    rerender(
      <div data-testid="stream" style={{ height: '300px', overflowY: 'auto' }}>
        <Transcript entries={[...initial, { speaker: 'candidate', kind: 'answer', text: 'My answer', at }, { speaker: 'interviewer', kind: 'acknowledgement', text: 'Got it.', at }]} interviewerName="Sam" />
      </div>,
    )
    expect(stream.scrollTop).toBe(1000)
  })

  it('hides operational events and historical coding submission logs while keeping speaker deduplication', () => {
    const entries: ConversationEntry[] = [
      { speaker: 'interviewer', kind: 'question', text: 'Implement uniq.', itemId: 'c1', at },
      { speaker: 'event', kind: 'activity', text: 'Ran the code: 2 of 2 checks pass.', itemId: 'c1', at },
      { speaker: 'candidate', kind: 'answer', text: 'Submitted code (8 lines).', itemId: 'c1', at },
      { speaker: 'interviewer', kind: 'acknowledgement', text: 'Okay, noted.', itemId: 'c1', at },
      { speaker: 'event', kind: 'ended', text: 'The candidate ended the interview early.', at },
    ]
    const { container } = render(<Transcript entries={entries} interviewerName="Sam" />)
    expect(container).toHaveTextContent('Implement uniq.')
    expect(container).toHaveTextContent('Okay, noted.')
    expect(container).not.toHaveTextContent('Ran the code')
    expect(container).not.toHaveTextContent('Submitted code')
    expect(container).not.toHaveTextContent('ended the interview early')
    expect(container.querySelectorAll('.interview-transcript__speaker')).toHaveLength(1)
  })
})
