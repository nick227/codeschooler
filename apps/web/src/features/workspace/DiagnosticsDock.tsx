import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { TestResultsList, type BlockedErrorInfo, type TestResultsBanner } from './TestResultsList'
import type { PublicChallenge, SubmissionBannerState, WorkspaceViewState } from './workspace.types'

type DockTab = 'tests' | 'console'

function toBanner(submission: SubmissionBannerState | undefined): TestResultsBanner | undefined {
  if (!submission) return undefined
  switch (submission.kind) {
    case 'run-passed':
      return { tone: 'info', title: submission.title, detail: submission.detail }
    case 'submit-saved-account':
    case 'submit-saved-local':
      return { tone: 'success', title: submission.title, detail: submission.detail }
    case 'submit-needs-run':
    case 'submit-offline':
    case 'submit-save-failed':
      return { tone: 'warning', title: submission.title, detail: submission.detail }
    case 'run-failed':
    case 'submit-failed':
    case 'submit-server-rejected':
    case 'blocked':
      return { tone: 'error', title: submission.title, detail: submission.detail }
  }
}

export function DiagnosticsDock({
  challenge,
  state,
  isStale = false,
  height = 250,
  collapsed = false,
  onToggleCollapse,
  onExpand,
}: {
  challenge: PublicChallenge
  state: WorkspaceViewState
  isStale?: boolean
  confirmed?: boolean
  height?: number
  collapsed?: boolean
  onToggleCollapse?: () => void
  onExpand?: () => void
}) {
  const [activeTab, setActiveTab] = useState<DockTab>('tests')
  const lastHandledSeq = useRef(0)

  useEffect(() => {
    const ev = state.evaluation
    if (ev.status === 'idle' || ev.status === 'running') return
    if (ev.seq === lastHandledSeq.current) return
    lastHandledSeq.current = ev.seq

    if (collapsed && onExpand) {
      onExpand()
    }

    if (ev.action === 'submit') {
      setActiveTab('tests')
      return
    }

    // Run action: switch to Console if there's an error or top-level output, otherwise Tests.
    if (ev.status === 'blocked-syntax' || ev.status === 'blocked-runtime') {
      setActiveTab('console')
      return
    }
    if (state.runtime.result?.logs.length) {
      setActiveTab('console')
    } else {
      setActiveTab('tests')
    }
  }, [collapsed, onExpand, state.evaluation, state.runtime.result?.logs.length])

  const evaluation = state.evaluation
  const passedCount = state.outcomes.filter((outcome) => outcome.passed).length
  const totalCount = challenge.checks.length
  const hasFailures = state.outcomes.some((outcome) => !outcome.passed)
  const testsBadge =
    evaluation.status === 'blocked-syntax' || evaluation.status === 'blocked-runtime'
      ? 'Blocked'
      : state.outcomes.length > 0
        ? `${passedCount}/${totalCount}`
        : null
  const testsBadgeClass =
    evaluation.status === 'blocked-syntax' || evaluation.status === 'blocked-runtime' || hasFailures
      ? 'is-fail'
      : state.outcomes.length > 0
        ? 'is-pass'
        : ''

  const consoleHasError = state.runtime.status === 'error' || state.runtime.status === 'syntax-error'
  const consoleLogCount = state.runtime.result?.logs.length ?? 0

  const blockedError: BlockedErrorInfo | undefined =
    evaluation.status === 'blocked-syntax'
      ? {
          title: `Syntax error on line ${evaluation.diagnostic.line}, column ${evaluation.diagnostic.column}`,
          message: evaluation.diagnostic.message,
          raw: evaluation.diagnostic.raw,
        }
      : evaluation.status === 'blocked-runtime'
        ? {
            title: evaluation.error.timedOut ? 'Execution timed out' : 'Runtime error',
            message: evaluation.error.message,
            raw: evaluation.error.raw,
            hasConsoleLogs: evaluation.logs.length > 0,
            onOpenConsole: () => setActiveTab('console'),
          }
        : undefined

  const banner = toBanner(state.submission)

  return (
    <section
      className={`diagnostics-dock ${collapsed ? 'is-collapsed' : ''}`}
      aria-label="Program diagnostics"
      style={{ '--dock-height': `${height}px` } as CSSProperties}
    >
      <div className="dock-tabs" role="tablist" aria-label="Diagnostics view">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tests'}
          className={`dock-tab ${activeTab === 'tests' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('tests')}
        >
          Tests
          {testsBadge && (
            <span className={`dock-tab-badge ${testsBadgeClass}${isStale ? ' is-stale' : ''}`}>
              {testsBadge}
            </span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'console'}
          className={`dock-tab ${activeTab === 'console' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('console')}
        >
          Console
          {consoleHasError ? (
            <span className="dock-tab-badge is-fail">!</span>
          ) : consoleLogCount > 0 ? (
            <span className="dock-tab-badge">{consoleLogCount}</span>
          ) : null}
        </button>

        <span className="dock-status" aria-hidden="true">
          {state.runtime.status === 'running' || evaluation.status === 'running'
            ? 'Running…'
            : state.runtime.status === 'success'
              ? `${Math.round(state.runtime.result?.durationMs ?? 0)} ms${isStale ? ' · outdated' : ''}`
              : state.runtime.status === 'error'
                ? 'Runtime error'
                : state.runtime.status === 'syntax-error'
                  ? 'Syntax error'
                  : ''}
        </span>
        {onToggleCollapse && (
          <button
            type="button"
            className="dock-collapse"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand output panel' : 'Collapse output panel'}
          >
            {collapsed ? 'Expand' : 'Collapse'}
          </button>
        )}
      </div>

      {!collapsed && (
        <div className="dock-panel" role="tabpanel">
          {activeTab === 'tests' && (
            <TestResultsList
              checks={challenge.checks}
              outcomes={state.outcomes}
              evaluationStatus={evaluation.status}
              evaluationSeq={evaluation.seq}
              isStale={isStale}
              variant="dark"
              blockedError={blockedError}
              banner={banner}
            />
          )}
          {activeTab === 'console' && (
            <ConsolePanel runtime={state.runtime} isStale={isStale} onOpenTests={() => setActiveTab('tests')} />
          )}
        </div>
      )}
    </section>
  )
}

function ConsolePanel({
  runtime,
  isStale,
  onOpenTests,
}: {
  runtime: WorkspaceViewState['runtime']
  isStale: boolean
  onOpenTests: () => void
}) {
  if (!runtime.visible || runtime.status === 'idle') {
    return (
      <div className="dock-empty" role="status">
        Click <strong>Run</strong> or <strong>Submit</strong> to execute your code and inspect console output.
      </div>
    )
  }
  if (runtime.status === 'running') {
    return <div className="dock-empty" role="status">Running your code safely…</div>
  }
  if (runtime.status === 'syntax-error' && runtime.diagnostic) {
    return (
      <div className="dock-error ui-stack" role="alert">
        <strong>Syntax error on line {runtime.diagnostic.line}, column {runtime.diagnostic.column}</strong>
        <span>{runtime.diagnostic.message}</span>
        {runtime.diagnostic.raw !== runtime.diagnostic.message && (
          <code className="dock-error-raw">{runtime.diagnostic.raw}</code>
        )}
      </div>
    )
  }
  if (runtime.status === 'error') {
    const preCrashLogs = runtime.result?.logs ?? []
    return (
      <div className="dock-console-stack">
        {isStale && <p className="dock-console-stale">Showing output from before your latest edit.</p>}
        {preCrashLogs.length > 0 && (
          <div className="dock-console">
            <p className="dock-console-label">Output before error:</p>
            <pre className="dock-console-output">{preCrashLogs.join('\n')}</pre>
          </div>
        )}
        <div className="dock-error ui-stack" role="alert">
          <strong>{runtime.result?.timedOut ? 'Execution timed out.' : 'This program stopped with an error.'}</strong>
          <span>{runtime.result?.error?.message}</span>
          {runtime.result?.error?.raw && runtime.result.error.raw !== runtime.result.error.message && (
            <code className="dock-error-raw">{runtime.result.error.raw}</code>
          )}
        </div>
      </div>
    )
  }

  const logs = runtime.result?.logs ?? []
  return (
    <div className="dock-console-stack">
      {isStale && <p className="dock-console-stale">Showing output from before your latest edit.</p>}
      {logs.length > 0 ? (
        <div className="dock-console">
          <p className="dock-console-label">Console output:</p>
          <pre className="dock-console-output">{logs.join('\n')}</pre>
          {runtime.result?.outputTruncated && (
            <p className="dock-console-truncated">Output was truncated after reaching the size limit.</p>
          )}
        </div>
      ) : (
        <div className="dock-empty">
          Program ran without printing to the console.{' '}
          <button type="button" className="dock-inline-link" onClick={onOpenTests}>
            View test results
          </button>{' '}
          or add <code>console.log(...)</code> to inspect values.
        </div>
      )}
    </div>
  )
}
