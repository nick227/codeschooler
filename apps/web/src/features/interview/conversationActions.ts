import type { ConversationEntry } from '@code-trainer/interview-engine'
import type { InterviewItemData } from '@code-trainer/sdk'

export type ConversationalAction = 'repeat' | 'clarify' | 'example' | 'constraints' | 'hint'

const BEHAVIORAL_SUBJECTS = new Set(['behavioral', 'introductions', 'experience'])
const CODING_SUBMISSION_RE = /^Submitted code \(\d+ lines?\)\.$/

/**
 * Filter operational event noise and historical code-submission log lines from
 * the visible conversation while keeping stored session transcripts intact.
 */
export function visibleConversationEntries(entries: readonly ConversationEntry[]): ConversationEntry[] {
  return entries.filter((entry) => {
    if (entry.speaker === 'event') return false
    if (entry.speaker === 'candidate' && entry.kind === 'answer' && CODING_SUBMISSION_RE.test(entry.text)) return false
    return true
  })
}

type ActionableItem = Pick<InterviewItemData, 'format' | 'kind' | 'code' | 'subjects' | 'interviewer' | 'clarifications' | 'hintCount'>

function baseActionsFor(item: ActionableItem): ConversationalAction[] {
  if (item.format === 'coding') return ['clarify', 'example', 'constraints', 'hint']
  if (item.format === 'design') return ['clarify', 'constraints', 'hint']
  if (item.format === 'factual') return ['repeat', 'clarify', 'hint']
  if (item.format === 'short-response') {
    const behavioral = item.subjects.some((subject) => BEHAVIORAL_SUBJECTS.has(subject))
    return behavioral ? ['repeat', 'clarify'] : ['repeat', 'clarify', 'hint']
  }
  const codeReading = Boolean(item.code) || item.kind === 'interpretation' || item.kind === 'code-review'
  return codeReading ? ['clarify', 'hint'] : ['repeat', 'clarify']
}

/**
 * Contextual conversational actions for the current interview item.
 * Only actions with meaningful authored assistance are offered.
 */
export function conversationalActionsFor(
  item: ActionableItem,
  options: { hintsAllowed: boolean; phase: 'asking' | 'evaluating' | 'answered' },
): ConversationalAction[] {
  return baseActionsFor(item).filter((action) => {
    switch (action) {
      case 'repeat':
        return Boolean(item.interviewer?.trim())
      case 'clarify':
        return Boolean(item.clarifications?.clarify?.trim())
      case 'example':
        return Boolean(item.clarifications?.example?.trim())
      case 'constraints':
        return Boolean(item.clarifications?.constraints?.trim())
      case 'hint':
        return options.phase === 'asking' && options.hintsAllowed && item.hintCount > 0
    }
  })
}
