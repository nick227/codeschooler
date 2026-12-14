import { useId } from 'react'
import type { InterviewQuestionData } from '@code-trainer/sdk'
import { RichText } from '../../../components/code'

/**
 * Selection renderer for every Knowledge question type, reused by choice,
 * code-review and design stages. `value` follows matchQuestionAnswer:
 * option ids, 'true'/'false', ordered ids, or 'left:right' pairs.
 */
export function ChoiceQuestion({ question, value, onChange, disabled, showPrompt = true }: {
  question: InterviewQuestionData
  value: string[]
  onChange: (value: string[]) => void
  disabled?: boolean
  showPrompt?: boolean
}) {
  const name = useId()
  const prompt = showPrompt ? <div className="interview-question__prompt"><RichText text={question.prompt} /></div> : null

  if (question.type === 'true-false') {
    return (
      <fieldset className="interview-options" disabled={disabled}>
        <legend className="sr-only">{question.prompt}</legend>
        {prompt}
        {(['true', 'false'] as const).map((option) => (
          <label key={option} className={`interview-option${value[0] === option ? ' is-selected' : ''}`}>
            <input type="radio" name={name} value={option} checked={value[0] === option} onChange={() => onChange([option])} />
            <span>{option === 'true' ? 'True' : 'False'}</span>
          </label>
        ))}
      </fieldset>
    )
  }

  if (question.type === 'ordering') {
    const items = question.items ?? []
    const order = value.length === items.length ? value : items.map((item) => item.id)
    const move = (index: number, delta: number) => {
      const next = [...order]
      const target = index + delta
      if (target < 0 || target >= next.length) return
      ;[next[index], next[target]] = [next[target]!, next[index]!]
      onChange(next)
    }
    return (
      <fieldset className="interview-options" disabled={disabled}>
        <legend className="sr-only">{question.prompt}</legend>
        {prompt}
        <ol className="interview-ordering">
          {order.map((id, index) => (
            <li key={id} data-id={id}>
              <span><RichText text={items.find((item) => item.id === id)?.label ?? id} /></span>
              <button type="button" className="text-button" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move up">Up</button>
              <button type="button" className="text-button" onClick={() => move(index, 1)} disabled={index === order.length - 1} aria-label="Move down">Down</button>
            </li>
          ))}
        </ol>
      </fieldset>
    )
  }

  if (question.type === 'matching') {
    const left = question.left ?? []
    const right = question.right ?? []
    const pairFor = (leftId: string) => value.find((pair) => pair.startsWith(`${leftId}:`))?.split(':')[1] ?? ''
    return (
      <fieldset className="interview-options" disabled={disabled}>
        <legend className="sr-only">{question.prompt}</legend>
        {prompt}
        <div className="interview-matching">
          {left.map((entry) => (
            <label key={entry.id}>
              <span><RichText text={entry.label} /></span>
              <select data-left-id={entry.id} value={pairFor(entry.id)} onChange={(event) => onChange([...value.filter((pair) => !pair.startsWith(`${entry.id}:`)), ...(event.target.value ? [`${entry.id}:${event.target.value}`] : [])])}>
                <option value="">Choose…</option>
                {right.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
            </label>
          ))}
        </div>
      </fieldset>
    )
  }

  const multiple = question.type === 'multiple-select'
  return (
    <fieldset className="interview-options" disabled={disabled}>
      <legend className="sr-only">{question.prompt}</legend>
      {prompt}
      {multiple ? <p className="interview-options__note">Select all that apply.</p> : null}
      {(question.options ?? []).map((option) => {
        const checked = value.includes(option.id)
        return (
          <label key={option.id} className={`interview-option${checked ? ' is-selected' : ''}`}>
            <input
              type={multiple ? 'checkbox' : 'radio'}
              name={name}
              value={option.id}
              checked={checked}
              onChange={(event) => onChange(multiple ? (event.target.checked ? [...value, option.id] : value.filter((id) => id !== option.id)) : [option.id])}
            />
            <span><RichText text={option.label} /></span>
          </label>
        )
      })}
    </fieldset>
  )
}

export function isQuestionAnswered(question: InterviewQuestionData, value: string[]) {
  if (question.type === 'matching') return value.length === (question.left ?? []).length
  if (question.type === 'ordering') return true
  return value.length > 0
}
