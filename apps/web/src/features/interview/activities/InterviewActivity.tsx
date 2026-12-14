import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { AnswerLike } from '@code-trainer/interview-engine'
import type { InterviewEvaluation, InterviewItemData } from '@code-trainer/sdk'
import type { SubmitError } from '../useInterviewRoom'
import { ChoiceQuestion, isQuestionAnswered } from '../../../components/questions/ChoiceQuestion'
import { CodingActivity, type CodingActivityHandle } from './CodingActivity'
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
 * one consolidated contextual action bar at the bottom of the task surface.
 * It reports a ready answer to the room; it never evaluates anything itself.
 */
export function InterviewActivity({ sessionId, item, phase, busy, guided, evaluation, isLast, voiceInput, onSkip, onSubmit, onNext, onInterviewerLine, submitError, onClearSubmitError }: {
  sessionId: string
  item: InterviewItemData
  phase: 'asking' | 'evaluating' | 'answered'
  busy: boolean
  guided: boolean
  evaluation?: InterviewEvaluation
  isLast: boolean
  voiceInput?: (onText: (text: string) => void, current: string) => ReactNode
  onSkip: () => void
  onSubmit: (answer: AnswerLike) => void
  onNext: () => void
  onInterviewerLine: (text: string) => void
  submitError?: SubmitError
  onClearSubmitError?: () => void
}) {
  const [selected, setSelected] = useState<string[]>(() => initialValue(item))
  const [text, setText] = useState('')
  const [source, setSource] = useState('')
  const [stage, setStage] = useState(0)
  const [stageSelections, setStageSelections] = useState<string[][]>([])
  const [inputMode, setInputMode] = useState<'text' | 'voice'>('text')
  const [codingRunning, setCodingRunning] = useState(false)
  const draftInitializedRef = useRef(false)
  const codingRef = useRef<CodingActivityHandle>(null)
  useEffect(() => {
    draftInitializedRef.current = false
    setSelected(initialValue(item))
    setText('')
    setStage(0)
    setStageSelections([])
    setInputMode('text')
    setCodingRunning(false)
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

  return (
    <div className={`interview-activity interview-activity--${item.format}`} data-item-id={item.id}>
      <div className="interview-activity__body">
        {item.format !== 'coding' ? <h2 className="interview-activity__prompt"><RichText text={item.interviewer} /></h2> : null}
        {item.code ? <CodeBlock className="interview-activity__code" source={item.code.source} language={item.code.language} /> : null}

        {item.format === 'choice' && item.question ? (
          <ChoiceQuestion question={item.question} value={selected} onChange={updateSelected} disabled={disabled} showPrompt={item.question.prompt !== item.interviewer} />
        ) : null}

        {item.format === 'coding' ? (
          <CodingActivity
            key={item.id}
            ref={codingRef}
            sessionId={sessionId}
            item={item}
            disabled={disabled}
            onDraft={onDraftSource}
            onSubmit={submit}
            onRunningChange={setCodingRunning}
          />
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
      </div>

      <div className="interview-activity__bar" role="group" aria-label="Interview actions">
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
              {item.format === 'coding' ? (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => codingRef.current?.run()}
                  disabled={disabled || codingRunning}
                  title="Run code (Ctrl/⌘ + Enter)"
                  aria-keyshortcuts="Control+Enter Meta+Enter"
                >
                  {codingRunning ? 'Running…' : 'Run'}
                </button>
              ) : null}
              <button type="button" className="secondary-button" onClick={onSkip} disabled={busy}>Skip</button>
              <button
                type="button"
                className="primary-button"
                onClick={submit}
                disabled={!ready || busy}
                title={item.format === 'coding' ? 'Submit solution (Ctrl/⌘ + Shift + Enter)' : undefined}
                aria-keyshortcuts={item.format === 'coding' ? 'Control+Shift+Enter Meta+Shift+Enter' : undefined}
              >
                {busy ? 'Submitting…' : 'Submit'}
              </button>
            </>
          ) : null}
          {phase === 'evaluating' ? <span className="interview-muted" role="status">Checking your answer…</span> : null}
          {phase === 'answered' ? <button type="button" className="primary-button" onClick={onNext}>{isLast ? 'Finish interview' : 'Next'}</button> : null}
        </div>
      </div>
    </div>
  )
}
