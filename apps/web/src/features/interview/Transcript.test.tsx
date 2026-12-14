import { render, screen } from '@testing-library/react'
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
})
