import { describe, expect, it } from 'vitest'
import type { ConversationEntry } from '@code-trainer/interview-engine'
import { conversationalActionsFor, visibleConversationEntries } from './conversationActions'

const clarifications = {
  clarify: 'Clarification.',
  example: 'Example.',
  constraints: 'Constraints.',
}

const baseItem = {
  interviewer: 'Question?',
  clarifications,
  hintCount: 2,
  subjects: ['javascript-core'],
}

describe('conversationalActionsFor', () => {
  it('selects contextual actions by question format', () => {
    expect(conversationalActionsFor({ ...baseItem, format: 'short-response', subjects: ['behavioral'] }, { hintsAllowed: true, phase: 'asking' }))
      .toEqual(['repeat', 'clarify'])
    expect(conversationalActionsFor({ ...baseItem, format: 'short-response', subjects: ['architecture'] }, { hintsAllowed: true, phase: 'asking' }))
      .toEqual(['repeat', 'clarify', 'hint'])
    expect(conversationalActionsFor({ ...baseItem, format: 'factual' }, { hintsAllowed: true, phase: 'asking' }))
      .toEqual(['repeat', 'clarify', 'hint'])
    expect(conversationalActionsFor({ ...baseItem, format: 'choice', kind: 'concept' }, { hintsAllowed: true, phase: 'asking' }))
      .toEqual(['repeat', 'clarify'])
    expect(conversationalActionsFor({ ...baseItem, format: 'choice', kind: 'code-review', code: { language: 'javascript', source: 'x()' } }, { hintsAllowed: true, phase: 'asking' }))
      .toEqual(['clarify', 'hint'])
    expect(conversationalActionsFor({ ...baseItem, format: 'coding' }, { hintsAllowed: true, phase: 'asking' }))
      .toEqual(['clarify', 'example', 'constraints', 'hint'])
    expect(conversationalActionsFor({ ...baseItem, format: 'design' }, { hintsAllowed: true, phase: 'asking' }))
      .toEqual(['clarify', 'constraints', 'hint'])
  })

  it('hides hint when hints are disabled, exhausted at 0, or no longer asking, and omits blank clarifications', () => {
    expect(conversationalActionsFor({ ...baseItem, format: 'coding' }, { hintsAllowed: false, phase: 'asking' }))
      .toEqual(['clarify', 'example', 'constraints'])
    expect(conversationalActionsFor({ ...baseItem, format: 'coding', hintCount: 0 }, { hintsAllowed: true, phase: 'asking' }))
      .toEqual(['clarify', 'example', 'constraints'])
    expect(conversationalActionsFor({ ...baseItem, format: 'coding' }, { hintsAllowed: true, phase: 'answered' }))
      .toEqual(['clarify', 'example', 'constraints'])
    expect(conversationalActionsFor({ ...baseItem, format: 'coding', clarifications: { clarify: 'Yes.', example: ' ', constraints: '' } }, { hintsAllowed: true, phase: 'asking' }))
      .toEqual(['clarify', 'hint'])
  })
})

describe('visibleConversationEntries', () => {
  it('filters operational events and historical coding submission logs without mutating the source array', () => {
    const at = '2026-12-14T10:00:00.000Z'
    const entries: ConversationEntry[] = [
      { speaker: 'interviewer', kind: 'question', text: 'Implement uniq.', itemId: 'c1', at },
      { speaker: 'event', kind: 'activity', text: 'Ran the code: 2 of 2 checks pass.', itemId: 'c1', at },
      { speaker: 'candidate', kind: 'answer', text: 'Submitted code (8 lines).', itemId: 'c1', at },
      { speaker: 'interviewer', kind: 'acknowledgement', text: 'Okay, noted.', itemId: 'c1', at },
      { speaker: 'event', kind: 'ended', text: 'The candidate ended the interview early.', at },
    ]
    expect(visibleConversationEntries(entries)).toEqual([
      entries[0],
      entries[3],
    ])
    expect(entries).toHaveLength(5)
  })
})
