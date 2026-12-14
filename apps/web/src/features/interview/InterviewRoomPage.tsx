import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { ConversationEntry } from '@code-trainer/interview-engine'
import { interviewApi, useCurrentUser, type InterviewEvaluation, type InterviewItemData } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { InterviewActivity } from './activities/InterviewActivity'
import { CodeBlock, containsCodeBlock, RichText } from '../../components/code'
import { interviewStore } from './interviewStore'
import { browserVoice } from './speech/useBrowserVoice'
import { useInterviewRoom, type InterviewRoomController } from './useInterviewRoom'

function initials(name: string) {
  return name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()
}

function useElapsed(startedAt: string | undefined, running: boolean) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [running])
  if (!startedAt) return ''
  const seconds = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** Ids of items whose question shows code in the activity area. */
export function itemsWithCode(items: Array<{ id: string; code?: unknown }>): ReadonlySet<string> {
  return new Set(items.filter((item) => item.code).map((item) => item.id))
}

const SPEAKER_CLASS: Record<ConversationEntry['speaker'], string> = { interviewer: 'is-interviewer', coach: 'is-coach', candidate: 'is-candidate', event: 'is-event' }

/**
 * The conversation as text. Code is never repeated here: questions with code
 * point at the activity area, and any code inside a line (older transcripts,
 * generated replies) becomes a pointer.
 */
export function Transcript({ entries, interviewerName, codeItemIds }: { entries: ConversationEntry[]; interviewerName: string; codeItemIds?: ReadonlySet<string> }) {
  const end = useRef<HTMLLIElement>(null)
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest' }) }, [entries.length])
  const speakerName = (entry: ConversationEntry) => entry.speaker === 'interviewer' ? interviewerName : entry.speaker === 'coach' ? 'Coach' : entry.speaker === 'candidate' ? 'You' : ''
  return (
    <ol className="interview-transcript" aria-label="Transcript">
      {entries.map((entry, index) => (
        <li key={index} className={SPEAKER_CLASS[entry.speaker]}>
          {entry.speaker !== 'event' && entries[index - 1]?.speaker !== entry.speaker ? <span className="interview-transcript__speaker">{speakerName(entry)}</span> : null}
          <span className="interview-transcript__text">
            <RichText text={entry.text} code="reference" />
            {entry.kind === 'question' && entry.itemId && codeItemIds?.has(entry.itemId) && !containsCodeBlock(entry.text) ? <> <span className="code-reference">code on screen</span></> : null}
          </span>
        </li>
      ))}
      <li ref={end} aria-hidden="true" className="interview-transcript__end" />
    </ol>
  )
}

export function InterviewerTile({ name, title, status, caption, controls }: { name: string; title: string; status: string; caption?: string; controls?: ReactNode }) {
  const statusClass = status.toLowerCase().replace(/[^a-z]+/g, '-')
  return (
    <section className={`interview-tile interview-tile--interviewer is-${statusClass}`} aria-label={`Interviewer: ${name}`}>
      <div className="interview-tile__identity">
        <span className="interview-avatar" aria-hidden="true">{initials(name)}</span>
        <span><strong>{name}</strong><span>{title}</span></span>
        <span className={`interview-presence is-${statusClass}`}><span className="interview-status-dot" aria-hidden="true" />{status}</span>
      </div>
      {caption ? <p className="interview-tile__caption" aria-live="polite"><RichText text={caption} code="reference" /></p> : null}
      {controls}
    </section>
  )
}

type PanelTab = 'transcript' | 'code' | 'settings'

export function InterviewRoomPage({ voice = browserVoice }: { voice?: VoiceRoomIntegration }) {
  const { sessionId = '' } = useParams()
  const room = useInterviewRoom(sessionId)
  if (room.error) return <AppShell><div className="page-frame"><ErrorState message={room.error} /><p><Link to="/interview">Back to Mock Interviews</Link></p></div></AppShell>
  if (!room.loaded) return <AppShell><div className="page-frame"><LoadingState label="Joining the interview…" /></div></AppShell>
  return <AppShell><Room sessionId={sessionId} room={room} voice={voice} /></AppShell>
}

/** Optional voice integration (I09/I10). The room is complete without it. */
export interface VoiceRoomIntegration {
  useVoice: (args: { entries: ConversationEntry[]; enabled: boolean }) => {
    status?: string
    /** Mute / replay, shown on the interviewer's tile. */
    interviewerControls: ReactNode
    /** Microphone state, shown on the candidate's tile. */
    microphone?: ReactNode
    settings: ReactNode
    answerInput?: (onText: (text: string) => void, current: string) => ReactNode
  }
}

const SENIORITY_LABEL: Record<string, string> = { junior: 'Junior', mid: 'Mid-level', senior: 'Senior', staff: 'Staff' }

const noVoice: VoiceRoomIntegration['useVoice'] = () => ({ interviewerControls: null, settings: <p className="interview-muted">This interview is text only.</p> })

function Room({ sessionId, room, voice }: { sessionId: string; room: InterviewRoomController; voice?: VoiceRoomIntegration }) {
  const { loaded, item, actions, busy, guided, progress } = room
  const { script, state } = loaded!
  const navigate = useNavigate()
  const user = useCurrentUser()
  const [tab, setTab] = useState<PanelTab>('transcript')
  const [controlBar, setControlBar] = useState<HTMLDivElement | null>(null)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [saving, setSaving] = useState<'idle' | 'saving' | 'failed'>('idle')
  const complete = state.phase === 'complete'
  const elapsed = useElapsed(loaded!.startedAt, !complete)
  const interviewer = script.blueprint.interviewer
  const voiceState = (voice?.useVoice ?? noVoice)({ entries: state.transcript, enabled: state.phase !== 'not-started' })
  const lastInterviewerLine = [...state.transcript].reverse().find((entry) => entry.speaker === 'interviewer')?.text
  const codeItemIds = useMemo(() => itemsWithCode(script.steps.flatMap((step) => [step.item, ...step.followUps.map((followUp) => followUp.item)])), [script])
  const lastCode = useMemo(() => Object.entries(state.answers).reverse().find(([, answer]) => answer.source)?.[1].source, [state.answers])
  const evaluation = item ? state.evaluations[item.id] as InterviewEvaluation | undefined : undefined
  const isLast = Boolean(state.current && state.current.stepIndex === script.steps.length - 1 && (state.current.followUp || !script.steps[state.current.stepIndex]!.followUps.length))
  const status = voiceState.status ?? (state.phase === 'evaluating' ? 'Reviewing your answer' : state.phase === 'asking' ? 'Listening' : complete ? 'Finished' : state.phase === 'not-started' ? 'Ready' : 'Waiting')

  async function saveToAccount() {
    const stored = interviewStore.load(sessionId)
    if (!stored) return
    setSaving('saving')
    try {
      const responses = Object.entries(stored.state.answers).filter(([itemId]) => stored.state.evaluations[itemId]).map(([itemId, answer]) => ({
        itemId,
        answer,
        hintsUsed: stored.state.hintsUsed[itemId] ?? 0,
        durationMs: 0,
        skipped: stored.state.evaluations[itemId]!.result === 'skipped',
      }))
      const session = await interviewApi.importLocal({ plan: stored.script.plan, responses, transcript: stored.state.transcript, completed: stored.state.phase === 'complete', startedAt: stored.startedAt })
      interviewStore.markSaved(sessionId, session.id)
      navigate(session.status === 'completed' ? `/interview/review/${session.id}` : `/interview/room/${session.id}`)
    } catch {
      setSaving('failed')
    }
  }

  const started = state.phase !== 'not-started'
  return (
    <div className="interview-page interview-room">
      <header className="interview-room__bar">
        <div className="interview-room__title">
          <h1>{script.blueprint.title}</h1>
          <span className="interview-room__progress">{progress && started && !complete ? `Question ${progress.number} of ${progress.total}${progress.followUp ? ' · follow-up' : ''}` : `${script.steps.length} questions`}</span>
          <span>{SENIORITY_LABEL[script.plan.options.seniority] ?? script.plan.options.seniority} · {guided ? 'Guided' : 'Mock'}</span>
          <span className="interview-room__clock" aria-label="Elapsed time">{elapsed}</span>
        </div>
        {started && !complete ? (
          confirmEnd ? (
            <span className="interview-room__confirm">End now? Unanswered questions stay unanswered.
              <button type="button" className="secondary-button danger-text" onClick={() => { setConfirmEnd(false); void actions.end() }}>End interview</button>
              <button type="button" className="text-button" onClick={() => setConfirmEnd(false)}>Keep going</button>
            </span>
          ) : <button type="button" className="secondary-button interview-room__end" onClick={() => setConfirmEnd(true)} disabled={state.phase === 'evaluating'}>End interview</button>
        ) : null}
      </header>

      <div className="interview-room__stage">
        <aside className="interview-room__side" aria-label="Participants and transcript">
          <InterviewerTile name={interviewer.name} title={interviewer.title} status={status} caption={lastInterviewerLine} controls={voiceState.interviewerControls} />
          <section className="interview-tile interview-tile--candidate" aria-label="You">
            <div className="interview-tile__identity">
              <span className="interview-avatar interview-avatar--candidate" aria-hidden="true">{initials(user.data?.displayName ?? 'You')}</span>
              <span><strong>{user.data?.displayName ?? 'You'}</strong><span>Candidate</span></span>
            </div>
            {voiceState.microphone ?? <p className="interview-tile__status"><span className="interview-status-dot" aria-hidden="true" />Microphone off · text answers</p>}
          </section>
          <div className="interview-panel">
            <div className="interview-panel__tabs" role="tablist" aria-label="Interview panels">
              {(['transcript', 'code', 'settings'] as const).map((value) => (
                <button key={value} type="button" role="tab" id={`interview-tab-${value}`} aria-selected={tab === value} aria-controls={`interview-panel-${value}`} className={tab === value ? 'is-active' : ''} onClick={() => setTab(value)}>
                  {value === 'transcript' ? 'Transcript' : value === 'code' ? 'Code' : 'Settings'}
                </button>
              ))}
            </div>
            <div className="interview-panel__body" role="tabpanel" id={`interview-panel-${tab}`} aria-labelledby={`interview-tab-${tab}`}>
              {tab === 'transcript' ? <Transcript entries={state.transcript} interviewerName={interviewer.name} codeItemIds={codeItemIds} /> : null}
              {tab === 'code' ? (lastCode ? <CodeBlock source={lastCode} language="javascript" label="Your last submission" /> : <p className="interview-muted">Code you submit appears here.</p>) : null}
              {tab === 'settings' ? voiceState.settings : null}
            </div>
          </div>
        </aside>

        <main className="interview-room__activity" aria-label="Activity">
          {state.phase === 'not-started' ? (
            <div className="interview-start">
              <h2>{interviewer.name} is ready when you are.</h2>
              <p>{script.steps.length} questions. You can ask to repeat or clarify anything, and skip any question.{guided ? ' A coach explains each answer as you go.' : ' Feedback waits for the review.'}</p>
              <button type="button" className="primary-button" onClick={actions.start}>Start interview</button>
            </div>
          ) : null}
          {item && (state.phase === 'asking' || state.phase === 'evaluating' || state.phase === 'answered') ? (
            <InterviewActivity
              key={item.id}
              sessionId={sessionId}
              item={item as InterviewItemData}
              phase={state.phase}
              busy={busy}
              guided={guided}
              evaluation={evaluation}
              isLast={isLast}
              hintsAllowed={script.plan.options.hints}
              hintsUsed={state.hintsUsed[item.id] ?? 0}
              voiceInput={voiceState.answerInput}
              onRequest={actions.request}
              onHint={() => void actions.hint()}
              onSkip={() => void actions.skip()}
              onSubmit={(answer) => void actions.submit(answer)}
              onNext={() => void actions.next()}
              onActivity={actions.activity}
              onInterviewerLine={actions.interviewerLine}
              controlBar={controlBar}
            />
          ) : null}
          {complete ? (
            <div className="interview-start">
              <h2>Interview complete</h2>
              <p>Your review has an explanation for every question, the stronger answers, and what to practise next.</p>
              <div className="interview-start__actions">
                <Link className="primary-button" to={`/interview/review/${sessionId}`}>View review</Link>
                {room.local && user.data ? <button type="button" className="secondary-button" onClick={() => void saveToAccount()} disabled={saving === 'saving'}>{saving === 'saving' ? 'Saving…' : 'Save to account'}</button> : null}
                <Link className="text-button" to="/interview">Back to Mock Interviews</Link>
              </div>
              {room.local && !user.data ? <p className="interview-muted">This interview is saved on this device only. Sign in to save it to your account.</p> : null}
              {saving === 'failed' ? <p className="interview-setup__error" role="alert">The interview could not be saved. Try again.</p> : null}
            </div>
          ) : null}
        </main>
      </div>
      <div className="interview-room__controls" ref={setControlBar} />
    </div>
  )
}
