import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { ConversationEntry } from '@code-trainer/interview-engine'
import { interviewApi, useCurrentUser, type InterviewEvaluation, type InterviewItemData } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { InterviewActivity } from './activities/InterviewActivity'
import { containsCodeBlock, RichText } from '../../components/code'
import { usePaneResize } from '../workspace/usePaneResize'
import { formatActiveDuration } from './activeTimer'
import { conversationalActionsFor, visibleConversationEntries, type ConversationalAction } from './conversationActions'
import { interviewStore } from './interviewStore'
import { browserVoice } from './speech/useBrowserVoice'
import { useInterviewRoom, type InterviewRoomController } from './useInterviewRoom'

function initials(name: string) {
  return name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()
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
  const listRef = useRef<HTMLOListElement>(null)
  const end = useRef<HTMLLIElement>(null)
  const stickToBottom = useRef(true)
  const visibleEntries = useMemo(() => visibleConversationEntries(entries), [entries])
  const previousLength = useRef(visibleEntries.length)

  useEffect(() => {
    const container = listRef.current?.parentElement
    if (!container) return
    const updateStickiness = () => {
      stickToBottom.current = container.scrollHeight - container.scrollTop - container.clientHeight <= 64
    }
    updateStickiness()
    container.addEventListener('scroll', updateStickiness, { passive: true })
    return () => container.removeEventListener('scroll', updateStickiness)
  }, [])

  useEffect(() => {
    const grew = visibleEntries.length > previousLength.current
    previousLength.current = visibleEntries.length
    if (!stickToBottom.current) return
    const container = listRef.current?.parentElement
    if (container && container.scrollHeight > container.clientHeight) {
      container.scrollTop = container.scrollHeight
    } else if (grew) {
      end.current?.scrollIntoView?.({ block: 'nearest' })
    }
  }, [visibleEntries.length])

  const speakerName = (entry: ConversationEntry) => entry.speaker === 'interviewer' ? interviewerName : entry.speaker === 'coach' ? 'Coach' : entry.speaker === 'candidate' ? 'You' : ''
  return (
    <ol ref={listRef} className="interview-transcript" aria-label="Transcript">
      {visibleEntries.map((entry, index) => (
        <li key={index} className={SPEAKER_CLASS[entry.speaker]}>
          {entry.speaker !== 'event' && visibleEntries[index - 1]?.speaker !== entry.speaker ? <span className="interview-transcript__speaker">{speakerName(entry)}</span> : null}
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

function SettingsGearIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M6.8 1.5h2.4l.4 1.6c.4.1.8.3 1.2.5l1.4-.8 1.7 1.7-.8 1.4c.2.4.4.8.5 1.2l1.6.4v2.4l-1.6.4c-.1.4-.3.8-.5 1.2l.8 1.4-1.7 1.7-1.4-.8c-.4.2-.8.4-1.2.5l-.4 1.6H6.8l-.4-1.6c-.4-.1-.8-.3-1.2-.5l-1.4.8-1.7-1.7.8-1.4c-.2-.4-.4-.8-.5-1.2l-1.6-.4V6.8l1.6-.4c.1-.4.3-.8.5-1.2l-.8-1.4 1.7-1.7 1.4.8c.4-.2.8-.4 1.2-.5l.4-1.6Z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
      <circle cx="8" cy="8" r="2.2" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  )
}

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

const DEFAULT_CONVERSATION_WIDTH = 430
const MIN_CONVERSATION_WIDTH = 300
const MAX_CONVERSATION_WIDTH = 620
const PROMPT_LABEL: Record<ConversationalAction, string> = {
  repeat: 'Repeat',
  clarify: 'Clarify',
  example: 'Example',
  constraints: 'Constraints',
  hint: 'Hint',
}

function Room({ sessionId, room, voice }: { sessionId: string; room: InterviewRoomController; voice?: VoiceRoomIntegration }) {
  const { loaded, item, actions, busy, guided, progress } = room
  const { script, state } = loaded!
  const navigate = useNavigate()
  const user = useCurrentUser()
  const conversationPane = usePaneResize(DEFAULT_CONVERSATION_WIDTH, MIN_CONVERSATION_WIDTH, MAX_CONVERSATION_WIDTH, 'x', { storageKey: 'interview-conversation' })
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsButtonRef = useRef<HTMLButtonElement>(null)
  const settingsPopoverRef = useRef<HTMLDivElement>(null)
  const [controlBar, setControlBar] = useState<HTMLDivElement | null>(null)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [saving, setSaving] = useState<'idle' | 'saving' | 'failed'>('idle')
  const complete = state.phase === 'complete'
  const elapsed = formatActiveDuration(room.activeDurationMs)
  const interviewer = script.blueprint.interviewer
  const voiceState = (voice?.useVoice ?? noVoice)({ entries: state.transcript, enabled: state.phase !== 'not-started' })
  const codeItemIds = useMemo(() => itemsWithCode(script.steps.flatMap((step) => [step.item, ...step.followUps.map((followUp) => followUp.item)])), [script])
  const evaluation = item ? state.evaluations[item.id] as InterviewEvaluation | undefined : undefined
  const isLast = Boolean(state.current && state.current.stepIndex === script.steps.length - 1 && (state.current.followUp || !script.steps[state.current.stepIndex]!.followUps.length))
  const status = voiceState.status ?? (state.phase === 'evaluating' ? 'Reviewing your answer' : state.phase === 'asking' ? 'Listening' : complete ? 'Finished' : state.phase === 'not-started' ? 'Ready' : 'Waiting')
  const statusClass = status.toLowerCase().replace(/[^a-z]+/g, '-')

  useEffect(() => {
    if (!settingsOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSettingsOpen(false)
        settingsButtonRef.current?.focus()
      }
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (settingsPopoverRef.current?.contains(target) || settingsButtonRef.current?.contains(target)) return
      setSettingsOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [settingsOpen])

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
      const session = await interviewApi.importLocal({ plan: stored.script.plan, responses, transcript: stored.state.transcript, completed: stored.state.phase === 'complete', startedAt: stored.startedAt, ...(stored.activeDurationMs !== undefined ? { activeDurationMs: stored.activeDurationMs } : {}) })
      interviewStore.markSaved(sessionId, session.id)
      navigate(session.status === 'completed' ? `/interview/review/${session.id}` : `/interview/room/${session.id}`)
    } catch {
      setSaving('failed')
    }
  }

  const started = state.phase !== 'not-started'
  const candidateName = user.data?.displayName ?? 'You'
  const conversationalPrompts = item && (state.phase === 'asking' || state.phase === 'evaluating')
    ? conversationalActionsFor(item as InterviewItemData, { hintsAllowed: script.plan.options.hints, phase: state.phase })
    : []
  const hintsRemaining = item ? Math.max(0, item.hintCount - (state.hintsUsed[item.id] ?? 0)) : 0
  return (
    <div className="interview-page interview-room interview-room--meeting">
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

      <div
        className="interview-room__stage interview-room__stage--meeting"
        style={{ '--interview-conversation-width': `${conversationPane.size}px` } as CSSProperties}
      >
        <aside className="interview-conversation" aria-label="Conversation">
          <header className="interview-conversation__header">
            <div className="interview-conversation__interviewer">
              <span className={`interview-avatar${statusClass === 'speaking' ? ' is-speaking' : ''}`} aria-hidden="true">{initials(interviewer.name)}</span>
              <div className="interview-conversation__identity">
                <strong>{interviewer.name}</strong>
                <span>{interviewer.title}</span>
              </div>
              <span className={`interview-presence is-${statusClass}`}><span className="interview-status-dot" aria-hidden="true" />{status}</span>
            </div>
            <div className="interview-conversation__actions">
              {voiceState.interviewerControls}
              <button
                ref={settingsButtonRef}
                type="button"
                className="interview-icon-button"
                aria-label="Interview settings"
                aria-expanded={settingsOpen}
                aria-haspopup="dialog"
                aria-controls="interview-settings-popover"
                title="Interview settings"
                onClick={() => setSettingsOpen((open) => !open)}
              >
                <SettingsGearIcon />
              </button>
            </div>
            {settingsOpen ? (
              <div ref={settingsPopoverRef} id="interview-settings-popover" className="interview-settings-popover" role="dialog" aria-label="Interview settings">
                <div className="interview-settings-popover__header">
                  <strong>Settings</strong>
                  <button
                    type="button"
                    className="interview-icon-button"
                    aria-label="Close settings"
                    onClick={() => {
                      setSettingsOpen(false)
                      settingsButtonRef.current?.focus()
                    }}
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </div>
                {voiceState.settings}
              </div>
            ) : null}
          </header>

          <div className="interview-conversation__stream">
            {state.transcript.length > 0 ? (
              <Transcript entries={state.transcript} interviewerName={interviewer.name} codeItemIds={codeItemIds} />
            ) : (
              <p className="interview-conversation__empty">The conversation starts when you begin the interview.</p>
            )}
          </div>

          {conversationalPrompts.length > 0 ? (
            <div className="interview-conversation__prompts" role="group" aria-label="Ask the interviewer">
              {room.hintError ? <p className="interview-conversation__error" role="alert">{room.hintError}</p> : null}
              {conversationalPrompts.map((action) => {
                if (action === 'hint') {
                  const exhausted = hintsRemaining === 0
                  return (
                    <button
                      key={action}
                      type="button"
                      className="interview-prompt-chip"
                      onClick={() => void actions.hint()}
                      disabled={state.phase === 'evaluating' || busy || exhausted}
                      title={exhausted ? 'No hints remaining for this question' : undefined}
                    >
                      {exhausted ? 'No hints left' : `Hint (${hintsRemaining} left)`}
                    </button>
                  )
                }
                return (
                  <button
                    key={action}
                    type="button"
                    className="interview-prompt-chip"
                    onClick={() => actions.request(action)}
                    disabled={state.phase === 'evaluating'}
                  >
                    {PROMPT_LABEL[action]}
                  </button>
                )
              })}
            </div>
          ) : null}

          <footer className="interview-conversation__participant" aria-label="You">
            <span className="interview-avatar interview-avatar--candidate" aria-hidden="true">{initials(candidateName)}</span>
            <span className="interview-participant__name">{candidateName}</span>
            {voiceState.microphone ?? <span className="interview-participant__status"><span className="interview-status-dot" aria-hidden="true" />Text mode</span>}
          </footer>
        </aside>

        <div
          className="interview-room__splitter"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize conversation panel"
          aria-valuemin={MIN_CONVERSATION_WIDTH}
          aria-valuemax={MAX_CONVERSATION_WIDTH}
          aria-valuenow={Math.round(conversationPane.size)}
          tabIndex={0}
          onPointerDown={conversationPane.onPointerDown}
          onKeyDown={conversationPane.onKeyDown}
          onDoubleClick={() => conversationPane.setSize(DEFAULT_CONVERSATION_WIDTH)}
        />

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
              voiceInput={voiceState.answerInput}
              onSkip={() => void actions.skip()}
              onSubmit={(answer) => void actions.submit(answer)}
              onNext={() => void actions.next()}
              onInterviewerLine={actions.interviewerLine}
              submitError={room.submitError}
              onClearSubmitError={actions.clearSubmitError}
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
