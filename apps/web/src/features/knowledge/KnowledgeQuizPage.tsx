import { FormEvent, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { AppShell } from '../../components/AppShell'
import { CodeBlock, RichText } from '../../components/code'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { ModuleCompleteScreen } from '../completion/ModuleCompleteScreen'
import { modeItemWorkspacePath, nextModeItemId } from '../completion/resolveModuleContinue'
import { localDraftRepository } from '../workspace/persistence/LocalDraftRepository'
import { localTelemetryRepository } from '../workspace/persistence/LocalTelemetryRepository'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'
type Question = { id: string; revision: number; type: string; prompt: string; code?: { language: string; source: string }; skills: string[]; options?: Array<{ id: string; label: string }> }
type Quiz = { id: string; revision: number; title: string; description: string; purpose: 'knowledge' | 'concept-check'; evidenceSequenceId?: string; questions: Question[] }

interface CheckedAnswer {
  questionId: string
  correct: boolean
  explanation: string
  selectedOptionId: string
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
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState('')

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

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!quiz.data) return
    const values = new FormData(event.currentTarget)
    const rawAnswers = quiz.data.questions.map((question) => ({
      questionId: question.id,
      selectedOptionId: String(values.get(question.id) ?? ''),
    }))

    const checkedAnswers = await Promise.all(rawAnswers.map(async (ans) => {
      const response = await fetch(`${API_URL}/knowledge/answers`, {
        method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questionId: ans.questionId, selectedOptionIds: [ans.selectedOptionId], attemptId: `${quizAttemptId.current}:${ans.questionId}`, durationMs: Date.now() - startedAt.current, hintsUsed: 0 }),
      })
      if (!response.ok) throw new Error('answer check failed')
      const res = await response.json() as { data: { correct: boolean; explanation: string; duplicate: boolean } }
      return {
        questionId: ans.questionId,
        correct: res.data.correct,
        explanation: res.data.explanation,
        selectedOptionId: ans.selectedOptionId,
      } as CheckedAnswer
    })).catch(() => undefined)

    if (!checkedAnswers) {
      setSubmitError('Your answers could not be checked. They remain selected; try again.')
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

        {result?.passed ? (
          <ModuleCompleteScreen
            pillarLabel="Knowledge"
            title={`${quiz.data.title} complete`}
            message={`${result.correct} of ${result.total} correct — excellent work. Your answers add fresh evidence to these skills.`}
            continueTo={nextQuiz ? modeItemWorkspacePath('knowledge', nextQuiz) : undefined}
            continueLabel={nextQuiz ? `Continue to ${nextQuiz.title}` : 'Continue to next'}
            retryLabel="Try it again"
            onRetry={() => {
              setResult(undefined)
              setSelectedAnswers({})
              quizAttemptId.current = `knowledge-${crypto.randomUUID()}`
              startedAt.current = Date.now()
            }}
            returnTo="/knowledge"
            returnLabel="Return to Knowledge"
          />
        ) : null}

        {result && !result.passed ? (
          <section className="module-complete" aria-live="polite">
            <span className="completion-seal" aria-hidden="true">!</span>
            <h2>{result.correct} of {result.total} Correct</h2>
            <p>Review the feedback below and try a fresh attempt when ready.</p>
            <div className="completion-actions">
              <button type="button" className="primary-button" onClick={() => {
                setResult(undefined)
                setSelectedAnswers({})
                quizAttemptId.current = `knowledge-${crypto.randomUUID()}`
                startedAt.current = Date.now()
              }}>
                Retake quiz
              </button>
              <Link className="text-button" to="/knowledge">← Knowledge</Link>
            </div>
          </section>
        ) : null}

        <form className="quiz-form" onSubmit={(event) => void submit(event)}>
          {quiz.data.questions.map((question) => {
            const checkedAns = result?.answers.find((a) => a.questionId === question.id)
            const isChecked = Boolean(checkedAns)
            const options = question.options ?? [{ id: 'true', label: 'True' }, { id: 'false', label: 'False' }]

            return (
              <fieldset key={question.id} className={isChecked ? (checkedAns?.correct ? 'quiz-question-passed' : 'quiz-question-failed') : ''}>
                <legend>
                  <RichText text={question.prompt} />
                  {isChecked && (
                    <span className={`quiz-badge ${checkedAns?.correct ? 'badge-correct' : 'badge-incorrect'}`}>
                      {checkedAns?.correct ? '✓ Correct' : '✕ Incorrect'}
                    </span>
                  )}
                </legend>

                {question.code ? <CodeBlock className="quiz-question__code" source={question.code.source} language={question.code.language} /> : null}

                <div className="quiz-options ui-stack">
                  {options.map((option) => {
                    const isSelected = selectedAnswers[question.id] === option.id || checkedAns?.selectedOptionId === option.id

                    return (
                      <label key={option.id} className={isSelected ? 'is-selected' : ''}>
                        <input
                          required
                          type="radio"
                          name={question.id}
                          value={option.id}
                          disabled={isChecked}
                          checked={isSelected}
                          onChange={(e) => setSelectedAnswers((prev) => ({ ...prev, [question.id]: e.target.value }))}
                        />
                        <span><RichText text={option.label} /></span>
                      </label>
                    )
                  })}
                </div>

                {checkedAns?.explanation && (
                  <div className="quiz-explanation-box">
                    <strong>Explanation:</strong>
                    <div className="quiz-explanation-box__text"><RichText text={checkedAns.explanation} /></div>
                  </div>
                )}
              </fieldset>
            )
          })}

          {submitError && <p role="alert" className="auth-error">{submitError}</p>}
          {!result && <button className="primary-button">Check answers</button>}
        </form>
      </main>
    </AppShell>
  )
}
