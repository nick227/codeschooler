import { sfx } from '../../audio'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { checkChallenge } from '@code-trainer/evaluators'
import { DEFAULT_RUNTIME_MANIFEST, type Diagnostic } from '@code-trainer/language-javascript'
import { useAssistantHint, useCurrentUser, useSubmitAttempt } from '@code-trainer/sdk'
import {
  allChecksPassed,
  isFreshRun,
  localRewardDecision,
  resolveSubmissionOutcome,
  summarizeFirstFailure,
  summarizeOutcomesCounts,
  teachingForIncompleteCheck,
  transferSuccessEvidence,
} from './attemptLifecycle'
import { hintErrorMessage, upsertRevealedHint } from './hintState'
import { challengeLanguage, checkContextFor, compileInBrowser, observeLanguageSource, parseSource, typeScriptSyntaxError, usesReact } from './languageTools'
import { localDraftRepository } from './persistence/LocalDraftRepository'
import { localTelemetryRepository } from './persistence/LocalTelemetryRepository'
import { requiresRun, responseForDiagnostic, responseForOutcomes } from './teachingPolicy'
import type { EvaluationState, PublicChallenge, TeachingResponse, WorkspaceViewState } from './workspace.types'

const GENERIC_SYNTAX_ERROR: Diagnostic = { message: 'This code has a syntax error.', raw: 'SyntaxError', line: 1, column: 1, severity: 'error' }

function initialSource(challenge: PublicChallenge): string {
  const draft = localDraftRepository.load(challenge.id)
  return draft?.source ?? challenge.starterCode
}

export function useWorkspaceController(challenge: PublicChallenge) {
  const runtime = challenge.runtime ?? DEFAULT_RUNTIME_MANIFEST
  const language = challengeLanguage(challenge)
  const telemetryContext = useRef({ attemptId: localTelemetryRepository.newAttemptId(), challengeId: challenge.id, challengeRevision: challenge.revision ?? 1 })
  const startedAt = useRef(Date.now())
  const versionRef = useRef(0)
  const evalSeqRef = useRef(0)
  const checkAttempts = useRef(0)
  const runCount = useRef(0)
  const parseOrdinal = useRef(0)
  const lastParseState = useRef<string>()
  const misconceptionCounts = useRef(new Map<string, number>())
  const sourceRef = useRef(initialSource(challenge))
  const activeChallengeIdRef = useRef(challenge.id)
  const hintPendingRef = useRef(false)
  const storedHints = useRef(localDraftRepository.loadStudyHints(challenge.id, challenge.revision))
  const hintLevelRef = useRef(Math.max(0, ...storedHints.current.map((hint) => hint.level)))
  const lastSettledEvalRef = useRef<EvaluationState>({ status: 'idle', seq: 0 })
  const [state, setState] = useState<WorkspaceViewState>(() => ({
    phase: 'editing',
    source: sourceRef.current,
    sourceVersion: 0,
    parseResult: parseSource(sourceRef.current, language),
    observation: observeLanguageSource(sourceRef.current, language),
    outcomes: [],
    evaluation: { status: 'idle', seq: 0 },
    runtime: { visible: false, status: 'idle' },
    hintLevel: hintLevelRef.current,
    hintsUsed: storedHints.current.length,
    hints: storedHints.current,
    hintPending: false,
    saveStatus: 'idle',
  }))
  if (activeChallengeIdRef.current !== challenge.id) {
    activeChallengeIdRef.current = challenge.id
    hintLevelRef.current = 0
    hintPendingRef.current = false
  }
  hintLevelRef.current = Math.max(hintLevelRef.current, state.hintLevel)
  const phaseRef = useRef(state.phase)
  phaseRef.current = state.phase
  const runtimeRef = useRef(state.runtime)
  runtimeRef.current = state.runtime
  const assistantHint = useAssistantHint()
  const submitAttempt = useSubmitAttempt()
  const currentUser = useCurrentUser()

  const freshRun = isFreshRun(state.runtime, state.sourceVersion)
  const allPassed = allChecksPassed(state.outcomes)
  const runRequired = requiresRun(challenge)
  const isTransfer = challenge.evidence?.role === 'transfer'
  const isStale =
    state.evaluation.status !== 'idle' &&
    state.evaluation.status !== 'running' &&
    state.evaluation.sourceVersion !== state.sourceVersion

  useEffect(() => {
    localTelemetryRepository.record(telemetryContext.current, { name: 'challenge_started', data: { evidenceRole: challenge.evidence?.role } })
  }, [challenge.evidence?.role])

  useEffect(() => {
    const stateKey = state.observation.state
    if (lastParseState.current === stateKey) return
    lastParseState.current = stateKey
    localTelemetryRepository.record(telemetryContext.current, { name: 'meaningful_parse_state', data: { stateKey, ordinal: ++parseOrdinal.current } })
  }, [state.observation.state])

  const changeSource = useCallback((source: string) => {
    const sourceVersion = ++versionRef.current
    sourceRef.current = source
    const parseResult = parseSource(source, language)
    const observation = observeLanguageSource(source, language)
    setState((current) => ({
      ...current,
      phase: 'editing',
      source,
      sourceVersion,
      parseResult,
      observation,
      evaluation: current.evaluation.status === 'running' ? lastSettledEvalRef.current : current.evaluation,
      teaching: undefined,
      saveStatus: 'idle',
    }))
  }, [language])

  useEffect(() => {
    if (language !== 'typescript') return
    const version = state.sourceVersion
    const source = state.source
    const timer = setTimeout(() => {
      void compileInBrowser(source, { environment: runtime.environment === 'dom' ? 'dom' : 'worker', react: usesReact(challenge) })
        .then((result) => {
          if (versionRef.current !== version) return
          setState((current) => ({ ...current, typeDiagnostics: result.diagnostics }))
        })
        .catch(() => { /* the next Run or Submit reports compiler failures */ })
    }, 400)
    return () => clearTimeout(timer)
  }, [challenge, language, runtime.environment, state.source, state.sourceVersion])

  const recordMisconception = useCallback((response: TeachingResponse | undefined) => {
    if (!response || (response.kind !== 'diagnostic' && response.kind !== 'hint')) return
    const count = (misconceptionCounts.current.get(response.key) ?? 0) + 1
    misconceptionCounts.current.set(response.key, count)
    if (count === 2) {
      localTelemetryRepository.record(telemetryContext.current, {
        name: 'repeated_misconception',
        data: { misconceptionKey: response.key, occurrenceCount: count },
      })
    }
  }, [])

  useEffect(() => {
    if (!currentUser.data || versionRef.current !== 0) return
    let active = true
    void fetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:3001'}/drafts/${challenge.id}`, { credentials: 'include' })
      .then(async (response) => response.ok ? (await response.json() as { data: { source: string; updatedAt: string } | null }).data : null)
      .then((serverDraft) => {
        if (!active || !serverDraft || versionRef.current !== 0) return
        const localDraft = localDraftRepository.load(challenge.id)
        if (localDraft && new Date(localDraft.updatedAt) >= new Date(serverDraft.updatedAt)) return
        changeSource(serverDraft.source)
      }).catch(() => { /* local draft remains authoritative while offline */ })
    return () => { active = false }
  }, [challenge.id, changeSource, currentUser.data])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localDraftRepository.save(challenge.id, challenge.revision ?? 1, state.source)
        if (currentUser.data) {
          void fetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:3001'}/drafts/${challenge.id}`, {
            method: 'PUT', credentials: 'include', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ contentRevision: challenge.revision ?? 1, source: state.source, updatedAt: new Date().toISOString() }),
          })
        }
        setState((current) => current.sourceVersion === state.sourceVersion ? { ...current, saveStatus: 'saved' } : current)
      } catch {
        setState((current) => ({ ...current, saveStatus: 'error' }))
      }
    }, 750)
    return () => window.clearTimeout(timer)
  }, [challenge.id, challenge.revision, currentUser.data, state.source, state.sourceVersion])

  useEffect(() => {
    const save = () => {
      try { localDraftRepository.save(challenge.id, challenge.revision ?? 1, sourceRef.current) } catch { /* local recovery is best effort */ }
    }
    window.addEventListener('pagehide', save)
    return () => window.removeEventListener('pagehide', save)
  }, [challenge.id, challenge.revision])

  const persistBeforeAction = useCallback(() => {
    try { localDraftRepository.save(challenge.id, challenge.revision ?? 1, sourceRef.current) } catch { /* shown by regular autosave */ }
  }, [challenge.id, challenge.revision])

  const showSyntaxBlock = useCallback((action: 'run' | 'submit', source: string, version: number, diagnostic: Diagnostic) => {
    const seq = ++evalSeqRef.current
    const evalState: EvaluationState = { status: 'blocked-syntax', action, sourceVersion: version, diagnostic, seq }
    lastSettledEvalRef.current = evalState
    const teaching = responseForDiagnostic(source, diagnostic)
    recordMisconception(teaching)
    setState((current) => ({
      ...current,
      phase: 'feedback',
      parseResult: { valid: false, diagnostic },
      evaluation: evalState,
      submission: {
        kind: 'blocked',
        title: action === 'run' ? 'Syntax error prevented your code from running' : 'Syntax error prevented submission',
        detail: `Line ${diagnostic.line}, column ${diagnostic.column}: ${diagnostic.message}`,
        seq,
      },
      runtime: { visible: true, status: 'syntax-error', diagnostic, sourceVersion: version },
      teaching,
    }))
  }, [recordMisconception])

  const run = useCallback(async () => {
    runCount.current += 1
    persistBeforeAction()
    const source = sourceRef.current
    const version = versionRef.current
    const parsed = parseSource(source, language)
    if (!parsed.valid) {
      localTelemetryRepository.record(telemetryContext.current, { name: 'run', data: { runCount: runCount.current, succeeded: false } })
      showSyntaxBlock('run', source, version, parsed.diagnostic ?? GENERIC_SYNTAX_ERROR)
      return
    }

    const startSeq = ++evalSeqRef.current
    setState((current) => ({
      ...current,
      phase: 'running',
      evaluation: { status: 'running', action: 'run', seq: startSeq },
      runtime: { ...current.runtime, visible: true, status: 'running' },
    }))
    const executionOptions = { timeoutMs: runtime.timeoutMs, maxOutputBytes: runtime.maxOutputBytes, capabilities: runtime.capabilities }
    const checked = await checkChallenge(source, challenge as never, {
      lastSuccessfulRunSource: source,
      executionOptions,
      ...checkContextFor(language, challenge),
    })
    const typeSyntaxError = typeScriptSyntaxError(checked.typeDiagnostics)
    localTelemetryRepository.record(telemetryContext.current, { name: 'run', data: { runCount: runCount.current, succeeded: checked.execution.success && !typeSyntaxError } })
    if (versionRef.current !== version) return
    if (checked.typeDiagnostics) setState((current) => ({ ...current, typeDiagnostics: checked.typeDiagnostics }))
    if (typeSyntaxError) {
      showSyntaxBlock('run', source, version, typeSyntaxError)
      return
    }

    const seq = ++evalSeqRef.current
    if (!checked.execution.success) {
      const errMessage = checked.execution.error?.message ?? 'This program could not run yet.'
      const evalState: EvaluationState = {
        status: 'blocked-runtime',
        action: 'run',
        sourceVersion: version,
        error: {
          message: errMessage,
          raw: checked.execution.error?.raw ?? errMessage,
          ...(checked.execution.timedOut ? { timedOut: true } : {}),
        },
        logs: checked.execution.logs,
        outputTruncated: checked.execution.outputTruncated,
        seq,
      }
      lastSettledEvalRef.current = evalState
      setState((current) => ({
        ...current,
        phase: 'feedback',
        evaluation: evalState,
        submission: {
          kind: 'blocked',
          title: checked.execution.timedOut ? 'Execution timed out' : 'Runtime error prevented tests from running',
          detail: errMessage,
          seq,
        },
        runtime: { visible: true, status: 'error', result: checked.execution },
        teaching: { key: 'runtime.error', kind: 'diagnostic', message: errMessage },
      }))
      return
    }

    const evalState: EvaluationState = {
      status: 'evaluated',
      action: 'run',
      sourceVersion: version,
      durationMs: checked.execution.durationMs,
      seq,
    }
    lastSettledEvalRef.current = evalState
    const passedSummary = summarizeOutcomesCounts(checked.outcomes)
    const firstFailure = summarizeFirstFailure(checked.outcomes)
    setState((current) => ({
      ...current,
      phase: 'editing',
      outcomes: checked.outcomes,
      evaluation: evalState,
      submission: checked.checksPassed
        ? {
            kind: 'run-passed',
            title: `${passedSummary} locally`,
            detail: 'Click Submit to verify and record completion.',
            seq,
          }
        : {
            kind: 'run-failed',
            title: passedSummary,
            ...(firstFailure ? { detail: firstFailure } : {}),
            seq,
          },
      runtime: { visible: true, status: 'success', result: checked.execution, sourceVersion: version },
      teaching: responseForOutcomes(source, challenge, checked.outcomes, true) ?? {
        key: 'run.success',
        kind: 'acknowledgement',
        message: checked.checksPassed ? 'All tests pass locally. Submit when ready.' : passedSummary,
      },
    }))
  }, [challenge, language, persistBeforeAction, recordMisconception, runtime, showSyntaxBlock])

  const check = useCallback(async () => {
    checkAttempts.current += 1
    persistBeforeAction()
    const checkedSource = sourceRef.current
    const checkedVersion = versionRef.current
    const parsed = parseSource(checkedSource, language)
    if (!parsed.valid) {
      localTelemetryRepository.record(telemetryContext.current, { name: 'check_attempt', data: { attemptCount: checkAttempts.current, checksPassed: 0, checksTotal: Math.max(1, challenge.checks.length) } })
      showSyntaxBlock('submit', checkedSource, checkedVersion, parsed.diagnostic ?? GENERIC_SYNTAX_ERROR)
      return
    }

    const hadFreshRun = isFreshRun(runtimeRef.current, checkedVersion)
    const startSeq = ++evalSeqRef.current
    setState((current) => ({
      ...current,
      phase: 'checking',
      evaluation: { status: 'running', action: 'submit', seq: startSeq },
    }))
    const checked = await checkChallenge(checkedSource, challenge as never, {
      lastSuccessfulRunSource: hadFreshRun ? checkedSource : undefined,
      executionOptions: { timeoutMs: runtime.timeoutMs, maxOutputBytes: runtime.maxOutputBytes, capabilities: runtime.capabilities },
      ...checkContextFor(language, challenge),
    })
    const typeSyntaxError = typeScriptSyntaxError(checked.typeDiagnostics)
    if (typeSyntaxError) {
      localTelemetryRepository.record(telemetryContext.current, { name: 'check_attempt', data: { attemptCount: checkAttempts.current, checksPassed: 0, checksTotal: Math.max(1, challenge.checks.length) } })
      if (versionRef.current === checkedVersion) showSyntaxBlock('submit', checkedSource, checkedVersion, typeSyntaxError)
      return
    }
    localTelemetryRepository.record(telemetryContext.current, { name: 'check_attempt', data: { attemptCount: checkAttempts.current, checksPassed: checked.outcomes.filter((outcome) => outcome.passed).length, checksTotal: Math.max(1, challenge.checks.length) } })
    checked.outcomes.forEach((outcome, index) => {
      if (outcome.passed) return
      const misconceptionKey = `check.${index}.not-passed`
      const occurrenceCount = (misconceptionCounts.current.get(misconceptionKey) ?? 0) + 1
      misconceptionCounts.current.set(misconceptionKey, occurrenceCount)
      if (occurrenceCount >= 2) localTelemetryRepository.record(telemetryContext.current, { name: 'repeated_misconception', data: { misconceptionKey, occurrenceCount } })
    })
    if (versionRef.current !== checkedVersion) return

    const seq = ++evalSeqRef.current
    if (!checked.execution.success) {
      const errMessage = checked.execution.error?.message ?? 'This program could not be checked yet.'
      const evalState: EvaluationState = {
        status: 'blocked-runtime',
        action: 'submit',
        sourceVersion: checkedVersion,
        error: {
          message: errMessage,
          raw: checked.execution.error?.raw ?? errMessage,
          ...(checked.execution.timedOut ? { timedOut: true } : {}),
        },
        logs: checked.execution.logs,
        outputTruncated: checked.execution.outputTruncated,
        seq,
      }
      lastSettledEvalRef.current = evalState
      const teaching = teachingForIncompleteCheck({
        challenge,
        source: checkedSource,
        outcomes: [],
        freshRun: hadFreshRun,
        runRequired: false,
        executionSuccess: false,
        executionErrorMessage: errMessage,
      })
      recordMisconception(teaching)
      setState((current) => ({
        ...current,
        phase: 'feedback',
        evaluation: evalState,
        submission: {
          kind: 'blocked',
          title: checked.execution.timedOut ? 'Execution timed out' : 'Runtime error prevented tests from running',
          detail: errMessage,
          seq,
        },
        runtime: { visible: true, status: 'error', result: checked.execution },
        teaching,
      }))
      return
    }

    const evalState: EvaluationState = {
      status: 'evaluated',
      action: 'submit',
      sourceVersion: checkedVersion,
      durationMs: checked.execution.durationMs,
      seq,
    }
    lastSettledEvalRef.current = evalState
    const nextRuntime: WorkspaceViewState['runtime'] = {
      visible: true,
      status: 'success',
      result: checked.execution,
      sourceVersion: hadFreshRun ? checkedVersion : currentVersionIfMatching(runtimeRef.current, checkedVersion),
    }

    if (!checked.complete) {
      const teaching = teachingForIncompleteCheck({
        challenge,
        source: checkedSource,
        outcomes: checked.outcomes,
        freshRun: hadFreshRun,
        runRequired: Boolean(checked.runRequired),
        executionSuccess: true,
      })
      recordMisconception(teaching)
      const countsSummary = summarizeOutcomesCounts(checked.outcomes)
      const firstFailure = summarizeFirstFailure(checked.outcomes)
      setState((current) => ({
        ...current,
        phase: 'feedback',
        outcomes: checked.outcomes,
        evaluation: evalState,
        submission: checked.runRequired
          ? {
              kind: 'submit-needs-run',
              title: 'All tests passed — run your code first',
              detail: 'This challenge requires running your current code before completing. Click Run, then Submit.',
              seq,
            }
          : {
              kind: 'submit-failed',
              title: countsSummary,
              ...(firstFailure ? { detail: firstFailure } : {}),
              seq,
            },
        runtime: nextRuntime,
        teaching,
      }))
      return
    }

    const authenticated = Boolean(currentUser.data)
    const rewards = localRewardDecision({ authenticated, isTransfer: Boolean(isTransfer) })
    let locallyNew = false
    let localSaveFailed = false
    if (rewards.writeLocalReward) {
      try {
        locallyNew = localDraftRepository.markCompleted(challenge.id, challenge.reward.xp)
      } catch {
        localSaveFailed = true
      }
    }
    if (rewards.writeAnonymousTransferEvidence) {
      try {
        localDraftRepository.recordEvidence(transferSuccessEvidence({
          challengeId: challenge.id,
          contentRevision: challenge.revision ?? 1,
          hintsUsed: state.hintsUsed,
          attempts: checkAttempts.current,
        }))
      } catch {
        // Local evidence persistence failure is non-blocking.
      }
    }

    let submitResult: {
      authoritative: { complete: boolean }
      newlyCompleted: boolean
      xpJustAwarded: number
    } | null = null
    let submitFailed = false
    if (authenticated) {
      try {
        const result = await submitAttempt.mutateAsync({
          clientAttemptId: crypto.randomUUID(),
          challengeId: challenge.id,
          source: checkedSource,
          hintsUsed: state.hintsUsed,
          durationMs: Date.now() - startedAt.current,
          ...(hadFreshRun ? { lastSuccessfulRunSource: checkedSource } : {}),
        })
        submitResult = result ?? null
      } catch {
        submitFailed = true
      }
    }

    const outcome = resolveSubmissionOutcome({
      authenticated,
      isTransfer: Boolean(isTransfer),
      locallyNew,
      localSaveFailed,
      challengeXp: challenge.reward.xp,
      submitResult,
      submitFailed,
    })
    if (outcome.status === 'server-rejected' || outcome.status === 'verification-offline') {
      setState((current) => ({
        ...current,
        phase: 'feedback',
        outcomes: checked.outcomes,
        evaluation: evalState,
        submission: outcome.status === 'server-rejected'
          ? { kind: 'submit-server-rejected', title: 'Server verification failed', detail: outcome.teaching.message, seq }
          : { kind: 'submit-offline', title: 'Could not save progress to your account', detail: outcome.teaching.message, seq },
        runtime: nextRuntime,
        teaching: outcome.teaching,
      }))
      return
    }

    const durationMs = Date.now() - startedAt.current
    if (outcome.recordTransferTelemetry) {
      localTelemetryRepository.record(telemetryContext.current, {
        name: 'transfer_result',
        data: {
          sequenceId: challenge.evidence!.sequenceId,
          outcome: state.hintLevel === 0 ? 'independent' : 'with-hints',
          hintLevelUsed: state.hintLevel,
          checkAttemptCount: checkAttempts.current,
        },
      })
    }
    localTelemetryRepository.record(telemetryContext.current, { name: 'completion', data: { checkAttemptCount: checkAttempts.current, hintLevelUsed: state.hintLevel, durationMs } })
    if (outcome.completion.newlyCompleted) {
      localTelemetryRepository.record(telemetryContext.current, { name: 'time_to_first_success', data: { durationMs } })
    }
    const countsSummary = summarizeOutcomesCounts(checked.outcomes)
    const banner = outcome.persistence === 'account'
      ? {
          kind: 'submit-saved-account' as const,
          title: `${countsSummary} · Progress saved`,
          ...(outcome.completion.xpAwarded > 0 ? { detail: `+${outcome.completion.xpAwarded} XP earned.` } : {}),
          seq,
        }
      : outcome.persistence === 'local'
        ? {
            kind: 'submit-saved-local' as const,
            title: `${countsSummary} · Saved on this device`,
            detail: outcome.completion.xpAwarded > 0
              ? `+${outcome.completion.xpAwarded} XP saved locally. Sign in to sync progress across devices.`
              : 'Sign in to sync progress across devices.',
            seq,
          }
        : {
            kind: 'submit-save-failed' as const,
            title: `${countsSummary} · Could not save locally`,
            detail: 'All tests passed, but local browser storage could not be written.',
            seq,
          }

    setState((current) => {
      phaseRef.current = 'complete'
      return {
        ...current,
        phase: 'complete',
        hintError: undefined,
        outcomes: checked.outcomes,
        evaluation: evalState,
        submission: banner,
        runtime: nextRuntime,
        completion: outcome.completion,
        teaching: { key: 'challenge.complete', kind: 'complete', message: `You completed ${challenge.title}.` },
      }
    })
  }, [challenge, currentUser.data, isTransfer, language, persistBeforeAction, recordMisconception, runtime, showSyntaxBlock, state.hintLevel, state.hintsUsed, submitAttempt])

  const requestHint = useCallback(async (reveal = false) => {
    const isComplete = () => phaseRef.current === 'complete'
    if (hintPendingRef.current || (isComplete() && !reveal)) return
    const currentLevel = Math.max(0, ...state.hints.filter((hint) => hint.level < 4).map((hint) => hint.level))
    if ((!reveal && currentLevel >= 3) || (reveal && state.hints.some((hint) => hint.level === 4))) return

    hintPendingRef.current = true
    setState((current) => ({ ...current, hintPending: true, hintError: undefined }))

    try {
      const result = await assistantHint.mutateAsync({
        challengeId: challenge.id,
        source: sourceRef.current,
        diagnosticMessage: state.parseResult.diagnostic?.message,
        runtimeErrorMessage: state.runtime.result?.error?.message,
        checkOutcomes: state.outcomes.map(({ label, passed }) => ({ label, passed })),
        previousHintLevel: currentLevel,
        userRequestedReveal: reveal,
      })
      if (!result) throw new Error('No hint response')
      if (isComplete() && !reveal) {
        setState((current) => (current.hintPending ? { ...current, hintPending: false, hintError: undefined } : current))
        return
      }
      hintLevelRef.current = Math.max(hintLevelRef.current, result.level)
      setState((current) => {
        if (current.phase === 'complete' && !reveal) {
          return { ...current, hintPending: false, hintError: undefined }
        }
        const nextHints = upsertRevealedHint(current.hints, { level: result.level, message: result.message })
        localDraftRepository.saveStudyHints(challenge.id, challenge.revision, nextHints)
        return {
          ...current,
          hintLevel: Math.max(current.hintLevel, result.level),
          hintsUsed: nextHints.length,
          hints: nextHints,
          hintPending: false,
          hintError: undefined,
          teaching: { key: `hint.${result.level}`, kind: 'hint', message: result.message },
        }
      })
      localTelemetryRepository.record(telemetryContext.current, { name: 'hint_level_used', data: { level: result.level } })
    } catch {
      setState((current) => ({
        ...current,
        hintPending: false,
        hintError: hintErrorMessage(reveal),
      }))
    } finally {
      hintPendingRef.current = false
    }
  }, [assistantHint, challenge.id, challenge.revision, state.hints, state.outcomes, state.parseResult.diagnostic?.message, state.runtime.result?.error?.message])

  const reset = useCallback(() => {
    sfx.emit('challenge.reset')
    persistBeforeAction()
    changeSource(challenge.starterCode)
  }, [challenge.starterCode, changeSource, persistBeforeAction])

  return useMemo(
    () => ({ state, freshRun, allPassed, runRequired, isStale, changeSource, run, check, requestHint, reset }),
    [state, freshRun, allPassed, runRequired, isStale, changeSource, run, check, requestHint, reset],
  )
}

function currentVersionIfMatching(runtime: WorkspaceViewState['runtime'], version: number): number | undefined {
  return runtime.status === 'success' && runtime.sourceVersion === version ? version : undefined
}
