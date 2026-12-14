import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { authoredCoach, describeAnswer, type CoachTopic, type ScriptItem } from '@code-trainer/interview-engine'
import { interviewApi, useCurrentUser, type InterviewReview } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { CoachFeedback } from './activities/CoachFeedback'
import { itemLabel } from './activities/InterviewActivity'
import { PersonalFeedback } from './PersonalFeedback'
import { CodeBlock, ProblemStatement, RichText } from '../../components/code'
import { interviewStore, isLocalSessionId } from './interviewStore'
import { itemsWithCode, Transcript } from './InterviewRoomPage'
import { formatInterviewDate } from './useInterviewHistory'

const RESULT_LABEL = { correct: 'Correct', partial: 'Partly right', incorrect: 'Not quite', skipped: 'Skipped', answered: 'Discussed', unrecognized: 'Not matched' } as const
const COACH_TOPICS: Array<{ topic: CoachTopic; label: string }> = [
  { topic: 'why', label: 'Why is this the answer?' },
  { topic: 'stronger', label: 'Show a stronger answer' },
  { topic: 'study', label: 'What should I watch out for?' },
]

type ReviewStep = InterviewReview['steps'][number]

async function loadReview(sessionId: string): Promise<InterviewReview> {
  if (!isLocalSessionId(sessionId)) return interviewApi.review(sessionId)
  const stored = interviewStore.load(sessionId)
  if (!stored) throw new Error('This interview is not on this device.')
  const responses = Object.entries(stored.state.answers).filter(([itemId]) => stored.state.evaluations[itemId]).map(([itemId, answer]) => ({
    itemId, answer, hintsUsed: stored.state.hintsUsed[itemId] ?? 0, durationMs: 0, skipped: stored.state.evaluations[itemId]!.result === 'skipped',
  }))
  return interviewApi.reviewLocal({ plan: stored.script.plan, responses, transcript: stored.state.transcript, completed: stored.state.phase === 'complete', startedAt: stored.startedAt })
}

/** Review-time Coach discussion: deterministic answers today, the AI Coach's seat later (docs/25 §0). */
function CoachDiscussion({ step }: { step: ReviewStep }) {
  const [thread, setThread] = useState<Array<{ question: string; answer: string }>>([])
  if (!step.evaluation) return null
  return (
    <div className="interview-coach-thread">
      {thread.map((entry, index) => (
        <div key={index} className="interview-coach-thread__turn">
          <p className="is-candidate"><span>You</span>{entry.question}</p>
          <div className="is-coach"><span>Coach</span><RichText text={entry.answer} /></div>
        </div>
      ))}
      <div className="interview-coach-thread__ask" role="group" aria-label="Ask the coach">
        {COACH_TOPICS.map(({ topic, label }) => (
          <button key={topic} type="button" className="text-button" onClick={() => setThread((current) => [...current, { question: label, answer: authoredCoach.discuss(step.item as ScriptItem, step.evaluation!, topic) }])}>{label}</button>
        ))}
      </div>
    </div>
  )
}

export function InterviewReviewPage() {
  const { sessionId = '' } = useParams()
  const navigate = useNavigate()
  const user = useCurrentUser()
  const [review, setReview] = useState<InterviewReview>()
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState<'idle' | 'saving' | 'failed'>('idle')
  const local = isLocalSessionId(sessionId)
  const savedAs = local ? interviewStore.load(sessionId)?.savedAs : undefined

  useEffect(() => {
    let cancelled = false
    setReview(undefined)
    loadReview(sessionId).then((data) => { if (!cancelled) setReview(data) }).catch((cause: unknown) => { if (!cancelled) setError(cause instanceof Error && cause.message !== 'Request failed' ? cause.message : 'This review could not be loaded.') })
    return () => { cancelled = true }
  }, [sessionId])

  async function save() {
    const stored = interviewStore.load(sessionId)
    if (!stored) return
    setSaving('saving')
    try {
      const responses = Object.entries(stored.state.answers).filter(([itemId]) => stored.state.evaluations[itemId]).map(([itemId, answer]) => ({ itemId, answer, hintsUsed: stored.state.hintsUsed[itemId] ?? 0, durationMs: 0, skipped: stored.state.evaluations[itemId]!.result === 'skipped' }))
      const session = await interviewApi.importLocal({ plan: stored.script.plan, responses, transcript: stored.state.transcript, completed: stored.state.phase === 'complete', startedAt: stored.startedAt })
      interviewStore.markSaved(sessionId, session.id)
      navigate(`/interview/review/${session.id}`, { replace: true })
    } catch {
      setSaving('failed')
    }
  }

  if (error) return <AppShell><div className="page-frame"><ErrorState message={error} /><p><Link to="/interview">Back to Mock Interviews</Link></p></div></AppShell>
  if (!review) return <AppShell><div className="page-frame"><LoadingState label="Preparing your review…" /></div></AppShell>
  const { summary } = review

  return (
    <AppShell>
      <div className="page-frame interview-page interview-review">
        <nav className="interview-breadcrumb" aria-label="Breadcrumb"><Link to="/interview">Mock Interviews</Link> / <Link to="/interview/history">History</Link></nav>
        <header className="interview-review__header">
          <div>
            <h1>{review.title}: review</h1>
            <p>{[review.startedAt ? formatInterviewDate(review.startedAt) : '', review.options.mode === 'guided' ? 'Guided' : 'Mock', review.options.seniority, review.options.length].filter(Boolean).join(' · ')} · Interviewer: {review.interviewer.name}</p>
          </div>
          <div className="interview-review__actions">
            {local && !savedAs && user.data ? <button type="button" className="secondary-button" onClick={() => void save()} disabled={saving === 'saving'}>{saving === 'saving' ? 'Saving…' : 'Save to account'}</button> : null}
            {local && savedAs ? <Link className="text-button" to={`/interview/review/${savedAs}`}>Saved to your account</Link> : null}
            <Link className="primary-button" to={`/interview/setup/${review.options.blueprintId}`}>Practise again</Link>
          </div>
        </header>
        {local && !user.data ? <p className="interview-muted">This interview is stored on this device only. Sign in to save it to your account.</p> : null}
        {saving === 'failed' ? <p className="interview-setup__error" role="alert">The interview could not be saved. Try again.</p> : null}
        <p className="interview-muted">Interview results are practice only: they don't change Learn, Projects or Knowledge progress.</p>

        <section className="interview-review__summary" aria-label="Summary">
          <dl className="interview-stats">
            <div><dt>Answered</dt><dd>{summary.answered} of {summary.total}</dd></div>
            <div className="is-correct"><dt>Correct</dt><dd>{summary.correct}</dd></div>
            {summary.partial ? <div className="is-partial"><dt>Partly right</dt><dd>{summary.partial}</dd></div> : null}
            <div className="is-incorrect"><dt>Not quite</dt><dd>{summary.incorrect}</dd></div>
            {summary.discussed ? <div><dt>Discussed</dt><dd>{summary.discussed}</dd></div> : null}
            {summary.unrecognized ? <div><dt>Not matched</dt><dd>{summary.unrecognized}</dd></div> : null}
            <div><dt>Skipped</dt><dd>{summary.skipped}</dd></div>
            <div><dt>Hints used</dt><dd>{summary.hintsUsed}</dd></div>
          </dl>
          {summary.subjects.length ? (
            <div className="interview-subject-results">
              <h2>By subject</h2>
              <ul>
                {summary.subjects.map((subject) => (
                  <li key={subject.subjectId}>
                    <span>{subject.title}</span>
                    <span className="interview-meter" role="img" aria-label={`${Math.round(subject.score * 100)} percent`}><span style={{ width: `${Math.round(subject.score * 100)}%` }} /></span>
                    <span>{Math.round(subject.score * 100)}% · {subject.answered} answered</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {summary.recommendations.length ? (
            <div className="interview-recommendations">
              <h2>Practise next</h2>
              <ul>
                {summary.recommendations.map((recommendation) => (
                  <li key={recommendation.subjectId}>
                    <strong>{recommendation.title}</strong>
                    <span>{[...recommendation.learn.map((link) => <Link key={link.href} to={link.href}>Learn: {link.title}</Link>), ...recommendation.knowledge.map((link) => <Link key={link.href} to={link.href}>Knowledge: {link.title}</Link>)]}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        {!local && user.data ? <PersonalFeedback sessionId={sessionId} /> : null}

        <section aria-labelledby="interview-questions-heading">
          <h2 id="interview-questions-heading">Questions</h2>
          <ol className="interview-review__steps">
            {review.steps.map((step, index) => (
              <li key={`${step.item.id}-${index}`} className={`interview-review__step is-${step.evaluation?.result ?? 'skipped'}`}>
                <header>
                  <span className="interview-review__label">{step.followUpOf ? 'Follow-up' : step.sectionTitle === itemLabel(step.item) ? step.sectionTitle : `${step.sectionTitle} · ${itemLabel(step.item)}`}</span>
                  <span className={`interview-result interview-result--${step.evaluation?.result ?? 'skipped'}`}>{RESULT_LABEL[step.evaluation?.result ?? 'skipped']}</span>
                </header>
                <h3><RichText text={step.item.interviewer} /></h3>
                {step.item.code ? <CodeBlock source={step.item.code.source} language={step.item.code.language} /> : null}
                {step.item.challenge ? (
                  <ProblemStatement
                    className="interview-muted"
                    instruction={step.item.challenge.instruction}
                    examples={step.item.challenge.examples}
                  />
                ) : null}
                {step.response && !step.response.skipped ? (
                  step.item.format === 'coding' && step.response.answer.source
                    ? <CodeBlock source={step.response.answer.source} language="javascript" label="Your code" />
                    : <div className="interview-review__answer"><strong>Your answer:</strong> <RichText text={describeAnswer(step.item as ScriptItem, step.response.answer)} />{step.response.answer.inputMode === 'voice' ? ' (spoken)' : ''}</div>
                ) : <p className="interview-review__answer interview-muted">{step.response?.skipped ? 'You skipped this question.' : 'Not answered.'}</p>}
                {step.response?.hintsUsed ? <p className="interview-muted">Hints used: {step.response.hintsUsed}</p> : null}
                {step.evaluation ? <CoachFeedback evaluation={step.evaluation} guided compact /> : null}
                <CoachDiscussion step={step} />
              </li>
            ))}
          </ol>
        </section>

        <details className="interview-review__transcript">
          <summary>Full transcript</summary>
          <Transcript entries={review.transcript} interviewerName={review.interviewer.name} codeItemIds={itemsWithCode(review.steps.map((step) => step.item))} />
        </details>
      </div>
    </AppShell>
  )
}
