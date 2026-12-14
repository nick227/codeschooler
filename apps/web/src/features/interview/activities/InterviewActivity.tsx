import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { AnswerLike, CandidateRequest } from '@code-trainer/interview-engine'
import type { InterviewEvaluation, InterviewItemData } from '@code-trainer/sdk'
import type { SubmitError } from '../useInterviewRoom'
import { ChoiceQuestion, isQuestionAnswered } from './ChoiceQuestion'
import { CodingActivity } from './CodingActivity'
import { ResponseActivity } from './ResponseActivity'
import { FactualActivity } from './FactualActivity'
import { CodeBlock, RichText } from '../../../components/code'
import { CoachFeedback } from './CoachFeedback'

const KIND_LABEL = { concept: 'Question', interpretation: 'Code interpretation', 'code-review': 'Code review' } as const
const FORMAT_LABEL = { choice: 'Question', factual: 'Quick question', coding: 'Live coding', 'short-response': 'Discussion', design: 'System design' } as const

export function itemLabel(item: Pick<InterviewItemData, 'format' | 'kind'>) {
  return item.format === 'choice' ? KIND_LABEL[item.kind ?? 'concept'] : FORMAT_LABEL[item.format]
}

function initialValue(item: InterviewItemData): string[] {
  return item.question?.type === 'ordering' ? (item.question.items ?? []).map((entry) => entry.id) : []
}

/**
 * The context-sensitive activity area: renders the current item by format and
 * the controls (ask, hint, skip, Submit / Next), which the room anchors in its
 * control bar. It reports a ready answer to the room; it never evaluates
 * anything itself.
 */
export function InterviewActivity({ sessionId, item, phase, busy, guided, evaluation, isLast, hintsAllowed, hintsUsed, voiceInput, onRequest, onHint, onSkip, onSubmit, onNext, onActivity, onInterviewerLine, submitError, onClearSubmitError, controlBar }: {
  sessionId: string
  item: InterviewItemData
  phase: 'asking' | 'evaluating' | 'answered'
  busy: boolean
  guided: boolean
  evaluation?: InterviewEvaluation
  isLast: boolean
  hintsAllowed: boolean
  hintsUsed: number
  voiceInput?: (onText: (text: string) => void, current: string) => ReactNode
  onRequest: (request: CandidateRequest) => void
  onHint: () => void
  onSkip: () => void
  onSubmit: (answer: AnswerLike) => void
  onNext: () => void
  onActivity: (text: string) => void
  onInterviewerLine: (text: string) => void
  submitError?: SubmitError
  onClearSubmitError?: () => void
  /** The room's anchored control bar; the actions render inline without it. */
  controlBar?: HTMLElement | null
}) {
  const [selected, setSelected] = useState<string[]>(() => initialValue(item))
  const [text, setText] = useState('')
  const [source, setSource] = useState('')
  const [stage, setStage] = useState(0)
  const [stageSelections, setStageSelections] = useState<string[][]>([])
  const [inputMode, setInputMode] = useState<'text' | 'voice'>('text')
  const draftInitializedRef = useRef(false)
  useEffect(() => {
    draftInitializedRef.current = false
    setSelected(initialValue(item))
    setText('')
    setStage(0)
    setStageSelections([])
    setInputMode('text')
  }, [item])

  const asking = phase === 'asking'
  const disabled = !asking || busy
  const stages = item.stages ?? []
  const inWrapUp = item.format === 'design' && stage >= stages.length

  const answer = (): AnswerLike | undefined => {
    if (item.format === 'choice') return item.question && isQuestionAnswered(item.question, selected) ? { selected } : undefined
    if (item.format === 'coding') return source.trim() ? { source } : undefined
    if (item.format === 'short-response' || item.format === 'factual') return text.trim() ? { text: text.trim(), inputMode } : undefined
    return inWrapUp && text.trim() ? { stageSelections, text: text.trim(), inputMode } : undefined
  }
  const ready = answer()
  const submit = () => { const value = answer(); if (value && asking && !busy) onSubmit(value) }
  const onDraftSource = useCallback((next: string) => {
    setSource(next)
    if (draftInitializedRef.current) onClearSubmitError?.()
    else draftInitializedRef.current = true
  }, [onClearSubmitError])
  const updateSelected = (next: string[]) => { setSelected(next); onClearSubmitError?.() }
  const updateText = (next: string) => { setText(next); onClearSubmitError?.() }
  const setVoiceText = (next: string) => { setText(next); setInputMode('voice'); onClearSubmitError?.() }

  const continueStage = () => {
    const nextStage = stage + 1
    if (nextStage < stages.length) onInterviewerLine(stages[nextStage]!.interviewer)
    else if (item.wrapUp) onInterviewerLine(item.wrapUp.interviewer)
    setStage(nextStage)
  }

  const hintLabel = hintsAllowed && item.hintCount > 0 ? `Hint (${Math.max(0, item.hintCount - hintsUsed)} left)` : 'Hint'
  const controls = (
    <div className="interview-controls" role="group" aria-label="Interview actions">
      <div className="interview-controls__help" role="group" aria-label="Ask the interviewer">
        <span className="interview-controls__label">Need help?</span>
        <button type="button" className="interview-tool" onClick={() => onRequest('repeat')} disabled={phase === 'evaluating'}>Repeat</button>
        <button type="button" className="interview-tool" onClick={() => onRequest('clarify')} disabled={phase === 'evaluating'}>Clarify</button>
        <button type="button" className="interview-tool" onClick={() => onRequest('example')} disabled={phase === 'evaluating'}>Example</button>
        <button type="button" className="interview-tool" onClick={() => onRequest('constraints')} disabled={phase === 'evaluating'}>Constraints</button>
        {asking ? (
          <button type="button" className="interview-tool" onClick={onHint} disabled={busy} title={hintsAllowed ? undefined : 'Hints are off for this interview'}>{hintLabel}</button>
        ) : null}
      </div>
      <div className="interview-controls__main">
        {asking && submitError ? (
          <div className="interview-controls__error" role="alert">
            <span>{submitError.message}</span>
            <button
              type="button"
              className="secondary-button"
              onClick={() => (submitError.kind === 'skip' ? onSkip() : submit())}
              disabled={busy || (submitError.kind === 'submit' && !ready)}
            >
              Retry
            </button>
          </div>
        ) : null}
        {asking ? (
          <>
            <button type="button" className="secondary-button" onClick={onSkip} disabled={busy}>Skip</button>
            <button type="button" className="primary-button" onClick={submit} disabled={!ready || busy}>{busy ? 'Submitting…' : 'Submit'}</button>
          </>
        ) : null}
        {phase === 'evaluating' ? <span className="interview-muted" role="status">Checking your answer…</span> : null}
        {phase === 'answered' ? <button type="button" className="primary-button" onClick={onNext}>{isLast ? 'Finish interview' : 'Next'}</button> : null}
      </div>
    </div>
  )

  return (
    <div className={`interview-activity interview-activity--${item.format}`} data-item-id={item.id}>
      {item.format !== 'coding' ? <h2 className="interview-activity__prompt"><RichText text={item.interviewer} /></h2> : null}
      {item.code ? <CodeBlock className="interview-activity__code" source={item.code.source} language={item.code.language} /> : null}

      {item.format === 'choice' && item.question ? (
        <ChoiceQuestion question={item.question} value={selected} onChange={updateSelected} disabled={disabled} showPrompt={item.question.prompt !== item.interviewer} />
      ) : null}

      {item.format === 'coding' ? (
        <CodingActivity sessionId={sessionId} item={item} disabled={disabled} onDraft={onDraftSource} onSubmit={submit} onActivity={onActivity} />
      ) : null}

      {item.format === 'factual' ? (
        <FactualActivity value={text} onChange={updateText} onSubmit={submit} disabled={disabled} voice={asking ? voiceInput?.(setVoiceText, text) : undefined} />
      ) : null}

      {item.format === 'short-response' ? (
        <ResponseActivity value={text} onChange={updateText} disabled={disabled} voice={asking ? voiceInput?.(setVoiceText, text) : undefined} />
      ) : null}

      {item.format === 'design' ? (
        <div className="interview-design">
          <ol className="interview-design__steps" aria-label="Design steps">
            {stages.map((entry, index) => <li key={index} className={index === stage ? 'is-current' : index < stage ? 'is-done' : ''}>Step {index + 1}</li>)}
            <li className={inWrapUp ? 'is-current' : ''}>Summary</li>
          </ol>
          {!inWrapUp && stages[stage] ? (
            <>
              <p className="interview-design__stage"><RichText text={stages[stage]!.interviewer} /></p>
              <ChoiceQuestion question={stages[stage]!.question} value={stageSelections[stage] ?? []} disabled={disabled} showPrompt={false}
                onChange={(value) => { setStageSelections((current) => { const next = [...current]; next[stage] = value; return next }); onClearSubmitError?.() }} />
              <div className="interview-design__continue">
                <button type="button" className="secondary-button" disabled={disabled || !isQuestionAnswered(stages[stage]!.question, stageSelections[stage] ?? [])} onClick={continueStage}>Continue</button>
              </div>
            </>
          ) : null}
          {inWrapUp && item.wrapUp ? (
            <ResponseActivity label={item.wrapUp.interviewer} value={text} onChange={updateText} disabled={disabled} voice={asking ? voiceInput?.(setVoiceText, text) : undefined} />
          ) : null}
        </div>
      ) : null}

      {phase === 'answered' && evaluation ? <CoachFeedback evaluation={evaluation} guided={guided} /> : null}

      {controlBar ? createPortal(controls, controlBar) : controls}
    </div>
  )
}
