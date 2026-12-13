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
import { runBrowserChecks } from './activities/codingChecks'
import { interviewStore, isLocalSessionId } from './interviewStore'

type Loaded = { script: InterviewScript; state: InterviewState; startedAt: string }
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
  const [busy, setBusy] = useState(false)
  const stateRef = useRef<InterviewState>()
  const scriptRef = useRef<InterviewScript>()
  const syncTimer = useRef<number>()
  const syncedLength = useRef(0)

  useEffect(() => {
    let cancelled = false
    setLoaded(undefined)
    setError(undefined)
    if (local) {
      const stored = interviewStore.load(sessionId)
      if (!stored) setError('This interview is not on this device.')
      else setLoaded({ script: stored.script, state: stored.state, startedAt: stored.startedAt })
      return
    }
    interviewApi.getSession(sessionId).then((detail) => {
      if (cancelled) return
      const cached = interviewStore.load(sessionId)
      const completed = detail.session.status === 'completed'
      const state = cached && !completed && cached.state.transcript.length >= detail.transcript.length
        ? cached.state
        : resumeInterviewState(detail.script, { transcript: detail.transcript, responses: detail.responses, currentIndex: detail.session.currentIndex, completed })
      syncedLength.current = detail.transcript.length
      setLoaded({ script: detail.script, state, startedAt: detail.session.startedAt })
    }).catch((cause: unknown) => {
      if (!cancelled) setError(cause instanceof Error && cause.message !== 'Request failed' ? cause.message : 'This interview could not be loaded.')
    })
    return () => { cancelled = true }
  }, [local, sessionId])

  stateRef.current = loaded?.state
  scriptRef.current = loaded?.script

  const flushTranscript = useCallback(() => {
    const state = stateRef.current
    if (local || !state || state.transcript.length === syncedLength.current) return
    syncedLength.current = state.transcript.length
    void interviewApi.saveTranscript(sessionId, state.transcript, state.current?.stepIndex ?? 0).catch(() => { syncedLength.current = 0 })
  }, [local, sessionId])

  useEffect(() => {
    window.addEventListener('pagehide', flushTranscript)
    return () => { window.removeEventListener('pagehide', flushTranscript); window.clearTimeout(syncTimer.current); flushTranscript() }
  }, [flushTranscript])

  const apply = useCallback((event: InterviewEvent) => {
    const script = scriptRef.current
    const previous = stateRef.current
    if (!script || !previous) return previous
    const next = reduceInterview(script, previous, event)
    if (next === previous) return previous
    stateRef.current = next
    setLoaded((current) => (current ? { ...current, state: next } : current))
    const stored = interviewStore.load(sessionId)
    interviewStore.save({ id: sessionId, kind: local ? 'local' : 'saved', script, state: next, startedAt: loaded?.startedAt ?? now(), updatedAt: now(), ...(stored?.savedAs ? { savedAs: stored.savedAs } : {}) })
    if (!local) {
      window.clearTimeout(syncTimer.current)
      syncTimer.current = window.setTimeout(flushTranscript, TRANSCRIPT_SYNC_MS)
    }
    return next
  }, [flushTranscript, loaded?.startedAt, local, sessionId])

  const item = useMemo(() => (loaded ? itemFor(loaded.script, loaded.state.current) : undefined), [loaded])
  const guided = loaded?.script.plan.options.mode === 'guided'

  const evaluate = useCallback(async (input: InterviewResponseInput): Promise<InterviewEvaluation> => {
    if (local) return interviewApi.evaluate(input, guided)
    return interviewApi.recordResponse(sessionId, input)
  }, [guided, local, sessionId])

  const respond = useCallback(async (answer: AnswerLike, skipped: boolean) => {
    const state = stateRef.current
    const current = state?.current
    if (!state || !current || state.phase !== 'asking') return
    const asked = state.askedAt[current.itemId]
    const item = scriptRef.current ? itemFor(scriptRef.current, current) : undefined
    setBusy(true)
    // Anonymous coding answers are checked here in the browser sandbox; signed-in
    // sessions are judged by the server's QuickJS authority instead.
    if (local && !skipped && item?.format === 'coding' && item.challenge && answer.source !== undefined) {
      try {
        answer = { ...answer, checks: (await runBrowserChecks(item.challenge as never, answer.source)).checks.map((check) => check.passed) }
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
      apply({ type: 'evaluation-failed', message: `Your answer could not be checked (${cause instanceof Error ? cause.message : 'network error'}). Try submitting again.`, at: now() })
    } finally {
      setBusy(false)
    }
  }, [apply, evaluate, local])

  const finish = useCallback(async (state: InterviewState | undefined) => {
    if (!state || state.phase !== 'complete' || local) return
    window.clearTimeout(syncTimer.current)
    syncedLength.current = state.transcript.length
    await interviewApi.complete(sessionId, state.transcript).catch(() => undefined)
  }, [local, sessionId])

  const actions = useMemo(() => ({
    start: () => apply({ type: 'start', at: now() }),
    request: (request: CandidateRequest) => apply({ type: 'request', request, at: now() }),
    activity: (text: string) => apply({ type: 'activity', text, at: now() }),
    interviewerLine: (text: string) => apply({ type: 'interviewer-line', text, at: now() }),
    submit: (answer: AnswerLike) => respond(answer, false),
    skip: () => respond({}, true),
    hint: async () => {
      const state = stateRef.current
      const script = scriptRef.current
      const current = state?.current
      if (!state || !script || !current || state.phase !== 'asking') return
      const target = itemFor(script, current)
      if (!script.plan.options.hints) return void apply({ type: 'hint', hint: 'off', at: now() })
      const used = state.hintsUsed[current.itemId] ?? 0
      if (!target || used >= target.hintCount) return void apply({ type: 'hint', hint: 'none', at: now() })
      setBusy(true)
      try {
        const hint = await interviewApi.hint(current.itemId, used + 1)
        apply({ type: 'hint', hint: { text: hint.hint, remaining: hint.remaining }, at: now() })
      } catch {
        apply({ type: 'activity', text: 'The hint could not be loaded. Try again.', at: now() })
      } finally {
        setBusy(false)
      }
    },
    next: async () => finish(apply({ type: 'next', at: now() })),
    end: async () => finish(apply({ type: 'end', at: now() })),
  }), [apply, finish, respond])

  return {
    local,
    loaded,
    error,
    busy,
    item,
    guided,
    progress: loaded ? progressOf(loaded.script, loaded.state) : undefined,
    actions,
  }
}

export type InterviewRoomController = ReturnType<typeof useInterviewRoom>
