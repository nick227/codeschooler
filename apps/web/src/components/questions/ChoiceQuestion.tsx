import { useId, type ReactNode } from 'react'
import { RichText } from '../code'

interface QuestionOption { id: string; label: string }

/** The learner-safe fields a selection question needs; Knowledge and Interview projections both fit. */
export interface SelectableQuestion {
  type: string
  prompt: string
  options?: QuestionOption[]
  items?: QuestionOption[]
  left?: QuestionOption[]
  right?: QuestionOption[]
}

/** After grading: the correct selection, in the same format as `value`. */
export interface QuestionReview {
  expected: string[]
  /** Answer-specific notes keyed like the selection (option id, 'true'/'false', matching left id), shown under that answer. */
  feedback?: Record<string, string>
  /**
   * `review` (default): read-only, marks the learner's answer and the correct
   * one, with notes and tags inside the options. `state`: stays answerable and
   * only colours what the learner chose, right or wrong; the caller explains it.
   */
  mode?: 'review' | 'state'
}

function StateMark({ correct }: { correct: boolean }) {
  return <span className={`question-mark ${correct ? 'is-correct' : 'is-wrong'}`} aria-hidden="true">{correct ? '✓' : '✕'}</span>
}

function AnswerNote({ text }: { text?: string }) {
  return text ? <span className="question-note"><RichText text={text} code="inline" /></span> : null
}

const TRUE_FALSE: QuestionOption[] = [{ id: 'true', label: 'True' }, { id: 'false', label: 'False' }]

/**
 * Selection renderer for every Knowledge question type, shared by Knowledge
 * quizzes and Interview stages. `value` follows matchQuestionAnswer: option
 * ids, 'true'/'false', ordered ids, or 'left:right' pairs. With `review`, the
 * question is read-only and marks the learner's answer and the correct one.
 */
export function ChoiceQuestion({ question, value, onChange, disabled, showPrompt = true, review }: {
  question: SelectableQuestion
  value: string[]
  onChange: (value: string[]) => void
  disabled?: boolean
  showPrompt?: boolean
  review?: QuestionReview
}) {
  const name = useId()
  const stateOnly = review?.mode === 'state'
  const locked = disabled || (Boolean(review) && !stateOnly)
  const prompt = showPrompt ? <div className="question-prompt"><RichText text={question.prompt} /></div> : null

  if (question.type === 'ordering') {
    const items = question.items ?? []
    const order = value.length === items.length ? value : items.map((item) => item.id)
    const labelFor = (id: string) => items.find((item) => item.id === id)?.label ?? id
    const move = (index: number, delta: number) => {
      const next = [...order]
      const target = index + delta
      if (target < 0 || target >= next.length) return
      ;[next[index], next[target]] = [next[target]!, next[index]!]
      onChange(next)
    }
    const misordered = review && !stateOnly && review.expected.some((id, index) => order[index] !== id)
    return (
      <fieldset className="question-options" disabled={locked}>
        <legend className="sr-only">{question.prompt}</legend>
        {prompt}
        <ol className="question-ordering">
          {order.map((id, index) => (
            <li key={id} data-id={id}>
              <span><RichText text={labelFor(id)} /></span>
              {review && !stateOnly ? null : (
                <>
                  <button type="button" className="text-button" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move up">Up</button>
                  <button type="button" className="text-button" onClick={() => move(index, 1)} disabled={index === order.length - 1} aria-label="Move down">Down</button>
                </>
              )}
            </li>
          ))}
        </ol>
        {misordered ? (
          <p className="question-review-note">Correct order: {review.expected.map((id, index) => (
            <span key={id}>{index > 0 ? ' → ' : ''}<RichText text={labelFor(id)} /></span>
          ))}</p>
        ) : null}
      </fieldset>
    )
  }

  if (question.type === 'matching') {
    const left = question.left ?? []
    const right = question.right ?? []
    const pairIn = (pairs: string[], leftId: string) => pairs.find((pair) => pair.startsWith(`${leftId}:`))?.split(':')[1] ?? ''
    const rightLabel = (id: string) => right.find((option) => option.id === id)?.label ?? id
    return (
      <fieldset className="question-options" disabled={locked}>
        <legend className="sr-only">{question.prompt}</legend>
        {prompt}
        <div className="question-matching">
          {left.map((entry) => {
            const chosen = pairIn(value, entry.id)
            const expected = review ? pairIn(review.expected, entry.id) : ''
            const state = review ? (chosen === expected ? 'is-correct' : 'is-wrong') : ''
            return (
              <label key={entry.id} className={state || undefined}>
                <span><RichText text={entry.label} /></span>
                <select data-left-id={entry.id} value={chosen} onChange={(event) => onChange([...value.filter((pair) => !pair.startsWith(`${entry.id}:`)), ...(event.target.value ? [`${entry.id}:${event.target.value}`] : [])])}>
                  <option value="">Choose…</option>
                  {right.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                </select>
                {stateOnly && review ? <StateMark correct={chosen === expected} /> : null}
                {review && !stateOnly && chosen !== expected ? <span className="question-tag question-tag--answer">Correct: {rightLabel(expected)}</span> : null}
                {stateOnly ? null : <AnswerNote text={review?.feedback?.[entry.id]} />}
              </label>
            )
          })}
        </div>
      </fieldset>
    )
  }

  const multiple = question.type === 'multiple-select'
  const options = question.type === 'true-false' ? TRUE_FALSE : question.options ?? []
  return (
    <fieldset className="question-options" disabled={locked}>
      <legend className="sr-only">{question.prompt}</legend>
      {prompt}
      {multiple ? <p className="question-options__note">Select all that apply.</p> : null}
      {options.map((option) => {
        const checked = value.includes(option.id)
        const isAnswer = review?.expected.includes(option.id) ?? false
        let tag: ReactNode = null
        let state = checked ? ' is-selected' : ''
        if (review && stateOnly) {
          if (checked) {
            state += isAnswer ? ' is-correct' : ' is-wrong'
            tag = <StateMark correct={isAnswer} />
          }
        } else if (review) {
          if (isAnswer) state += ' is-correct'
          else if (checked) state += ' is-wrong'
          if (checked && isAnswer) tag = <span className="question-tag question-tag--answer">Your answer · correct</span>
          else if (checked) tag = <span className="question-tag question-tag--wrong">Your answer</span>
          else if (isAnswer) tag = <span className="question-tag question-tag--answer">Correct answer</span>
        }
        return (
          <label key={option.id} className={`question-option${state}`}>
            <input
              type={multiple ? 'checkbox' : 'radio'}
              name={name}
              value={option.id}
              checked={checked}
              onChange={(event) => onChange(multiple ? (event.target.checked ? [...value, option.id] : value.filter((id) => id !== option.id)) : [option.id])}
            />
            <span className="question-option__label"><RichText text={option.label} /></span>
            {tag}
            {stateOnly ? null : <AnswerNote text={review?.feedback?.[option.id]} />}
          </label>
        )
      })}
    </fieldset>
  )
}

export function isQuestionAnswered(question: SelectableQuestion, value: string[]) {
  if (question.type === 'matching') return value.length === (question.left ?? []).length
  if (question.type === 'ordering') return true
  return value.length > 0
}
