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
  type ProjectFileEntry,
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

const draftStore = createLocalProjectDraftStore()

export interface ProjectMilestoneMeta {
  id: string
  challengeId: string
  title: string
}

export interface ProjectWorkspaceConfig {
  projectId: string
  contentRevision: number
  starterFiles: ProjectFileEntry[]
  entryPathForChallenge: (challengeId: string) => { entryPath: string; htmlPath?: string }
  defaultOpenPaths: string[]
  defaultActivePath: string
}

function tipConfig(contentRevision: number): ProjectWorkspaceConfig {
  return {
    projectId: 'js-project-tip-calculator',
    contentRevision,
    starterFiles: TIP_CALCULATOR_STARTER_FILES,
    entryPathForChallenge: tipCalculatorEntryForChallenge,
    defaultOpenPaths: ['/js/calc.js', '/js/main.js', '/index.html', '/styles.css'],
    defaultActivePath: '/js/calc.js',
  }
}

function loadSnapshot(config: ProjectWorkspaceConfig): ProjectSnapshot {
  const existing = draftStore.load(config.projectId)
  if (existing) return existing
  return new VirtualFileSystem(config.starterFiles).toSnapshot({
    projectId: config.projectId,
    contentRevision: config.contentRevision,
    openPaths: config.defaultOpenPaths,
    activePath: config.defaultActivePath,
  })
}

export function useProjectWorkspaceController(
  milestones: ProjectMilestoneMeta[],
  challengesById: Record<string, PublicChallenge>,
  initialChallengeId: string,
  configFactory: (revision: number) => ProjectWorkspaceConfig = tipConfig,
) {
  const [milestoneChallengeId, setMilestoneChallengeId] = useState(initialChallengeId)
  const challenge = challengesById[milestoneChallengeId]
  const runtime = challenge?.runtime ?? DEFAULT_RUNTIME_MANIFEST
  const config = useMemo(
    () => configFactory(challenge?.revision ?? 1),
    [challenge?.revision, configFactory],
  )

  const snapshotRef = useRef(loadSnapshot(config))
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

  const readActive = (activePath = snapshot.activePath) => {
    try {
      return vfsRef.current.readFile(activePath)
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

  const syncEditorToPath = useCallback((path: string) => {
    const content = vfsRef.current.readFile(path)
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
  }, [])

  const linkedSourceForChallenge = useCallback(() => {
    if (!challenge) throw new Error('Challenge not loaded')
    const entry = config.entryPathForChallenge(challenge.id)
    return linkProjectModules(vfsRef.current, entry.entryPath)
  }, [challenge, config])

  const refreshPreview = useCallback(() => {
    try {
      const entry = challenge ? config.entryPathForChallenge(challenge.id) : { entryPath: '/js/main.js' }
      setPreviewDoc(buildPreviewDocument(vfsRef.current, {
        jsEntryPath: entry.entryPath.includes('main') ? entry.entryPath : '/js/main.js',
        htmlPath: entry.htmlPath ?? '/index.html',
      }))
      setPreviewStatus('ready')
      setPreviewMessage(undefined)
    } catch (error) {
      setPreviewStatus('error')
      setPreviewMessage(error instanceof Error ? error.message : String(error))
    }
  }, [challenge, config])

  const openPath = useCallback((path: string) => {
    const openPaths = snapshotRef.current.openPaths.includes(path)
      ? snapshotRef.current.openPaths
      : [...snapshotRef.current.openPaths, path]
    commitSnapshot(vfsRef.current.toSnapshot({
      projectId: config.projectId,
      contentRevision: config.contentRevision,
      openPaths,
      activePath: path,
    }))
    syncEditorToPath(path)
  }, [commitSnapshot, config.contentRevision, config.projectId, syncEditorToPath])

  const closePath = useCallback((path: string) => {
    if (snapshotRef.current.openPaths.length <= 1) return
    const openPaths = snapshotRef.current.openPaths.filter((item) => item !== path)
    const activePath = snapshotRef.current.activePath === path ? openPaths[0]! : snapshotRef.current.activePath
    commitSnapshot(vfsRef.current.toSnapshot({
      projectId: config.projectId,
      contentRevision: config.contentRevision,
      openPaths,
      activePath,
    }))
    if (activePath !== snapshotRef.current.activePath) syncEditorToPath(activePath)
  }, [commitSnapshot, config.contentRevision, config.projectId, syncEditorToPath])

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
      projectId: config.projectId,
      contentRevision: config.contentRevision,
      openPaths: snapshotRef.current.openPaths,
      activePath: path,
    }), 250)
  }, [commitSnapshot, config.contentRevision, config.projectId])

  const createFile = useCallback(() => {
    const suggested = window.prompt('New file path', '/js/new-file.js')
    if (!suggested) return
    try {
      vfsRef.current.writeFile(suggested, '')
      openPath(suggested.startsWith('/') ? suggested : `/${suggested}`)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : String(error))
    }
  }, [openPath])

  const createFolder = useCallback(() => {
    const suggested = window.prompt('New folder path', '/js/lib')
    if (!suggested) return
    try {
      vfsRef.current.mkdir(suggested)
      vfsRef.current.writeFile(`${suggested.replace(/\/$/, '')}/.gitkeep`, '')
      commitSnapshot(vfsRef.current.toSnapshot({
        projectId: config.projectId,
        contentRevision: config.contentRevision,
        openPaths: snapshotRef.current.openPaths,
        activePath: snapshotRef.current.activePath,
      }))
    } catch (error) {
      window.alert(error instanceof Error ? error.message : String(error))
    }
  }, [commitSnapshot, config.contentRevision, config.projectId])

  const renamePath = useCallback((path: string) => {
    const suggested = window.prompt('Rename to', path)
    if (!suggested || suggested === path) return
    try {
      vfsRef.current.rename(path, suggested)
      const openPaths = snapshotRef.current.openPaths.map((item) => (item === path ? suggested : item))
      const activePath = snapshotRef.current.activePath === path ? suggested : snapshotRef.current.activePath
      commitSnapshot(vfsRef.current.toSnapshot({
        projectId: config.projectId,
        contentRevision: config.contentRevision,
        openPaths,
        activePath,
      }))
      if (activePath === suggested) syncEditorToPath(suggested)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : String(error))
    }
  }, [commitSnapshot, config.contentRevision, config.projectId, syncEditorToPath])

  const deletePath = useCallback((path: string) => {
    if (vfsRef.current.listFiles().length <= 1) {
      window.alert('A project needs at least one file.')
      return
    }
    if (!window.confirm(`Delete ${path}?`)) return
    try {
      vfsRef.current.delete(path)
      const remaining = vfsRef.current.listFiles().map((file) => file.path)
      const openPaths = snapshotRef.current.openPaths.filter((item) => item !== path)
      const nextOpen = openPaths.length > 0 ? openPaths : [remaining[0]!]
      const activePath = nextOpen.includes(snapshotRef.current.activePath)
        ? snapshotRef.current.activePath
        : nextOpen[0]!
      commitSnapshot(vfsRef.current.toSnapshot({
        projectId: config.projectId,
        contentRevision: config.contentRevision,
        openPaths: nextOpen,
        activePath,
      }))
      syncEditorToPath(activePath)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : String(error))
    }
  }, [commitSnapshot, config.contentRevision, config.projectId, syncEditorToPath])

  const resetProject = useCallback(() => {
    if (!window.confirm('Reset this project to the starter files? Your local draft will be replaced.')) return
    draftStore.clear(config.projectId)
    const fresh = new VirtualFileSystem(config.starterFiles)
    vfsRef.current = fresh
    const next = fresh.toSnapshot({
      projectId: config.projectId,
      contentRevision: config.contentRevision,
      openPaths: config.defaultOpenPaths,
      activePath: config.defaultActivePath,
    })
    commitSnapshot(next)
    syncEditorToPath(config.defaultActivePath)
    setPreviewDoc(null)
    setPreviewStatus('idle')
    setPreviewMessage(undefined)
    lastLinkedRun.current = undefined
  }, [commitSnapshot, config, syncEditorToPath])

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
      const logs = [...execution.logs]
      if (execution.error?.message) logs.push(execution.error.message)
      if (logs.length === 0) logs.push('Preview updated.')
      setState((current) => ({
        ...current,
        phase: 'editing',
        runtime: {
          visible: true,
          status: execution.success ? 'success' : 'error',
          logs,
          sourceVersion: current.sourceVersion,
          result: execution,
        },
      }))
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      setPreviewStatus('error')
      setPreviewMessage(message)
      setState((current) => ({
        ...current,
        phase: 'feedback',
        teaching: { key: 'runtime.error', kind: 'diagnostic', message },
        runtime: {
          visible: true,
          status: 'error',
          logs: [message],
          sourceVersion: current.sourceVersion,
        },
      }))
    }
  }, [challenge, linkedSourceForChallenge, refreshPreview, runtime])

  const check = useCallback(async () => {
    if (!challenge) return
    checkAttempts.current += 1
    setState((current) => ({ ...current, phase: 'checking' }))
    let linked
    try {
      linked = linkedSourceForChallenge()
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      setState((current) => ({
        ...current,
        phase: 'feedback',
        teaching: { key: 'link.error', kind: 'diagnostic', message },
        runtime: { visible: true, status: 'error', logs: [message], sourceVersion: current.sourceVersion },
      }))
      return
    }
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
        projectId: config.projectId,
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
  }, [
    challenge,
    config.projectId,
    currentUser.data,
    linkedSourceForChallenge,
    runtime,
    state.hintsUsed,
    state.runtime.sourceVersion,
    state.runtime.status,
    state.sourceVersion,
    submitAttempt,
  ])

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
        message: 'Keep relative imports intact and implement the exported functions for this milestone.',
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
    createFile,
    createFolder,
    renamePath,
    deletePath,
    resetProject,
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
