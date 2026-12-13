import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ConversationEntry } from '@code-trainer/interview-engine'
import { consultationApi, useConsultationMutation, useCurrentUser, type ConsultationOverview, type ConsultationStep } from '@code-trainer/sdk'
import { InterviewerTile, Transcript, type VoiceRoomIntegration } from '../InterviewRoomPage'
import { ResponseActivity } from '../activities/ResponseActivity'
import { browserVoice } from '../speech/useBrowserVoice'

type Consultation = NonNullable<ConsultationOverview['consultation']>
const now = () => new Date().toISOString()
const consultant = (text: string, kind = 'line'): ConversationEntry => ({ speaker: 'interviewer', kind, text, at: now() })

function initials(name: string) {
  return name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()
}

/** Evidence quotes the observation doesn't already include. */
export function extraEvidence(step: ConsultationStep): string[] {
  const observation = (step.observation ?? '').toLowerCase()
  return step.evidence.filter((quote) => !observation.includes(quote.toLowerCase()))
}

/** What the consultant says to open a topic: transition, observation with its evidence, then the question. */
export function stepLines(step: ConsultationStep): ConversationEntry[] {
  const quote = extraEvidence(step)[0]
  return [
    consultant(step.transition, 'transition'),
    ...(step.observation ? [consultant(quote ? `${step.observation} Your résumé says: "${quote}"` : step.observation, 'observation')] : []),
    consultant(step.question, 'question'),
  ]
}

/**
 * The consultation in the meeting-room layout (docs/27 §6.4): the same session
 * bar, participant tiles, transcript, voice and control bar as an interview.
 * It is collaborative: no scores, no right or wrong answers. The flow is
 * deterministic and saved after every turn; it makes no AI requests.
 */
export function ConsultationRoom({ overview, voice = browserVoice }: { overview: ConsultationOverview; voice?: VoiceRoomIntegration }) {
  const session = overview.consultation!
  const user = useCurrentUser()
  const [transcript, setTranscript] = useState<ConversationEntry[]>(session.transcript as ConversationEntry[])
  const [answers, setAnswers] = useState<Record<string, string>>(session.answers)
  const [index, setIndex] = useState(session.currentIndex)
  const [completed, setCompleted] = useState(session.status === 'completed')
  const [text, setText] = useState('')
  const [saveError, setSaveError] = useState(false)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const voiceState = voice.useVoice({ entries: transcript, enabled: transcript.length > 0 })
  const summarize = useConsultationMutation(consultationApi.summarize)
  const ackIndex = useRef(transcript.filter((entry) => entry.kind === 'acknowledgement').length)

  const steps = session.steps
  const step = steps[index]
  const started = transcript.length > 0
  const answered = step ? answers[step.topic] !== undefined : false
  const status = completed ? 'Finished' : !started ? 'Ready' : answered ? 'Waiting' : 'Listening'
  const lastLine = [...transcript].reverse().find((entry) => entry.speaker === 'interviewer')?.text

  useEffect(() => { setText('') }, [index])

  async function persist(next: { transcript: ConversationEntry[]; answers: Record<string, string>; index: number; completed?: boolean }) {
    setTranscript(next.transcript); setAnswers(next.answers); setIndex(next.index)
    if (next.completed) setCompleted(true)
    try {
      await consultationApi.save({ transcript: next.transcript.slice(-200), answers: next.answers, currentIndex: next.index, ...(next.completed ? { completed: true } : {}) })
      setSaveError(false)
    } catch {
      setSaveError(true)
    }
  }

  const begin = () => void persist({ transcript: [...session.intro.map((line) => consultant(line, 'intro')), ...stepLines(steps[0]!)], answers, index: 0 })
  const acknowledgement = () => session.acknowledgements[ackIndex.current++ % session.acknowledgements.length]!
  const submit = () => {
    if (!step || !text.trim()) return
    void persist({ transcript: [...transcript, { speaker: 'candidate', kind: 'answer', text: text.trim(), at: now() }, consultant(acknowledgement(), 'acknowledgement')], answers: { ...answers, [step.topic]: text.trim() }, index })
  }
  const skip = () => {
    if (!step) return
    void persist({ transcript: [...transcript, { speaker: 'event', kind: 'skip', text: 'Skipped', at: now() }], answers: { ...answers, [step.topic]: '' }, index })
  }
  const finish = (lines: ConversationEntry[]) => void persist({ transcript: [...lines, ...session.outro.map((line) => consultant(line, 'outro'))], answers, index: steps.length, completed: true })
  const next = () => {
    const nextIndex = index + 1
    if (nextIndex >= steps.length) return finish(transcript)
    void persist({ transcript: [...transcript, ...stepLines(steps[nextIndex]!)], answers, index: nextIndex })
  }

  return (
    <div className="interview-page interview-room consultation-room">
      <header className="interview-room__bar">
        <div className="interview-room__title">
          <h1>Résumé consultation</h1>
          <span className="interview-room__progress">{started && !completed && step ? `Topic ${index + 1} of ${steps.length} · ${step.title}` : `${steps.length} topics`}</span>
          <span>{session.personalized ? 'Personalized' : 'General'} · not scored</span>
        </div>
        {started && !completed ? (
          confirmEnd ? (
            <span className="interview-room__confirm">End the consultation now?
              <button type="button" className="secondary-button danger-text" onClick={() => { setConfirmEnd(false); finish(transcript) }}>End consultation</button>
              <button type="button" className="text-button" onClick={() => setConfirmEnd(false)}>Keep going</button>
            </span>
          ) : <button type="button" className="secondary-button interview-room__end" onClick={() => setConfirmEnd(true)}>End consultation</button>
        ) : <Link className="secondary-button interview-room__end" to="/interview/resume">Back to findings</Link>}
      </header>

      <div className="interview-room__stage">
        <aside className="interview-room__side" aria-label="Participants and transcript">
          <InterviewerTile name={session.consultant.name} title={session.consultant.title} status={voiceState.status ?? status} caption={lastLine} controls={voiceState.interviewerControls} />
          <section className="interview-tile interview-tile--candidate" aria-label="You">
            <div className="interview-tile__identity">
              <span className="interview-avatar interview-avatar--candidate" aria-hidden="true">{initials(user.data?.displayName ?? 'You')}</span>
              <span><strong>{user.data?.displayName ?? 'You'}</strong><span>Candidate</span></span>
            </div>
            {voiceState.microphone ?? <p className="interview-tile__status"><span className="interview-status-dot" aria-hidden="true" />Microphone off · text answers</p>}
          </section>
          <div className="interview-panel">
            <div className="interview-panel__body"><Transcript entries={transcript} interviewerName={session.consultant.name} /></div>
          </div>
        </aside>

        <main className="interview-room__activity" aria-label="Consultation">
          {saveError ? <p className="interview-setup__error" role="alert">Your last answer couldn't be saved. It will be saved with your next one.</p> : null}
          {!started ? (
            <div className="interview-start">
              <h2>{session.consultant.name} is ready when you are.</h2>
              <p>{steps.length} topics about your experience and how you present it. There are no right or wrong answers, and you can skip anything.</p>
              <button type="button" className="primary-button" onClick={begin}>Start consultation</button>
            </div>
          ) : null}

          {started && !completed && step ? (
            <div className="interview-activity consultation-step" data-topic={step.topic}>
              <h2 className="interview-activity__prompt">{step.question}</h2>
              {step.observation ? (
                <div className="consultation-observation">
                  <p>{step.observation}</p>
                  {extraEvidence(step).map((quote, position) => <blockquote key={position}>{quote}</blockquote>)}
                </div>
              ) : null}
              {!answered ? (
                <ResponseActivity label="Your answer" value={text} onChange={setText} disabled={false} voice={voiceState.answerInput?.(setText, text)} />
              ) : (
                <section className="interview-feedback interview-feedback--answered" aria-label="Guidance">
                  {answers[step.topic] ? <p className="consultation-your-answer"><strong>You said:</strong> {answers[step.topic]}</p> : <p className="interview-muted">You skipped this topic.</p>}
                  <p><strong>{step.title}: what helps</strong></p>
                  <ul className="consultation-guidance">{step.guidance.map((line, position) => <li key={position}>{line}</li>)}</ul>
                </section>
              )}
            </div>
          ) : null}

          {completed ? <ConsultationEnd overview={overview} session={session} answers={answers} summarize={() => summarize.mutate([])} summarizing={summarize.isPending} summaryError={summarize.error ? (summarize.error as Error).message : undefined} /> : null}
        </main>
      </div>
      <div className="interview-room__controls">
        {started && !completed && step ? (
          <div className="interview-controls" role="group" aria-label="Consultation actions">
            <div className="interview-controls__help"><span className="interview-controls__label">Topic {index + 1} of {steps.length}</span></div>
            <div className="interview-controls__main">
              {!answered ? (
                <>
                  <button type="button" className="secondary-button" onClick={skip}>Skip</button>
                  <button type="button" className="primary-button" onClick={submit} disabled={!text.trim()}>Submit</button>
                </>
              ) : <button type="button" className="primary-button" onClick={next}>{index + 1 >= steps.length ? 'Finish consultation' : 'Next'}</button>}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}

function ConsultationEnd({ overview, session, answers, summarize, summarizing, summaryError }: {
  overview: ConsultationOverview
  session: Consultation
  answers: Record<string, string>
  summarize: () => void
  summarizing: boolean
  summaryError?: string
}) {
  const summary = session.summary
  const canSummarize = overview.ai.available && overview.ai.consent
  return (
    <div className="consultation-end">
      <h2>Consultation complete</h2>
      <p className="interview-muted">Your answers are saved with your résumé. Nothing here is scored.</p>
      {summary ? (
        <section className="consultation-summary" aria-label="Personalized summary">
          <h3>Your personalized summary</h3>
          {summary.highlights.length ? <><p><strong>Emphasise</strong></p><ul>{summary.highlights.map((line, position) => <li key={position}>{line}</li>)}</ul></> : null}
          {summary.clarifications.length ? <><p><strong>Consider adding to your résumé</strong></p><ul>{summary.clarifications.map((line, position) => <li key={position}>{line}</li>)}</ul></> : null}
          {summary.nextSteps.length ? <><p><strong>Practise next</strong></p><ul>{summary.nextSteps.map((entry) => <li key={entry.subjectId}>{entry.title}: {entry.reason}</li>)}</ul></> : null}
        </section>
      ) : canSummarize ? (
        <p><button type="button" className="secondary-button" onClick={summarize} disabled={summarizing}>{summarizing ? 'Summarizing…' : 'Get a personalized summary'}</button> <span className="interview-muted">One AI request, using your findings and answers.</span></p>
      ) : null}
      {summaryError ? <p className="interview-setup__error" role="alert">{summaryError}</p> : null}
      <ol className="consultation-recap">
        {session.steps.map((step) => (
          <li key={step.topic}>
            <p><strong>{step.title}.</strong> {step.question}</p>
            <p className={answers[step.topic] ? '' : 'interview-muted'}>{answers[step.topic] || 'Skipped.'}</p>
            <details><summary>What helps</summary><ul className="consultation-guidance">{step.guidance.map((line, position) => <li key={position}>{line}</li>)}</ul></details>
          </li>
        ))}
      </ol>
      <div className="interview-start__actions">
        <Link className="primary-button" to="/interview">Practise an interview</Link>
        <Link className="text-button" to="/interview/resume">Back to findings</Link>
      </div>
    </div>
  )
}
