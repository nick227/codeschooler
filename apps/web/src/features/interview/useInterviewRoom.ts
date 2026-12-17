import { sfx } from '../../audio'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  itemFor,
  progressOf,
  reduceInterview,
  resumeInterviewState,
  type AnswerLike,
  type CandidateRequest,
  type InterviewEvent,
  type InterviewState,
} from '@code-trainer/interview-engine'
import { interviewApi, type InterviewEvaluation, type InterviewResponseInput, type InterviewScript } from '@code-trainer/sdk'
import { advanceActiveDuration, isActiveInterviewPhase } from './activeTimer'
import { runBrowserChecks } from './activities/codingChecks'
import { interviewStore, isLocalSessionId } from './interviewStore'

type Loaded = { script: InterviewScript; state: InterviewState; startedAt: string; activeDurationMs: number }
export interface SubmitError { message: string; kind: 'submit' | 'skip' }
const TRANSCRIPT_SYNC_MS = 1500
const now = () => new Date().toISOString()

/**
 * Room controller: runs the pure orchestrator, performs its effects
 * (evaluation, hints, persistence) and keeps a local copy for instant resume.
 * On-device sessions call stateless endpoints; saved sessions record each
 * response on the server, which stays authoritative.
 */
export function useInterviewRoom(sessionId: string) {
  const local = isLocalSessionId(sessionId)
  const [loaded, setLoaded] = useState<Loaded>()
  const [error, setError] = useState<string>()
  const [submitError, setSubmitError] = useState<SubmitError>()
  const [hintError, setHintError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const stateRef = useRef<InterviewState>()
  const scriptRef = useRef<InterviewScript>()
  const startedAtRef = useRef<string>()
  const activeDurationRef = useRef(0)
  const syncTimer = useRef<number>()
  const syncedLength = useRef(0)
  const syncedDurationMs = useRef(0)

  useEffect(() => {
    let cancelled = false
    setLoaded(undefined)
    setError(undefined)
    setSubmitError(undefined)
    setHintError(undefined)
    activeDurationRef.current = 0
    syncedLength.current = 0
    syncedDurationMs.current = 0
    if (local) {
      const stored = interviewStore.load(sessionId)
      if (!stored) setError('This interview is not on this device.')
      else {
        const activeDurationMs = stored.activeDurationMs ?? 0
        activeDurationRef.current = activeDurationMs
        setLoaded({ script: stored.script, state: stored.state, startedAt: stored.startedAt, activeDurationMs })
      }
      return
    }
    interviewApi.getSession(sessionId).then((detail) => {
      if (cancelled) return
      const cached = interviewStore.load(sessionId)
      const completed = detail.session.status === 'completed'
      const state = cached && !completed && cached.state.transcript.length >= detail.transcript.length
        ? cached.state
        : resumeInterviewState(detail.script, { transcript: detail.transcript, responses: detail.responses, currentIndex: detail.session.currentIndex, completed })
      const serverDuration = detail.session.activeDurationMs ?? 0
      const activeDurationMs = completed ? serverDuration : Math.max(serverDuration, cached?.activeDurationMs ?? 0)
      syncedLength.current = detail.transcript.length
      syncedDurationMs.current = serverDuration
      activeDurationRef.current = activeDurationMs
      setLoaded({ script: detail.script, state, startedAt: detail.session.startedAt, activeDurationMs })
    }).catch((cause: unknown) => {
      if (!cancelled) setError(cause instanceof Error && cause.message !== 'Request failed' ? cause.message : 'This interview could not be loaded.')
    })
    return () => { cancelled = true }
  }, [local, sessionId])

  stateRef.current = loaded?.state
  scriptRef.current = loaded?.script
  startedAtRef.current = loaded?.startedAt

  const persistLocal = useCallback(() => {
    const script = scriptRef.current
    const state = stateRef.current
    if (!script || !state) return
    const stored = interviewStore.load(sessionId)
    interviewStore.save({
      id: sessionId,
      kind: local ? 'local' : 'saved',
      script,
      state,
      startedAt: startedAtRef.current ?? now(),
      updatedAt: now(),
      activeDurationMs: Math.round(activeDurationRef.current),
      ...(stored?.savedAs ? { savedAs: stored.savedAs } : {}),
    })
  }, [local, sessionId])

  const flushTranscript = useCallback(() => {
    const state = stateRef.current
    const durationMs = Math.round(activeDurationRef.current)
    if (local || !state) return
    if (state.transcript.length === syncedLength.current && durationMs === syncedDurationMs.current) return
    syncedLength.current = state.transcript.length
    syncedDurationMs.current = durationMs
    void interviewApi.saveTranscript(sessionId, state.transcript, state.current?.stepIndex ?? 0, durationMs).catch(() => {
      syncedLength.current = 0
      syncedDurationMs.current = 0
    })
  }, [local, sessionId])

  useEffect(() => {
    const onPageHide = () => {
      persistLocal()
      flushTranscript()
    }
    window.addEventListener('pagehide', onPageHide)
    return () => {
      window.removeEventListener('pagehide', onPageHide)
      window.clearTimeout(syncTimer.current)
      persistLocal()
      flushTranscript()
    }
  }, [flushTranscript, persistLocal])

  const activePhase = loaded ? isActiveInterviewPhase(loaded.state.phase) : false

  useEffect(() => {
    if (!activePhase) return
    let lastTick = Date.now()
    let ticksSinceSave = 0
    const commitDelta = () => {
      const currentNow = Date.now()
      const delta = currentNow - lastTick
      lastTick = currentNow
      const nextDuration = advanceActiveDuration(activeDurationRef.current, delta)
      if (nextDuration !== activeDurationRef.current) {
        activeDurationRef.current = nextDuration
        setLoaded((current) => (current ? { ...current, activeDurationMs: nextDuration } : current))
      }
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') {
        lastTick = Date.now()
        return
      }
      commitDelta()
      ticksSinceSave += 1
      if (ticksSinceSave >= 5) {
        ticksSinceSave = 0
        persistLocal()
      }
    }, 1000)
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        commitDelta()
        persistLocal()
        flushTranscript()
      } else {
        lastTick = Date.now()
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      if (document.visibilityState === 'visible') commitDelta()
      persistLocal()
    }
  }, [activePhase, flushTranscript, persistLocal])

  const apply = useCallback((event: InterviewEvent) => {
    const script = scriptRef.current
    const previous = stateRef.current
    if (!script || !previous) return previous
    const next = reduceInterview(script, previous, event)
    if (next === previous) return previous
    if (next.phase === 'complete' && previous.phase !== 'complete') sfx.emit('interview.completed')
    else if (event.type === 'start') sfx.emit('interview.started')
    else if (event.type === 'next') sfx.emit('interview.next')
    stateRef.current = next
    setLoaded((current) => (current ? { ...current, state: next } : current))
    persistLocal()
    if (!local) {
      window.clearTimeout(syncTimer.current)
      syncTimer.current = window.setTimeout(flushTranscript, TRANSCRIPT_SYNC_MS)
    }
    return next
  }, [flushTranscript, local, persistLocal])

  const item = useMemo(() => (loaded ? itemFor(loaded.script, loaded.state.current) : undefined), [loaded])
  const guided = loaded?.script.plan.options.mode === 'guided'

  useEffect(() => {
    setSubmitError(undefined)
    setHintError(undefined)
  }, [item?.id])

  const evaluate = useCallback(async (input: InterviewResponseInput): Promise<InterviewEvaluation> => {
    if (local) return interviewApi.evaluate(input, guided)
    return interviewApi.recordResponse(sessionId, input)
  }, [guided, local, sessionId])

  const respond = useCallback(async (answer: AnswerLike, skipped: boolean) => {
    const state = stateRef.current
    const current = state?.current
    if (!state || !current || state.phase !== 'asking') return
    const asked = state.askedAt[current.itemId]
    const currentItem = scriptRef.current ? itemFor(scriptRef.current, current) : undefined
    setSubmitError(undefined)
    setHintError(undefined)
    setBusy(true)
    // Anonymous coding answers are checked here in the browser sandbox; signed-in
    // sessions are judged by the server's QuickJS authority instead.
    if (local && !skipped && currentItem?.format === 'coding' && currentItem.challenge && answer.source !== undefined) {
      try {
        answer = { ...answer, checks: (await runBrowserChecks(currentItem.challenge as never, answer.source)).checks.map((check) => check.passed) }
      } catch {
        answer = { ...answer, checks: [] }
      }
    }
    apply(skipped ? { type: 'skip', at: now() } : { type: 'submit', answer, at: now() })
    try {
      const evaluation = await evaluate({
        itemId: current.itemId,
        answer: skipped ? {} : answer,
        hintsUsed: state.hintsUsed[current.itemId] ?? 0,
        durationMs: Math.max(0, Math.min(86_400_000, asked ? Date.now() - Date.parse(asked) : 0)),
        skipped,
      })
      apply({ type: 'evaluated', evaluation, at: now() })
    } catch (cause) {
      const detail = cause instanceof Error && cause.message !== 'Request failed' ? cause.message : 'connection error'
      apply({ type: 'evaluation-failed', message: detail, at: now() })
      setSubmitError({
        kind: skipped ? 'skip' : 'submit',
        message: skipped
          ? `Could not skip this question (${detail}). Try again.`
          : `Could not submit your answer (${detail}). Your work is preserved — try again.`,
      })
    } finally {
      setBusy(false)
    }
  }, [apply, evaluate, local])

  const finish = useCallback(async (state: InterviewState | undefined) => {
    if (!state || state.phase !== 'complete' || local) return
    window.clearTimeout(syncTimer.current)
    const durationMs = Math.round(activeDurationRef.current)
    syncedLength.current = state.transcript.length
    syncedDurationMs.current = durationMs
    await interviewApi.complete(sessionId, state.transcript, durationMs).catch(() => undefined)
  }, [local, sessionId])

  const actions = useMemo(() => ({
    start: () => { setSubmitError(undefined); setHintError(undefined); return apply({ type: 'start', at: now() }) },
    request: (request: CandidateRequest) => { setHintError(undefined); return apply({ type: 'request', request, at: now() }) },
    activity: (text: string) => apply({ type: 'activity', text, at: now() }),
    interviewerLine: (text: string) => apply({ type: 'interviewer-line', text, at: now() }),
    submit: (answer: AnswerLike) => respond(answer, false),
    skip: () => respond({}, true),
    clearSubmitError: () => setSubmitError(undefined),
    hint: async () => {
      const state = stateRef.current
      const script = scriptRef.current
      const current = state?.current
      if (!state || !script || !current || state.phase !== 'asking') return
      const target = itemFor(script, current)
      if (!script.plan.options.hints) return void apply({ type: 'hint', hint: 'off', at: now() })
      const used = state.hintsUsed[current.itemId] ?? 0
      if (!target || used >= target.hintCount) return void apply({ type: 'hint', hint: 'none', at: now() })
      setHintError(undefined)
      setBusy(true)
      try {
        const hint = await interviewApi.hint(current.itemId, used + 1)
        apply({ type: 'hint', hint: { text: hint.hint, remaining: hint.remaining }, at: now() })
      } catch {
        setHintError('Could not load a hint. Try again.')
      } finally {
        setBusy(false)
      }
    },
    next: async () => { setSubmitError(undefined); setHintError(undefined); return finish(apply({ type: 'next', at: now() })) },
    end: async () => { setSubmitError(undefined); setHintError(undefined); return finish(apply({ type: 'end', at: now() })) },
  }), [apply, finish, respond])

  return {
    local,
    loaded,
    error,
    submitError,
    hintError,
    busy,
    item,
    guided,
    activeDurationMs: loaded?.activeDurationMs ?? 0,
    progress: loaded ? progressOf(loaded.script, loaded.state) : undefined,
    actions,
  }
}

export type InterviewRoomController = ReturnType<typeof useInterviewRoom>
