import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { checkChallenge, type CheckOutcome } from '@code-trainer/evaluators'
import {
  buildPreview,
  checkModuleSyntax,
  isReservedProjectPath,
  normalizeProjectPath,
  resolveProjectEvaluationSource,
  VirtualFileSystem,
  type ModuleSyntaxDiagnostic,
  type ProjectFileEntry,
  type ProjectRuntimeDefinition,
  type ProjectSnapshot,
} from '@code-trainer/project-runtime'
import { projectDraftApi, useAssistantHint, useCurrentUser, useSubmitAttempt } from '@code-trainer/sdk'
import { localRewardDecision, resolveSubmissionOutcome, teachingForIncompleteCheck } from '../workspace/attemptLifecycle'
import { localDraftRepository } from '../workspace/persistence/LocalDraftRepository'
import type { PublicChallenge, TeachingResponse } from '../workspace/workspace.types'
import { ProjectDraftSync, type SyncStatus } from './projectDraftSync'
import type { PublicProject, PublicProjectMilestone } from './projectTypes'

export type ConsoleLevel = 'log' | 'info' | 'warn' | 'error' | 'system'
export interface ConsoleEntry {
  id: number
  level: ConsoleLevel
  text: string
  origin: 'app' | 'server' | 'workspace'
}

export type MilestonePhase = 'editing' | 'checking' | 'feedback' | 'complete'

export interface MilestoneState {
  phase: MilestonePhase
  outcomes: CheckOutcome[]
  teaching?: TeachingResponse
  hintLevel: number
  hintsUsed: number
  hints: Array<{ level: number; message: string }>
  completion?: { newlyCompleted: boolean; xpAwarded: number }
}

const freshMilestoneState = (): MilestoneState => ({ phase: 'editing', outcomes: [], hintLevel: 0, hintsUsed: 0, hints: [] })

export function toRuntimeDefinition(project: PublicProject): ProjectRuntimeDefinition {
  const application = project.application!
  return {
    projectId: project.id,
    entry: application.entry,
    capabilities: {
      virtualApi: application.runtime.virtualApi === true,
      storage: application.runtime.storage === 'local' ? 'local' : false,
      timers: application.runtime.timers === true,
      network: false,
    },
    checkFiles: application.checkFiles,
  }
}

function starterSnapshot(project: PublicProject, milestoneIndex: number): ProjectSnapshot {
  const application = project.application!
  const vfs = new VirtualFileSystem(application.files)
  const focus = project.milestones[milestoneIndex]?.focusPaths.filter((path) => vfs.has(path)) ?? []
  const open = focus.length ? focus : application.defaultOpen.filter((path) => vfs.has(path))
  const openPaths = open.length > 0 ? open : [application.files[0]!.path]
  return vfs.toSnapshot({ projectId: project.id, contentRevision: project.revision, openPaths, activePath: openPaths[0]! })
}

export function useProjectWorkspaceController(
  project: PublicProject,
  challengesById: Record<string, PublicChallenge>,
  initialMilestoneIndex: number,
  isMilestoneComplete: (challengeId: string) => boolean,
) {
  const definition = useMemo(() => toRuntimeDefinition(project), [project])
  const starter = useMemo(() => starterSnapshot(project, initialMilestoneIndex), [project, initialMilestoneIndex])
  const starterFiles = useMemo(() => new Map(project.application!.files.map((file) => [file.path, file.content])), [project])
  const currentUser = useCurrentUser()
  const userId = currentUser.data?.id ?? null

  const sync = useMemo(
    () => new ProjectDraftSync(project.id, globalThis.localStorage, userId ? projectDraftApi : null, userId),
    [project.id, userId],
  )
  const initial = useRef<ProjectSnapshot>(sync.loadLocal() ?? starter)
  const vfsRef = useRef(VirtualFileSystem.fromSnapshot(initial.current))
  const snapshotRef = useRef<ProjectSnapshot>(initial.current)
  const [snapshot, setSnapshot] = useState<ProjectSnapshot>(initial.current)
  const [fileVersion, setFileVersion] = useState(0)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local')
  const [notice, setNotice] = useState<{ kind: 'recovered' | 'reset' | 'revision'; message: string } | null>(() =>
    initial.current.contentRevision < project.revision
      ? { kind: 'revision', message: 'This project was updated since you started. Your files are kept; reset individual files to get the new starter code.' }
      : null)
  const [hasRecovery, setHasRecovery] = useState(() => Boolean(sync.loadRecovery()))

  const [milestoneIndex, setMilestoneIndex] = useState(initialMilestoneIndex)
  const milestone: PublicProjectMilestone = project.milestones[milestoneIndex]!
  const challenge = challengesById[milestone.challengeId]
  const [milestoneStates, setMilestoneStates] = useState<Record<string, MilestoneState>>({})
  const milestoneState = milestoneStates[milestone.challengeId] ?? freshMilestoneState()
  const updateMilestone = useCallback((challengeId: string, update: (current: MilestoneState) => MilestoneState) => {
    setMilestoneStates((all) => ({ ...all, [challengeId]: update(all[challengeId] ?? freshMilestoneState()) }))
  }, [])

  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([])
  const consoleId = useRef(0)
  const [preview, setPreview] = useState<{ html: string; token: string; runId: number } | null>(null)
  const [previewFiles, setPreviewFiles] = useState<ProjectFileEntry[] | null>(null)
  const [previewStatus, setPreviewStatus] = useState<'idle' | 'running' | 'ready' | 'error'>('idle')
  const [autoRun, setAutoRun] = useState(true)
  const autoRunTimer = useRef<ReturnType<typeof setTimeout>>()
  const runCounter = useRef(0)
  const startedAt = useRef(Date.now())

  const assistantHint = useAssistantHint()
  const submitAttempt = useSubmitAttempt()

  // ---- persistence ------------------------------------------------------
  useEffect(() => sync.onStatus(setSyncStatus), [sync])

  const applySnapshot = useCallback((next: ProjectSnapshot) => {
    vfsRef.current = VirtualFileSystem.fromSnapshot(next)
    snapshotRef.current = next
    setSnapshot(next)
    setFileVersion((value) => value + 1)
  }, [])

  useEffect(() => {
    let cancelled = false
    sync.conflictListener = (result) => {
      if (result.snapshot) applySnapshot(result.snapshot)
      setHasRecovery(Boolean(sync.loadRecovery()))
      setNotice({ kind: 'recovered', message: 'A newer version from another tab or device was loaded. Your previous version is saved — use Restore to bring it back.' })
    }
    if (userId) {
      void sync.reconcile().then((result) => {
        if (cancelled || !result.snapshot) return
        if (result.snapshot.updatedAt !== snapshotRef.current.updatedAt) applySnapshot(result.snapshot)
        if (result.recovered) {
          setHasRecovery(true)
          setNotice({
            kind: 'recovered',
            message: result.recovered.reason === 'server-newer'
              ? 'Loaded the newer draft saved to your account. This device’s version is kept — use Restore to switch back.'
              : 'Kept this device’s newer draft. The older account version is saved — use Restore to switch to it.',
          })
        }
      })
    }
    const flush = () => {
      if (document.visibilityState === 'hidden') void sync.flush()
    }
    document.addEventListener('visibilitychange', flush)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', flush)
      void sync.flush()
      sync.dispose()
    }
  }, [applySnapshot, sync, userId])

  const commit = useCallback((meta: { openPaths?: string[]; activePath?: string } = {}) => {
    const vfs = vfsRef.current
    const existing = new Set(vfs.listFiles().map((file) => file.path))
    const openPaths = (meta.openPaths ?? snapshotRef.current.openPaths).filter((path) => existing.has(path))
    const fallback = vfs.listFiles()[0]?.path ?? '/index.html'
    let activePath = meta.activePath ?? snapshotRef.current.activePath
    if (!existing.has(activePath)) activePath = openPaths[0] ?? fallback
    const next = vfs.toSnapshot({
      projectId: project.id,
      contentRevision: snapshotRef.current.contentRevision,
      openPaths: openPaths.length > 0 ? openPaths : [activePath],
      activePath,
    })
    snapshotRef.current = next
    setSnapshot(next)
    try {
      sync.record(next)
    } catch (error) {
      setNotice({ kind: 'reset', message: error instanceof Error ? error.message : 'Could not save this change.' })
    }
    return next
  }, [project.id, sync])

  // ---- console + preview -----------------------------------------------
  const log = useCallback((level: ConsoleLevel, text: string, origin: ConsoleEntry['origin'] = 'workspace') => {
    setConsoleEntries((entries) => [...entries.slice(-299), { id: ++consoleId.current, level, text, origin }])
  }, [])
  const clearConsole = useCallback(() => setConsoleEntries([]), [])

  const onPreviewMessage = useCallback((level: string, text: string) => {
    const isServer = text.startsWith('[server] ')
    log(
      (['log', 'info', 'warn', 'error'].includes(level) ? level : 'log') as ConsoleLevel,
      isServer ? text.slice(9) : text,
      isServer ? 'server' : 'app',
    )
    if (level === 'error') setPreviewStatus('error')
  }, [log])

  const run = useCallback((options: { quiet?: boolean } = {}) => {
    const token = crypto.randomUUID()
    const runId = ++runCounter.current
    if (!options.quiet) {
      setConsoleEntries([])
      log('system', definition.capabilities.virtualApi ? 'Starting app and simulated server…' : 'Starting app…')
    }
    const built = buildPreview(vfsRef.current, {
      htmlPath: definition.entry.html,
      cssPaths: definition.entry.css,
      jsEntryPath: definition.entry.js,
      serverEntryPath: definition.entry.server,
      virtualApi: definition.capabilities.virtualApi,
      latencyMs: definition.capabilities.virtualApi ? 180 : 0,
      bridgeToken: token,
    })
    setPreviewFiles(snapshotRef.current.files)
    setPreview({ html: built.html, token, runId })
    setPreviewStatus(built.linkError ? 'error' : 'running')
  }, [definition, log])

  const onPreviewLoaded = useCallback(() => {
    setPreviewStatus((status) => (status === 'running' ? 'ready' : status))
  }, [])

  const scheduleAutoRun = useCallback(() => {
    if (!autoRun) return
    clearTimeout(autoRunTimer.current)
    autoRunTimer.current = setTimeout(() => run({ quiet: true }), 900)
  }, [autoRun, run])

  useEffect(() => {
    run()
    return () => clearTimeout(autoRunTimer.current)
    // Run once on open so the learner sees the starting application.
  }, [])

  // ---- files ------------------------------------------------------------
  const readFile = useCallback((path: string) => {
    try {
      return vfsRef.current.readFile(path)
    } catch {
      return ''
    }
  }, [])

  const activeSource = useMemo(() => readFile(snapshot.activePath), [readFile, snapshot.activePath, fileVersion, snapshot])
  const diagnostic: ModuleSyntaxDiagnostic | null = useMemo(() => diagnose(snapshot.activePath, activeSource), [activeSource, snapshot.activePath])

  const changeActiveFile = useCallback((content: string) => {
    const path = snapshotRef.current.activePath
    vfsRef.current.writeFile(path, content)
    commit()
    updateMilestone(milestone.challengeId, (current) => (current.phase === 'feedback' ? { ...current, phase: 'editing' } : current))
    scheduleAutoRun()
  }, [commit, milestone.challengeId, scheduleAutoRun, updateMilestone])

  const openPath = useCallback((path: string) => {
    const openPaths = snapshotRef.current.openPaths.includes(path) ? snapshotRef.current.openPaths : [...snapshotRef.current.openPaths, path]
    commit({ openPaths, activePath: path })
  }, [commit])

  const closePath = useCallback((path: string) => {
    const openPaths = snapshotRef.current.openPaths.filter((item) => item !== path)
    if (openPaths.length === 0) return
    const activePath = snapshotRef.current.activePath === path ? openPaths[Math.max(0, snapshotRef.current.openPaths.indexOf(path) - 1)]! : snapshotRef.current.activePath
    commit({ openPaths, activePath })
  }, [commit])

  const fileError = (error: unknown) => (error instanceof Error ? error.message : String(error))

  const createEntry = useCallback((rawPath: string, kind: 'file' | 'folder'): string | null => {
    try {
      const path = normalizeProjectPath(rawPath)
      if (isReservedProjectPath(path)) return `${path} is reserved for the project's checks`
      if (vfsRef.current.has(path)) return `${path} already exists`
      if (kind === 'folder') {
        vfsRef.current.mkdir(path)
        commit()
      } else {
        vfsRef.current.writeFile(path, templateFor(path))
        commit({ openPaths: [...snapshotRef.current.openPaths, path], activePath: path })
        scheduleAutoRun()
      }
      return null
    } catch (error) {
      return fileError(error)
    }
  }, [commit, scheduleAutoRun])

  const renameEntry = useCallback((from: string, rawTo: string): string | null => {
    try {
      const to = normalizeProjectPath(rawTo)
      if (isReservedProjectPath(to)) return `${to} is reserved for the project's checks`
      vfsRef.current.rename(from, to)
      const remap = (path: string) => (path === from ? to : path.startsWith(`${from}/`) ? to + path.slice(from.length) : path)
      commit({ openPaths: snapshotRef.current.openPaths.map(remap), activePath: remap(snapshotRef.current.activePath) })
      setFileVersion((value) => value + 1)
      scheduleAutoRun()
      return null
    } catch (error) {
      return fileError(error)
    }
  }, [commit, scheduleAutoRun])

  const deleteEntry = useCallback((path: string): string | null => {
    try {
      const files = vfsRef.current.listFiles()
      const remaining = files.filter((file) => file.path !== path && !file.path.startsWith(`${path}/`))
      if (remaining.length === 0) return 'A project needs at least one file.'
      sync.saveRecovery(snapshotRef.current)
      setHasRecovery(true)
      vfsRef.current.delete(path)
      commit()
      setFileVersion((value) => value + 1)
      scheduleAutoRun()
      return null
    } catch (error) {
      return fileError(error)
    }
  }, [commit, scheduleAutoRun, sync])

  const resetFile = useCallback((path: string) => {
    const content = starterFiles.get(path)
    if (content === undefined) return
    sync.saveRecovery(snapshotRef.current)
    setHasRecovery(true)
    vfsRef.current.writeFile(path, content)
    commit()
    setFileVersion((value) => value + 1)
    scheduleAutoRun()
  }, [commit, scheduleAutoRun, starterFiles, sync])

  const resetProject = useCallback(() => {
    sync.saveRecovery(snapshotRef.current)
    setHasRecovery(true)
    vfsRef.current = VirtualFileSystem.fromSnapshot(starter)
    snapshotRef.current = { ...snapshotRef.current, contentRevision: project.revision }
    commit({ openPaths: starter.openPaths, activePath: starter.activePath })
    setFileVersion((value) => value + 1)
    setNotice({ kind: 'reset', message: 'Project reset to the starter files. Your previous files are saved — use Restore to bring them back.' })
    run()
  }, [commit, project.revision, run, starter, sync])

  const restoreRecovery = useCallback(() => {
    const recovery = sync.loadRecovery()
    if (!recovery) return
    sync.saveRecovery(snapshotRef.current)
    vfsRef.current = VirtualFileSystem.fromSnapshot(recovery)
    commit({ openPaths: recovery.openPaths, activePath: recovery.activePath })
    setFileVersion((value) => value + 1)
    setNotice(null)
    run()
  }, [commit, run, sync])

  // ---- milestones, Judgment, hints -------------------------------------
  const selectMilestone = useCallback((index: number) => {
    void sync.flush()
    setMilestoneIndex(index)
    startedAt.current = Date.now()
    const focus = project.milestones[index]?.focusPaths.filter((path) => vfsRef.current.has(path)) ?? []
    if (focus.length > 0) {
      const openPaths = [...snapshotRef.current.openPaths]
      for (const path of focus) if (!openPaths.includes(path)) openPaths.push(path)
      commit({ openPaths, activePath: focus[0] })
    }
  }, [commit, project.milestones, sync])

  const learnerFiles = (): ProjectFileEntry[] => vfsRef.current.listFiles()

  const check = useCallback(async () => {
    if (!challenge) return
    const challengeId = challenge.id
    updateMilestone(challengeId, (current) => ({ ...current, phase: 'checking', teaching: undefined }))
    let source: string
    try {
      source = resolveProjectEvaluationSource(definition, milestone.evaluate, learnerFiles()).source
    } catch (error) {
      const message = fileError(error)
      log('error', message)
      updateMilestone(challengeId, (current) => ({
        ...current,
        phase: 'feedback',
        outcomes: [],
        teaching: { key: 'link.error', kind: 'diagnostic', message: `Your project could not be loaded for checking: ${message}` },
      }))
      return
    }
    const checked = await checkChallenge(source, challenge as never, {
      executionOptions: {
        timeoutMs: challenge.runtime.timeoutMs,
        maxOutputBytes: challenge.runtime.maxOutputBytes,
        capabilities: challenge.runtime.capabilities,
      },
    })
    if (!checked.execution.success || !checked.complete) {
      const teaching = checked.execution.success
        ? teachingForIncompleteCheck({ challenge, source, outcomes: checked.outcomes, freshRun: true, runRequired: false, executionSuccess: true })
        : { key: 'check.runtime-error', kind: 'diagnostic' as const, message: `Your code threw an error while being checked: ${checked.execution.error?.message ?? 'unknown error'}` }
      if (!checked.execution.success && checked.execution.error?.message) log('error', `Submit: ${checked.execution.error.message}`)
      updateMilestone(challengeId, (current) => ({ ...current, phase: 'feedback', outcomes: checked.outcomes, teaching }))
      return
    }

    const authenticated = Boolean(currentUser.data)
    const rewards = localRewardDecision({ authenticated, isTransfer: false })
    const locallyNew = rewards.writeLocalReward ? localDraftRepository.markCompleted(challengeId, challenge.reward.xp) : false
    let submitResult: { authoritative: { complete: boolean }; newlyCompleted: boolean; xpJustAwarded: number } | null = null
    let submitFailed = false
    if (authenticated) {
      await sync.flush()
      try {
        submitResult = (await submitAttempt.mutateAsync({
          clientAttemptId: crypto.randomUUID(),
          challengeId,
          source: '',
          hintsUsed: milestoneState.hintsUsed,
          durationMs: Math.min(86_400_000, Date.now() - startedAt.current),
          projectId: project.id,
          projectFiles: learnerFiles(),
        })) ?? null
      } catch {
        submitFailed = true
      }
    }
    const outcome = resolveSubmissionOutcome({
      authenticated,
      isTransfer: false,
      locallyNew,
      challengeXp: challenge.reward.xp,
      submitResult,
      submitFailed,
    })
    if (outcome.status !== 'complete') {
      updateMilestone(challengeId, (current) => ({ ...current, phase: 'feedback', outcomes: checked.outcomes, teaching: outcome.teaching }))
      return
    }
    updateMilestone(challengeId, (current) => ({
      ...current,
      phase: 'complete',
      outcomes: checked.outcomes,
      completion: outcome.completion,
      teaching: { key: 'milestone.complete', kind: 'complete', message: `Milestone complete: ${milestone.title}.` },
    }))
  }, [challenge, currentUser.data, definition, log, milestone, milestoneState.hintsUsed, project.id, submitAttempt, sync, updateMilestone])

  const requestHint = useCallback(async (reveal = false) => {
    if (!challenge) return
    const challengeId = challenge.id
    let source = ''
    try {
      source = resolveProjectEvaluationSource(definition, milestone.evaluate, learnerFiles()).source
    } catch {
      // Hints still work when the project does not link yet.
    }
    try {
      const result = await assistantHint.mutateAsync({
        challengeId,
        source: source.slice(0, 100_000),
        previousHintLevel: milestoneState.hintLevel,
        userRequestedReveal: reveal,
        checkOutcomes: milestoneState.outcomes.map(({ label, passed }) => ({ label, passed })),
      })
      if (!result) throw new Error('No hint')
      updateMilestone(challengeId, (current) => ({
        ...current,
        hintLevel: result.level,
        hintsUsed: Math.max(current.hintsUsed, result.level),
        hints: current.hints.some((hint) => hint.level === result.level) ? current.hints : [...current.hints, { level: result.level, message: result.message }],
      }))
    } catch {
      updateMilestone(challengeId, (current) => ({
        ...current,
        teaching: { key: 'hint.offline', kind: 'hint', message: 'Hints are unavailable right now. Re-read the requirements and the comments in the focus files.' },
      }))
    }
  }, [assistantHint, challenge, definition, milestone.evaluate, milestoneState.hintLevel, milestoneState.outcomes, updateMilestone])

  const filePaths = useMemo(() => snapshot.files.map((file) => file.path), [snapshot])
  const modifiedPaths = useMemo(() => new Set(snapshot.files.filter((file) => starterFiles.get(file.path) !== file.content).map((file) => file.path)), [snapshot, starterFiles])

  return {
    definition,
    project,
    milestone,
    milestoneIndex,
    milestoneState,
    challenge,
    isMilestoneComplete: (challengeId: string) => isMilestoneComplete(challengeId) || milestoneStates[challengeId]?.phase === 'complete',
    selectMilestone,
    snapshot,
    fileVersion,
    filePaths,
    directories: snapshot.directories ?? [],
    modifiedPaths,
    starterPaths: starterFiles,
    activeSource,
    diagnostic,
    syncStatus,
    authenticated: Boolean(userId),
    notice,
    dismissNotice: () => setNotice(null),
    hasRecovery,
    restoreRecovery,
    consoleEntries,
    clearConsole,
    preview,
    previewStatus,
    previewStale: previewFiles !== null && (previewFiles.length !== snapshot.files.length || snapshot.files.some((file) => !previewFiles.some((ran) => ran.path === file.path && ran.content === file.content))),
    autoRun,
    setAutoRun,
    onPreviewMessage,
    onPreviewLoaded,
    run,
    check,
    requestHint,
    openPath,
    closePath,
    changeActiveFile,
    createEntry,
    renameEntry,
    deleteEntry,
    resetFile,
    resetProject,
  }
}

export type ProjectWorkspaceController = ReturnType<typeof useProjectWorkspaceController>

function diagnose(path: string, source: string): ModuleSyntaxDiagnostic | null {
  if (/\.(m?js)$/.test(path)) return checkModuleSyntax(source)
  if (path.endsWith('.json')) {
    if (!source.trim()) return null
    try {
      JSON.parse(source)
      return null
    } catch (error) {
      return { message: error instanceof Error ? error.message : 'Invalid JSON', line: 1, column: 1, offset: 0 }
    }
  }
  return null
}

function templateFor(path: string): string {
  if (path.endsWith('.html')) return '<section>\n  \n</section>\n'
  if (path.endsWith('.css')) return '/* Styles */\n'
  if (path.endsWith('.json')) return '{\n}\n'
  if (/\.m?js$/.test(path)) return '// Export what other modules need, then import it with a relative path.\nexport function example() {\n  return true;\n}\n'
  return ''
}
