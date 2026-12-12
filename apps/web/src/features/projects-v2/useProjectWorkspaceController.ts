import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { checkChallenge, runProgram } from '@code-trainer/evaluators'
import { DEFAULT_RUNTIME_MANIFEST, executeDom, observeSource, parse } from '@code-trainer/language-javascript'
import {
  buildPreviewDocument,
  createLocalProjectDraftStore,
  linkProjectModules,
  tipCalculatorEntryForChallenge,
  TIP_CALCULATOR_STARTER_FILES,
  VirtualFileSystem,
  type ProjectSnapshot,
} from '@code-trainer/project-runtime'
import { useAssistantHint, useCurrentUser, useSubmitAttempt } from '@code-trainer/sdk'
import {
  localRewardDecision,
  resolveSubmissionOutcome,
  teachingForIncompleteCheck,
} from '../workspace/attemptLifecycle'
import { localDraftRepository } from '../workspace/persistence/LocalDraftRepository'
import { localTelemetryRepository } from '../workspace/persistence/LocalTelemetryRepository'
import type { PublicChallenge, TeachingResponse, WorkspaceViewState } from '../workspace/workspace.types'
import type { TipMilestone } from './tipPilotMeta'

const draftStore = createLocalProjectDraftStore()
const PROJECT_ID = 'js-project-tip-calculator'

function loadSnapshot(contentRevision: number): ProjectSnapshot {
  const existing = draftStore.load(PROJECT_ID)
  if (existing) return existing
  return new VirtualFileSystem(TIP_CALCULATOR_STARTER_FILES).toSnapshot({
    projectId: PROJECT_ID,
    contentRevision,
    openPaths: ['/js/calc.js', '/js/main.js', '/index.html', '/styles.css'],
    activePath: '/js/calc.js',
  })
}

export function useProjectWorkspaceController(
  milestones: TipMilestone[],
  challengesById: Record<string, PublicChallenge>,
  initialChallengeId: string,
) {
  const [milestoneChallengeId, setMilestoneChallengeId] = useState(initialChallengeId)
  const challenge = challengesById[milestoneChallengeId]
  const runtime = challenge?.runtime ?? DEFAULT_RUNTIME_MANIFEST

  const snapshotRef = useRef(loadSnapshot(challenge?.revision ?? 1))
  const vfsRef = useRef(VirtualFileSystem.fromSnapshot(snapshotRef.current))
  const [snapshot, setSnapshot] = useState(snapshotRef.current)
  const saveTimer = useRef(0)
  const sourceVersionRef = useRef(0)
  const checkAttempts = useRef(0)
  const startedAt = useRef(Date.now())
  const lastLinkedRun = useRef<string | undefined>()
  const telemetryContext = useRef({
    attemptId: localTelemetryRepository.newAttemptId(),
    challengeId: milestoneChallengeId,
    challengeRevision: challenge?.revision ?? 1,
  })

  const readActive = () => {
    try {
      return vfsRef.current.readFile(snapshot.activePath)
    } catch {
      return ''
    }
  }

  const [state, setState] = useState<WorkspaceViewState>(() => {
    const source = readActive()
    const parseTarget = wrapForParse(source, snapshot.activePath)
    return {
      phase: 'editing',
      source,
      sourceVersion: 0,
      parseResult: parse(parseTarget),
      observation: observeSource(parseTarget),
      outcomes: [],
      runtime: { visible: false, status: 'idle' },
      hintLevel: 0,
      hintsUsed: 0,
      saveStatus: 'idle',
    }
  })

  const [previewDoc, setPreviewDoc] = useState<string | null>(null)
  const [previewStatus, setPreviewStatus] = useState<'idle' | 'ready' | 'error'>('idle')
  const [previewMessage, setPreviewMessage] = useState<string | undefined>()

  const assistantHint = useAssistantHint()
  const submitAttempt = useSubmitAttempt()
  const currentUser = useCurrentUser()

  useEffect(() => {
    telemetryContext.current = {
      attemptId: localTelemetryRepository.newAttemptId(),
      challengeId: milestoneChallengeId,
      challengeRevision: challenge?.revision ?? 1,
    }
    startedAt.current = Date.now()
    checkAttempts.current = 0
    lastLinkedRun.current = undefined
    setState((current) => ({
      ...current,
      phase: 'editing',
      outcomes: [],
      teaching: undefined,
      hintLevel: 0,
      hintsUsed: 0,
      completion: undefined,
      runtime: { visible: false, status: 'idle' },
    }))
  }, [milestoneChallengeId, challenge?.revision])

  const commitSnapshot = useCallback((next: ProjectSnapshot, debounceMs = 0) => {
    snapshotRef.current = next
    setSnapshot(next)
    window.clearTimeout(saveTimer.current)
    const save = () => {
      draftStore.save(next)
      setState((current) => ({ ...current, saveStatus: 'saved' }))
    }
    if (debounceMs <= 0) save()
    else saveTimer.current = window.setTimeout(save, debounceMs)
  }, [])

  const linkedSourceForChallenge = useCallback(() => {
    if (!challenge) throw new Error('Challenge not loaded')
    const entry = tipCalculatorEntryForChallenge(challenge.id)
    return linkProjectModules(vfsRef.current, entry.entryPath)
  }, [challenge])

  const refreshPreview = useCallback(() => {
    try {
      setPreviewDoc(buildPreviewDocument(vfsRef.current))
      setPreviewStatus('ready')
      setPreviewMessage(undefined)
    } catch (error) {
      setPreviewStatus('error')
      setPreviewMessage(error instanceof Error ? error.message : String(error))
    }
  }, [])

  const openPath = useCallback((path: string) => {
    const content = vfsRef.current.readFile(path)
    const openPaths = snapshot.openPaths.includes(path) ? snapshot.openPaths : [...snapshot.openPaths, path]
    commitSnapshot(vfsRef.current.toSnapshot({
      projectId: PROJECT_ID,
      contentRevision: challenge?.revision ?? 1,
      openPaths,
      activePath: path,
    }))
    const parseTarget = wrapForParse(content, path)
    setState((current) => ({
      ...current,
      source: content,
      parseResult: parse(parseTarget),
      observation: observeSource(parseTarget),
      outcomes: [],
      teaching: undefined,
      phase: 'editing',
    }))
  }, [challenge?.revision, commitSnapshot, snapshot.openPaths])

  const closePath = useCallback((path: string) => {
    if (snapshot.openPaths.length <= 1) return
    const openPaths = snapshot.openPaths.filter((item) => item !== path)
    const activePath = snapshot.activePath === path ? openPaths[0]! : snapshot.activePath
    commitSnapshot(vfsRef.current.toSnapshot({
      projectId: PROJECT_ID,
      contentRevision: challenge?.revision ?? 1,
      openPaths,
      activePath,
    }))
    if (activePath !== snapshot.activePath) openPath(activePath)
  }, [challenge?.revision, commitSnapshot, openPath, snapshot.activePath, snapshot.openPaths])

  const changeActiveFile = useCallback((content: string) => {
    const path = snapshotRef.current.activePath
    vfsRef.current.writeFile(path, content)
    const sourceVersion = ++sourceVersionRef.current
    const parseTarget = wrapForParse(content, path)
    setState((current) => ({
      ...current,
      phase: 'editing',
      source: content,
      sourceVersion,
      parseResult: parse(parseTarget),
      observation: observeSource(parseTarget),
      outcomes: [],
      teaching: undefined,
      saveStatus: 'idle',
      runtime: current.runtime.visible ? { ...current.runtime, status: 'idle' } : current.runtime,
    }))
    commitSnapshot(vfsRef.current.toSnapshot({
      projectId: PROJECT_ID,
      contentRevision: challenge?.revision ?? 1,
      openPaths: snapshotRef.current.openPaths,
      activePath: path,
    }), 250)
  }, [challenge?.revision, commitSnapshot])

  const run = useCallback(async () => {
    if (!challenge) return
    setState((current) => ({ ...current, phase: 'running', runtime: { visible: true, status: 'running', logs: [] } }))
    try {
      const linked = linkedSourceForChallenge()
      lastLinkedRun.current = linked.source
      const execution = challenge.runtime?.environment === 'dom'
        ? await executeDom(linked.source, {
            timeoutMs: runtime.timeoutMs,
            maxOutputBytes: runtime.maxOutputBytes,
            capabilities: runtime.capabilities,
          })
        : await runProgram(linked.source, {
            timeoutMs: runtime.timeoutMs,
            maxOutputBytes: runtime.maxOutputBytes,
            capabilities: runtime.capabilities,
          })
      refreshPreview()
      setState((current) => ({
        ...current,
        phase: 'editing',
        runtime: {
          visible: true,
          status: execution.success ? 'success' : 'error',
          logs: execution.logs.length > 0 ? execution.logs : ['Preview updated from project files.'],
          sourceVersion: current.sourceVersion,
          result: execution,
        },
      }))
    } catch (error) {
      setPreviewStatus('error')
      setPreviewMessage(error instanceof Error ? error.message : String(error))
      setState((current) => ({
        ...current,
        phase: 'feedback',
        teaching: { key: 'runtime.error', kind: 'diagnostic', message: error instanceof Error ? error.message : String(error) },
        runtime: {
          visible: true,
          status: 'error',
          logs: [error instanceof Error ? error.message : String(error)],
          sourceVersion: current.sourceVersion,
        },
      }))
    }
  }, [challenge, linkedSourceForChallenge, refreshPreview, runtime])

  const check = useCallback(async () => {
    if (!challenge) return
    checkAttempts.current += 1
    setState((current) => ({ ...current, phase: 'checking' }))
    const linked = linkedSourceForChallenge()
    const freshRun = state.runtime.status === 'success' && state.runtime.sourceVersion === state.sourceVersion
    const checked = await checkChallenge(linked.source, challenge as never, {
      lastSuccessfulRunSource: freshRun ? lastLinkedRun.current : undefined,
      executionOptions: {
        timeoutMs: runtime.timeoutMs,
        maxOutputBytes: runtime.maxOutputBytes,
        capabilities: runtime.capabilities,
      },
    })

    if (!checked.execution.success || !checked.complete) {
      const teaching = teachingForIncompleteCheck({
        challenge,
        source: linked.source,
        outcomes: checked.outcomes,
        freshRun,
        runRequired: Boolean(checked.runRequired),
        executionSuccess: checked.execution.success,
        executionErrorMessage: checked.execution.error?.message,
      })
      setState((current) => ({
        ...current,
        phase: 'feedback',
        outcomes: checked.outcomes,
        teaching,
        runtime: {
          visible: true,
          status: checked.execution.success ? 'success' : 'error',
          logs: checked.execution.logs,
          sourceVersion: current.sourceVersion,
        },
      }))
      return
    }

    const rewards = localRewardDecision({ authenticated: Boolean(currentUser.data), isTransfer: false })
    const locallyNew = rewards.writeLocalReward
      ? localDraftRepository.markCompleted(challenge.id, challenge.reward.xp)
      : false

    let submitResult: {
      authoritative: { complete: boolean }
      newlyCompleted: boolean
      xpJustAwarded: number
    } | null = null
    let submitFailed = false
    try {
      const result = await submitAttempt.mutateAsync({
        clientAttemptId: crypto.randomUUID(),
        challengeId: challenge.id,
        source: linked.source,
        hintsUsed: state.hintsUsed,
        durationMs: Date.now() - startedAt.current,
        ...(freshRun && lastLinkedRun.current ? { lastSuccessfulRunSource: lastLinkedRun.current } : {}),
        projectId: PROJECT_ID,
        projectFiles: vfsRef.current.listFiles(),
      })
      submitResult = result ?? null
    } catch {
      submitFailed = true
    }

    const outcome = resolveSubmissionOutcome({
      authenticated: Boolean(currentUser.data),
      isTransfer: false,
      locallyNew,
      challengeXp: challenge.reward.xp,
      submitResult,
      submitFailed,
    })

    if (outcome.status === 'server-rejected' || outcome.status === 'verification-offline') {
      setState((current) => ({
        ...current,
        phase: 'feedback',
        outcomes: checked.outcomes,
        teaching: outcome.teaching,
      }))
      return
    }

    setState((current) => ({
      ...current,
      phase: 'complete',
      outcomes: checked.outcomes,
      completion: outcome.completion,
      teaching: { key: 'challenge.complete', kind: 'complete', message: `You completed ${challenge.title}.` },
    }))
  }, [challenge, currentUser.data, linkedSourceForChallenge, runtime, state.hintsUsed, state.runtime.sourceVersion, state.runtime.status, state.sourceVersion, submitAttempt])

  const requestHint = useCallback(async (reveal = false) => {
    if (!challenge) return
    try {
      const linked = linkedSourceForChallenge()
      const result = await assistantHint.mutateAsync({
        challengeId: challenge.id,
        source: linked.source,
        previousHintLevel: state.hintLevel,
        userRequestedReveal: reveal,
        checkOutcomes: state.outcomes.map(({ label, passed }) => ({ label, passed })),
      })
      if (!result) throw new Error('No hint')
      setState((current) => ({
        ...current,
        hintLevel: result.level,
        hintsUsed: Math.max(current.hintsUsed, result.level),
        teaching: { key: `hint.${result.level}`, kind: 'hint', message: result.message },
        phase: 'feedback',
      }))
    } catch {
      const teaching: TeachingResponse = {
        key: 'hint.fallback',
        kind: 'hint',
        message: 'Keep the shared project files connected — relative imports in /js should stay intact.',
      }
      setState((current) => ({ ...current, teaching, phase: 'feedback' }))
    }
  }, [assistantHint, challenge, linkedSourceForChallenge, state.hintLevel, state.outcomes])

  const filePaths = useMemo(() => snapshot.files.map((file) => file.path), [snapshot])

  return {
    challenge,
    milestones,
    milestoneChallengeId,
    selectMilestone: setMilestoneChallengeId,
    snapshot,
    filePaths,
    state,
    previewDoc,
    previewStatus,
    previewMessage,
    openPath,
    closePath,
    changeActiveFile,
    run,
    check,
    requestHint,
    refreshPreview,
  }
}

function wrapForParse(source: string, path: string): string {
  if (path.endsWith('.js') || path.endsWith('.mjs')) {
    return source.replace(/\bimport\b[\s\S]*?;/g, '/* import */').replace(/\bexport\b\s+/g, '')
  }
  return 'void 0;'
}
