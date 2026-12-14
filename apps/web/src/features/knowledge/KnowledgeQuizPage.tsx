import { FormEvent, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useCurrentUser } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { CodeBlock, RichText } from '../../components/code'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { ChoiceQuestion, isQuestionAnswered, type SelectableQuestion } from '../../components/questions/ChoiceQuestion'
import { AuthDialog } from '../auth/AuthDialog'
import { modeItemWorkspacePath, nextModeItemId } from '../completion/resolveModuleContinue'
import { localDraftRepository } from '../workspace/persistence/LocalDraftRepository'
import { localTelemetryRepository } from '../workspace/persistence/LocalTelemetryRepository'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'
type Question = SelectableQuestion & { id: string; revision: number; code?: { language: string; source: string }; skills: string[] }
type Quiz = { id: string; revision: number; title: string; description: string; purpose: 'knowledge' | 'concept-check'; evidenceSequenceId?: string; questions: Question[] }

interface CheckedAnswer {
  questionId: string
  correct: boolean
  explanation: string
  /** The correct selection; if a server omits it, the review only marks right or wrong. */
  expected?: string[]
}

interface QuizResult {
  correct: number
  total: number
  passed: boolean
  answers: CheckedAnswer[]
}

interface ModeItem {
  id: string
  title: string
}

export function KnowledgeQuizPage() {
  const { quizId } = useParams()
  const startedAt = useRef(Date.now())
  const quizAttemptId = useRef(`knowledge-${crypto.randomUUID()}`)
  const [result, setResult] = useState<QuizResult>()
  const [selections, setSelections] = useState<Record<string, string[]>>({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const currentUser = useCurrentUser()

  const quiz = useQuery({
    queryKey: ['quiz-set', quizId], enabled: Boolean(quizId),
    queryFn: async () => {
      const response = await fetch(`${API_URL}/quiz-sets/${quizId}`)
      if (!response.ok) throw new Error('Quiz unavailable')
      return (await response.json() as { data: Quiz }).data
    },
  })

  const catalog = useQuery({
    queryKey: ['mode', 'knowledge'],
    queryFn: async () => {
      const response = await fetch(`${API_URL}/modes/knowledge`, { credentials: 'include' })
      if (!response.ok) throw new Error('Knowledge catalog unavailable')
      return (await response.json() as { data: { items: ModeItem[] } }).data
    },
  })

  const nextQuiz = useMemo(() => {
    if (!quiz.data || !catalog.data) return undefined
    const ids = catalog.data.items.map((item) => item.id)
    const nextId = nextModeItemId(ids, quiz.data.id)
    return nextId ? catalog.data.items.find((item) => item.id === nextId) : undefined
  }, [catalog.data, quiz.data])

  const valueFor = (question: Question) => selections[question.id]
    ?? (question.type === 'ordering' ? (question.items ?? []).map((item) => item.id) : [])

  const restart = () => {
    setResult(undefined)
    setSelections({})
    setSubmitError('')
    quizAttemptId.current = `knowledge-${crypto.randomUUID()}`
    startedAt.current = Date.now()
    window.scrollTo({ top: 0 })
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!quiz.data || submitting) return
    const questions = quiz.data.questions
    const unanswered = questions.filter((question) => !isQuestionAnswered(question, valueFor(question))).length
    if (unanswered > 0) {
      setSubmitError(`Answer every question before checking. ${unanswered} still ${unanswered === 1 ? 'needs' : 'need'} an answer.`)
      return
    }

    setSubmitError('')
    setSubmitting(true)
    let failure: 'offline' | 'server' | undefined
    const checkedAnswers = await Promise.all(questions.map(async (question) => {
      const response = await fetch(`${API_URL}/knowledge/answers`, {
        method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questionId: question.id, selectedOptionIds: valueFor(question), attemptId: `${quizAttemptId.current}:${question.id}`, durationMs: Date.now() - startedAt.current, hintsUsed: 0 }),
      })
      if (!response.ok) {
        failure = 'server'
        throw new Error(`answer check failed (${response.status})`)
      }
      const res = await response.json() as { data: { correct: boolean; explanation: string; expected?: string[] } }
      return { questionId: question.id, correct: res.data.correct, explanation: res.data.explanation, expected: res.data.expected } satisfies CheckedAnswer
    })).catch(() => {
      failure ??= 'offline'
      return undefined
    })
    setSubmitting(false)

    if (!checkedAnswers) {
      setSubmitError(failure === 'server'
        ? 'Something went wrong on our side while grading. Your choices are still selected. Press Check answers to try again.'
        : 'We couldn’t reach the server to grade your answers. Check your connection; your choices are still selected, so press Check answers to try again.')
      return
    }

    const correctCount = checkedAnswers.filter((a) => a.correct).length
    const finalResult: QuizResult = {
      correct: correctCount,
      total: checkedAnswers.length,
      passed: correctCount === checkedAnswers.length,
      answers: checkedAnswers,
    }

    setResult(finalResult)
    window.scrollTo({ top: 0 })
    localDraftRepository.recordEvidence({
      challengeId: quiz.data.id, contentRevision: quiz.data.revision,
      kind: quiz.data.purpose === 'concept-check' ? 'CONCEPT_CHECK' : 'PRACTICE',
      result: finalResult.passed ? 'INDEPENDENT_SUCCESS' : 'FAILED', hintsUsed: 0, attempts: 1,
    })

    if (finalResult.passed) {
      localDraftRepository.markCompleted(quiz.data.id, 0)
      void catalog.refetch()
    }

    if (quiz.data.purpose === 'concept-check' && quiz.data.evidenceSequenceId) {
      localTelemetryRepository.record(
        { attemptId: quizAttemptId.current, challengeId: quiz.data.id, challengeRevision: quiz.data.revision },
        { name: 'concept_check_result', data: { sequenceId: quiz.data.evidenceSequenceId, quizSetId: quiz.data.id, correctCount: finalResult.correct, questionCount: finalResult.total } }
      )
    }
  }

  if (quiz.isLoading) return <AppShell><div className="quiz-page"><LoadingState label="Preparing concept check…" /></div></AppShell>
  if (!quiz.data) return <AppShell><div className="quiz-page"><ErrorState message="This quiz could not be loaded." retry={() => void quiz.refetch()} /></div></AppShell>

  const retryLabel = result?.passed ? 'Try it again' : 'Retake quiz'

  return (
    <AppShell>
      <main className="quiz-page">
        <header className="workspace-header-bar quiz-header">
          <div className="workspace-header-top">
            <Link className="workspace-back" to="/knowledge">← Knowledge</Link>
          </div>
          <h1 className="workspace-activity-title">{quiz.data.title}</h1>
          {quiz.data.description ? <p className="workspace-header-meta">{quiz.data.description}</p> : null}
        </header>

        <div className="quiz-body">
          {result ? (
            <section className={`quiz-summary${result.passed ? ' quiz-summary--passed' : ''}`} aria-live="polite">
              <div className="quiz-summary__text">
                <h2>{result.passed ? `${quiz.data.title} complete` : `${result.correct} of ${result.total} correct`}</h2>
                <p>
                  {result.passed
                    ? `${result.correct} of ${result.total} correct. Your answers add fresh evidence to these skills.`
                    : 'Review the marked answers and explanations below, then retake the quiz when you’re ready.'}
                </p>
                {result.passed && !currentUser.data ? (
                  <p className="quiz-summary__save">
                    <button type="button" className="text-button" onClick={() => setAuthOpen(true)}>Create an account</button> to keep this progress across devices.
                  </p>
                ) : null}
              </div>
              <div className="quiz-summary__actions">
                {result.passed && nextQuiz ? (
                  <Link className="primary-button" to={modeItemWorkspacePath('knowledge', nextQuiz)}>Continue to {nextQuiz.title}</Link>
                ) : null}
                <button type="button" className={result.passed && nextQuiz ? 'secondary-button' : 'primary-button'} onClick={restart}>{retryLabel}</button>
              </div>
            </section>
          ) : null}

          <form className="quiz-form" onSubmit={(event) => void submit(event)} noValidate>
            <ol className="quiz-questions">
              {quiz.data.questions.map((question, index) => {
                const checked = result?.answers.find((answer) => answer.questionId === question.id)
                return (
                  <li key={question.id} className="quiz-question">
                    <div className="quiz-question__head">
                      <span className="quiz-question__number">Question {index + 1}</span>
                      {checked ? (
                        <span className={`quiz-question__status ${checked.correct ? 'is-correct' : 'is-wrong'}`}>
                          {checked.correct ? '✓ Correct' : '✕ Incorrect'}
                        </span>
                      ) : null}
                    </div>
                    <div className="quiz-question__prompt"><RichText text={question.prompt} /></div>
                    {question.code ? <CodeBlock className="quiz-question__code" source={question.code.source} language={question.code.language} /> : null}
                    <ChoiceQuestion
                      question={question}
                      value={valueFor(question)}
                      onChange={(value) => setSelections((prev) => ({ ...prev, [question.id]: value }))}
                      disabled={submitting}
                      showPrompt={false}
                      review={checked ? { expected: checked.expected ?? [] } : undefined}
                    />
                    {checked?.explanation ? (
                      <div className="quiz-explanation">
                        <span className="quiz-explanation__label">Why</span>
                        <RichText text={checked.explanation} />
                      </div>
                    ) : null}
                  </li>
                )
              })}
            </ol>

            {submitError ? <p role="alert" className="quiz-form__error">{submitError}</p> : null}
            <div className="quiz-form__footer">
              {result ? (
                <>
                  <button type="button" className="secondary-button" onClick={restart}>{retryLabel}</button>
                  <Link className="text-button" to="/knowledge">← Knowledge</Link>
                </>
              ) : (
                <button className="primary-button" disabled={submitting}>{submitting ? 'Checking…' : 'Check answers'}</button>
              )}
            </div>
          </form>
        </div>
        <AuthDialog open={authOpen} onClose={() => setAuthOpen(false)} />
      </main>
    </AppShell>
  )
}
