import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useCurrentUser } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { AuthDialog } from '../auth/AuthDialog'
import { sfx } from '../../audio'
import { modeItemWorkspacePath, nextModeItemId } from '../completion/resolveModuleContinue'
import { localDraftRepository } from '../workspace/persistence/LocalDraftRepository'
import { localTelemetryRepository } from '../workspace/persistence/LocalTelemetryRepository'
import { KnowledgeQuestionCard, type KnowledgeQuestion } from './KnowledgeQuestionCard'
import type { CheckedAnswer } from './knowledgeAnswers'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'
type Quiz = { id: string; revision: number; title: string; description: string; purpose: 'knowledge' | 'concept-check'; evidenceSequenceId?: string; questions: KnowledgeQuestion[] }

interface ModeItem {
  id: string
  title: string
  kind?: string
}

/**
 * A Knowledge practice set. Each question is checked as soon as it is
 * answered and explains itself in place; there is no overall submission,
 * score or retake. Answering every question correctly completes the set.
 */
export function KnowledgeQuizPage() {
  const { quizId } = useParams()
  const startedAt = useRef(Date.now())
  const visit = useRef(`knowledge-${crypto.randomUUID()}`)
  const reported = useRef(false)
  const [results, setResults] = useState<Record<string, CheckedAnswer>>({})
  const [justCompleted, setJustCompleted] = useState(false)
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

  useEffect(() => {
    setResults({}); setJustCompleted(false)
    reported.current = false
    startedAt.current = Date.now()
    visit.current = `knowledge-${crypto.randomUUID()}`
  }, [quizId])

  const nextQuiz = useMemo(() => {
    if (!quiz.data || !catalog.data) return undefined
    const ids = catalog.data.items.map((item) => item.id)
    const nextId = nextModeItemId(ids, quiz.data.id)
    return nextId ? catalog.data.items.find((item) => item.id === nextId) : undefined
  }, [catalog.data, quiz.data])

  const record = (questionId: string, result: CheckedAnswer | undefined) => {
    const data = quiz.data
    if (!data) return
    const next = { ...results }
    if (result) next[questionId] = result
    else delete next[questionId]
    setResults(next)

    const answered = data.questions.filter((question) => next[question.id])
    const correct = answered.filter((question) => next[question.id]!.correct).length
    // The first time every question has an answer, record how the set went, as the old submission did.
    if (!reported.current && answered.length === data.questions.length) {
      reported.current = true
      localDraftRepository.recordEvidence({
        challengeId: data.id, contentRevision: data.revision,
        kind: data.purpose === 'concept-check' ? 'CONCEPT_CHECK' : 'PRACTICE',
        result: correct === data.questions.length ? 'INDEPENDENT_SUCCESS' : 'FAILED', hintsUsed: 0, attempts: 1,
      })
      if (data.purpose === 'concept-check' && data.evidenceSequenceId) {
        localTelemetryRepository.record(
          { attemptId: visit.current, challengeId: data.id, challengeRevision: data.revision },
          { name: 'concept_check_result', data: { sequenceId: data.evidenceSequenceId, quizSetId: data.id, correctCount: correct, questionCount: data.questions.length } },
        )
      }
    }
    if (!justCompleted && correct === data.questions.length) {
      setJustCompleted(true)
      sfx.emit('knowledge.completed')
      localDraftRepository.markCompleted(data.id, 0)
      void catalog.refetch()
    }
  }

  if (quiz.isLoading) return <AppShell><div className="quiz-page"><LoadingState label="Opening practice set…" /></div></AppShell>
  if (!quiz.data) return <AppShell><div className="quiz-page"><ErrorState message="This practice set could not be loaded." retry={() => void quiz.refetch()} /></div></AppShell>

  const total = quiz.data.questions.length
  const correctCount = quiz.data.questions.filter((question) => results[question.id]?.correct).length

  return (
    <AppShell>
      <main className="quiz-page">
        <header className="workspace-header-bar quiz-header">
          <div className="workspace-header-top">
            <Link className="workspace-back" to="/knowledge">← Knowledge</Link>
          </div>
          <h1 className="workspace-activity-title">{quiz.data.title}</h1>
          {quiz.data.description ? <p className="workspace-header-meta">{quiz.data.description}</p> : null}
          <p className="quiz-progress" aria-live="polite">
            <span className="quiz-progress__meter" style={{ ['--progress' as string]: `${(correctCount / total) * 100}%` }} />
            {correctCount} of {total} answered correctly. Each answer is checked as you choose it.
          </p>
        </header>

        <div className="quiz-body">
          <ol className="quiz-questions">
            {quiz.data.questions.map((question) => (
              <li key={`${visit.current}:${question.id}`}>
                <KnowledgeQuestionCard
                  question={question}
                  attemptPrefix={visit.current}
                  startedAt={startedAt.current}
                  onResult={record}
                />
              </li>
            ))}
          </ol>

          {justCompleted ? (
            <section className="kt-complete" aria-live="polite">
              <span className="kt-complete__seal" aria-hidden="true">✓</span>
              <div>
                <h2>You have worked through this set</h2>
                <p>Each answer adds evidence to the skills this set practises.</p>
                {!currentUser.data ? (
                  <p><button type="button" className="text-button kt-complete__save" onClick={() => setAuthOpen(true)}>Create an account</button> to keep this progress across devices.</p>
                ) : null}
              </div>
            </section>
          ) : null}

          <footer className="quiz-next">
            <Link className="text-button" to="/knowledge">← Knowledge</Link>
            {nextQuiz ? (
              <Link className="kt-next__topic" to={modeItemWorkspacePath('knowledge', nextQuiz)} onClick={() => sfx.emit('knowledge.next')}>
                <span>Next</span>
                <strong>{nextQuiz.title} →</strong>
              </Link>
            ) : null}
          </footer>
        </div>
        <AuthDialog open={authOpen} onClose={() => setAuthOpen(false)} />
      </main>
    </AppShell>
  )
}
