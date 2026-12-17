import { useEffect, useId, useRef, useState } from 'react'
import { CodeBlock, RichText } from '../../components/code'
import { sfx } from '../../audio'
import { ChoiceQuestion, isQuestionAnswered, type SelectableQuestion } from '../../components/questions/ChoiceQuestion'
import { AnswerCheckError, checkKnowledgeAnswer, readCorrectAnswer, rememberCorrectAnswer, type CheckedAnswer, type RestoredAnswer } from './knowledgeAnswers'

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
 * The one explanation shown under the options. For a single pick it is the
 * note on the chosen answer (or the key idea when there is no note); for a
 * wrong matching it is the note on each wrong row; otherwise the key idea.
 */
function explanationFor(question: KnowledgeQuestion, selected: string[], result: CheckedAnswer): string[] {
  const notes = result.feedback ?? {}
  if (SINGLE_PICK.has(question.type)) {
    const key = selected[0]
    return [(key && notes[key]) || result.explanation]
  }
  if (!result.correct && question.type === 'matching') {
    const expected = result.expected ?? []
    const wrong = (question.left ?? []).filter((entry) => !selected.includes(expected.find((pair) => pair.startsWith(`${entry.id}:`)) ?? ''))
    const lines = wrong.flatMap((entry) => notes[entry.id] ? [notes[entry.id]!] : [])
    if (lines.length) return lines
  }
  if (!result.correct && question.type === 'multiple-select') {
    const expected = result.expected ?? []
    const lines = selected.filter((id) => !expected.includes(id)).flatMap((id) => notes[id] ? [notes[id]!] : [])
    if (lines.length) return lines
  }
  return [result.explanation]
}

/**
 * One Knowledge question. Answering changes its state, not the page: the
 * chosen option turns green or red and one explanation appears in the space
 * reserved beneath the options. Choosing another answer checks it again.
 * Multiple-select and ordering wait for "Check answer", since only the
 * learner knows when they are done. A correct answer given earlier (from the
 * account, or remembered on this device) is shown again with its explanation.
 */
export function KnowledgeQuestionCard({ question, attemptPrefix, startedAt, onResult, restored }: {
  question: KnowledgeQuestion
  /** Prefix for server attempt ids; each check adds a counter so every check is a distinct attempt. */
  attemptPrefix: string
  startedAt: number
  /** Reports each result. A later wrong answer never undoes earlier progress. */
  onResult?: (questionId: string, result: CheckedAnswer) => void
  /** The learner's earlier correct answer, from their saved progress. */
  restored?: RestoredAnswer
}) {
  const [initial] = useState(() => restored ?? readCorrectAnswer(question.id, question.revision))
  const [value, setValue] = useState<string[]>(() => initial?.selected ?? initialSelection(question))
  const [result, setResult] = useState<CheckedAnswer | undefined>(initial?.result)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const checks = useRef(0)
  const touched = useRef(false)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  const promptId = useId()

  // Saved progress can arrive after the page has rendered; show it unless the learner has already answered.
  useEffect(() => {
    if (!restored || touched.current || result) return
    setValue(restored.selected)
    setResult(restored.result)
  }, [restored, result])

  const check = async (selected: string[]) => {
    if (pending) return
    if (!isQuestionAnswered(question, selected)) {
      setError(question.type === 'matching' ? 'Choose a match for every row first.' : 'Choose an answer first.')
      return
    }
    sfx.prepare()
    setError('')
    setPending(true)
    try {
      checks.current += 1
      const checked = await checkKnowledgeAnswer({
        questionId: question.id, selected, attemptId: `${attemptPrefix}:${question.id}:${checks.current}`, durationMs: Date.now() - startedAt,
      })
      if (!mounted.current) return
      setResult(checked)
      sfx.emit(checked.correct ? 'knowledge.correct' : 'knowledge.incorrect')
      if (checked.correct) rememberCorrectAnswer(question.id, question.revision, { selected, result: checked })
      onResult?.(question.id, checked)
    } catch (caught) {
      if (!mounted.current) return
      sfx.emit('system.error')
      setError(caught instanceof AnswerCheckError && caught.reason === 'server'
        ? 'Something went wrong on our side while checking this answer.'
        : 'We couldn’t reach the server to check this answer. Check your connection.')
    } finally {
      setPending(false)
    }
  }

  const change = (next: string[]) => {
    touched.current = true
    setValue(next)
    setResult(undefined)
    setError('')
    if (isCompleteOnChange(question, next)) void check(next)
  }

  const tone = result ? (result.correct ? ' is-correct' : ' is-wrong') : ''
  const needsButton = !SINGLE_PICK.has(question.type) && question.type !== 'matching'
  return (
    <article className="kq" aria-labelledby={promptId} aria-busy={pending}>
      <div className="kq__prompt" id={promptId}><div className="kq__prompt-text"><RichText text={question.prompt} /></div></div>
      {question.code ? <CodeBlock className="kq__code" source={question.code.source} language={question.code.language} /> : null}
      <ChoiceQuestion
        question={question}
        value={value}
        onChange={change}
        disabled={pending}
        showPrompt={false}
        review={result ? { expected: result.expected ?? [], feedback: result.feedback, mode: 'state' } : undefined}
      />
      {needsButton && !result ? (
        <div className="kq__actions">
          <button type="button" className="primary-button" disabled={pending} onClick={() => void check(value)}>{pending ? 'Checking…' : 'Check answer'}</button>
        </div>
      ) : null}
      <div className={`kq__feedback${tone}`} role="status" aria-live="polite">
        {error ? (
          <p className="kq__error">
            {error}{' '}
            {isQuestionAnswered(question, value) ? <button type="button" className="text-button" onClick={() => void check(value)}>Check again</button> : null}
          </p>
        ) : result ? (
          <>
            <span className="sr-only">{result.correct ? 'Correct.' : 'Not correct.'}</span>
            {explanationFor(question, value, result).map((line, index) => <p key={index}><RichText text={line} code="inline" /></p>)}
          </>
        ) : pending && !needsButton ? <p className="kq__checking">Checking…</p> : null}
      </div>
    </article>
  )
}
