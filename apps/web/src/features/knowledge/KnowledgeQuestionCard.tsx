import { useRef, useState } from 'react'
import { CodeBlock, RichText } from '../../components/code'
import { ChoiceQuestion, isQuestionAnswered, type SelectableQuestion } from '../../components/questions/ChoiceQuestion'
import { AnswerCheckError, checkKnowledgeAnswer, type CheckedAnswer } from './knowledgeAnswers'

export type KnowledgeQuestion = SelectableQuestion & {
  id: string
  revision: number
  code?: { language: string; source: string }
  skills: string[]
}

/** Types answered by a single pick: they are checked the moment the learner chooses. */
const SINGLE_PICK = new Set(['multiple-choice', 'predict-output', 'identify-bug', 'choose-better-implementation', 'true-false'])

function initialSelection(question: KnowledgeQuestion): string[] {
  return question.type === 'ordering' ? (question.items ?? []).map((item) => item.id) : []
}

/** Checked as soon as the answer is complete: one pick, or every matching row filled. */
function isCompleteOnChange(question: KnowledgeQuestion, value: string[]) {
  if (SINGLE_PICK.has(question.type)) return value.length > 0
  if (question.type === 'matching') return isQuestionAnswered(question, value)
  return false
}

/**
 * One Knowledge question that teaches as it is answered. A single pick (or a
 * fully matched set of rows) is checked immediately; the result, a note on
 * each answer involved and the key idea then appear inside the question.
 * Multiple-select and ordering wait for "Check answer", since only the
 * learner knows when they are done. "Try again" clears just this question.
 */
export function KnowledgeQuestionCard({ question, label, attemptPrefix, startedAt, onResult, previously }: {
  question: KnowledgeQuestion
  /** Short context shown above the prompt, such as "Check yourself" or "Question 3 of 9". */
  label: string
  /** Prefix for server attempt ids; each check adds a counter so retries are distinct attempts. */
  attemptPrefix: string
  startedAt: number
  /** Reports the latest result, or undefined when the learner starts the question again. */
  onResult?: (questionId: string, result: CheckedAnswer | undefined) => void
  /** The learner's earlier result on this question, from their saved progress. */
  previously?: 'correct' | 'incorrect'
}) {
  const [value, setValue] = useState<string[]>(() => initialSelection(question))
  const [result, setResult] = useState<CheckedAnswer>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const checks = useRef(0)

  const check = async (selected: string[]) => {
    if (pending) return
    if (!isQuestionAnswered(question, selected)) {
      setError(question.type === 'matching' ? 'Choose a match for every row first.' : 'Choose an answer first.')
      return
    }
    setError('')
    setPending(true)
    try {
      checks.current += 1
      const checked = await checkKnowledgeAnswer({
        questionId: question.id, selected, attemptId: `${attemptPrefix}:${question.id}:${checks.current}`, durationMs: Date.now() - startedAt,
      })
      setResult(checked)
      onResult?.(question.id, checked)
    } catch (caught) {
      setError(caught instanceof AnswerCheckError && caught.reason === 'server'
        ? 'Something went wrong on our side while checking this answer.'
        : 'We couldn’t reach the server to check this answer. Check your connection.')
    } finally {
      setPending(false)
    }
  }

  const change = (next: string[]) => {
    setValue(next)
    setError('')
    if (isCompleteOnChange(question, next)) void check(next)
  }

  const retry = () => {
    setResult(undefined)
    setValue(initialSelection(question))
    setError('')
    onResult?.(question.id, undefined)
  }

  const state = result ? (result.correct ? 'is-correct' : 'is-wrong') : pending ? 'is-pending' : ''
  const needsButton = !SINGLE_PICK.has(question.type) && question.type !== 'matching'
  return (
    <article className={`kq ${state}`} aria-label={label} aria-busy={pending}>
      <header className="kq__head">
        <span className="kq__label">{label}</span>
        {result ? (
          <span className="kq__verdict" role="status">{result.correct ? 'That’s right' : 'Not quite'}</span>
        ) : previously === 'correct' ? (
          <span className="kq__before">Answered correctly before</span>
        ) : null}
      </header>
      <div className="kq__prompt"><RichText text={question.prompt} /></div>
      {question.code ? <CodeBlock className="kq__code" source={question.code.source} language={question.code.language} /> : null}
      <div className="kq__answers">
        <ChoiceQuestion
          question={question}
          value={value}
          onChange={change}
          disabled={pending}
          showPrompt={false}
          review={result ? { expected: result.expected ?? [], feedback: result.feedback } : undefined}
        />
      </div>
      {result?.explanation ? (
        <div className="kq__why">
          <span className="kq__why-label">Key idea</span>
          <RichText text={result.explanation} />
        </div>
      ) : null}
      <div className="kq__footer">
        {error ? (
          <>
            <p role="alert" className="kq__error">{error}</p>
            {isQuestionAnswered(question, value) ? <button type="button" className="secondary-button" onClick={() => void check(value)}>Check again</button> : null}
          </>
        ) : null}
        {result ? (
          <button type="button" className={result.correct ? 'text-button kq__again' : 'secondary-button'} onClick={retry}>{result.correct ? 'Answer again' : 'Try again'}</button>
        ) : needsButton ? (
          <button type="button" className="primary-button" disabled={pending} onClick={() => void check(value)}>{pending ? 'Checking…' : 'Check answer'}</button>
        ) : pending ? <p className="kq__hint" aria-live="polite">Checking…</p> : null}
      </div>
    </article>
  )
}
