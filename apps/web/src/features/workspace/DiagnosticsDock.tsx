import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { CheckOutcome } from '@code-trainer/evaluators'
import type { PublicChallenge, WorkspaceViewState } from './workspace.types'

type DockTab = 'console' | 'tests' | 'trace'

function fallbackCheckLabel(check: PublicChallenge['checks'][number]): string {
  switch (check.type) {
    case 'variableExists': return `Create ${check.name}`
    case 'variableEquals': return `Give ${check.name} the value ${String(check.value)}`
    case 'outputEquals': return 'Print the expected output'
    case 'outputContains': return `Include "${check.value}" in the output`
    case 'functionExists': return `Create ${check.name}`
    case 'functionReturns': return 'Return the expected value'
    case 'arrayEquals': return `Give ${check.name} the expected array`
    case 'objectEquals': return `Give ${check.name} the expected object`
  }
}

export function DiagnosticsDock({
  challenge,
  state,
  confirmed,
  height = 190,
  collapsed = false,
  onToggleCollapse,
}: {
  challenge: PublicChallenge
  state: WorkspaceViewState
  confirmed: boolean
  height?: number
  collapsed?: boolean
  onToggleCollapse?: () => void
}) {
  const nameCheck = challenge.checks.find((check) => check.type === 'variableExists')
  const valueCheck = challenge.checks.find((check) => check.type === 'variableEquals')
  const traceAvailable = Boolean(nameCheck && valueCheck)
  const tabs: DockTab[] = traceAvailable ? ['console', 'tests', 'trace'] : ['console', 'tests']

  const [activeTab, setActiveTab] = useState<DockTab>('tests')
  const prevPhase = useRef(state.phase)
  const prevRuntimeStatus = useRef(state.runtime.status)

  useEffect(() => {
    if (prevRuntimeStatus.current !== state.runtime.status && (state.runtime.status === 'success' || state.runtime.status === 'error')) {
      setActiveTab('console')
    } else if (prevPhase.current === 'checking' && state.phase !== 'checking') {
      setActiveTab('tests')
    }
    prevPhase.current = state.phase
    prevRuntimeStatus.current = state.runtime.status
  }, [state.phase, state.runtime.status])

  const tabLabel: Record<DockTab, string> = { console: 'Console', tests: 'Tests', trace: 'Trace' }
  const currentTab = tabs.includes(activeTab) ? activeTab : 'console'

  return (
    <section
      className={`diagnostics-dock ${collapsed ? 'is-collapsed' : ''}`}
      aria-label="Program diagnostics"
      style={{ '--dock-height': `${height}px` } as CSSProperties}
    >
      <div className="dock-tabs" role="tablist" aria-label="Diagnostics view">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={currentTab === tab}
            className={`dock-tab ${currentTab === tab ? 'is-active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tabLabel[tab]}
          </button>
        ))}
        <span className="dock-status" aria-hidden="true">
          {state.runtime.status === 'running'
            ? 'Running…'
            : state.runtime.status === 'success'
              ? `${Math.round(state.runtime.result?.durationMs ?? 0)} ms`
              : state.runtime.status === 'error'
                ? 'Error'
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
          {currentTab === 'console' && <ConsolePanel runtime={state.runtime} />}
          {currentTab === 'tests' && <TestsPanel challenge={challenge} outcomes={state.outcomes} />}
          {currentTab === 'trace' && traceAvailable && (
            <TracePanel nameCheck={nameCheck!} valueCheck={valueCheck!} outcomes={state.outcomes} confirmed={confirmed} />
          )}
        </div>
      )}
    </section>
  )
}

function ConsolePanel({ runtime }: { runtime: WorkspaceViewState['runtime'] }) {
  if (!runtime.visible || runtime.status === 'idle') {
    return <div className="dock-empty" role="status">Click <strong>Run</strong> to execute your code and inspect console output.</div>
  }
  if (runtime.status === 'running') return <div className="dock-empty" role="status">Running your code safely…</div>
  if (runtime.status === 'error') {
    return (
      <div className="dock-error ui-stack" role="alert">
        <strong>This program couldn’t finish.</strong>
        <span>{runtime.result?.error?.message}</span>
      </div>
    )
  }
  if (runtime.result?.logs.length) {
    return (
      <div className="dock-console">
        <p className="dock-console-label">Your program printed:</p>
        <pre className="dock-console-output">{runtime.result.logs.join('\n')}</pre>
      </div>
    )
  }
  return <div className="dock-empty">The program ran successfully without printing output.</div>
}

function TestsPanel({ challenge, outcomes }: { challenge: PublicChallenge; outcomes: CheckOutcome[] }) {
  if (challenge.checks.length === 0) return <div className="dock-empty">This challenge has no automated tests.</div>
  const passedCount = outcomes.filter((outcome) => outcome.passed).length
  return (
    <div className="dock-tests">
      <p className="dock-tests-summary" aria-live="polite">
        {outcomes.length === 0 ? 'Not evaluated yet' : `${passedCount} of ${challenge.checks.length} passing`}
      </p>
      <ul className="dock-check-list">
        {challenge.checks.map((check, index) => {
          const outcome = outcomes[index]
          const passed = outcome?.passed ?? false
          return (
            <li key={`${check.type}-${index}`} className={passed ? 'is-passed' : ''}>
              <span aria-hidden="true">{passed ? '✓' : '○'}</span>
              {outcome?.label ?? fallbackCheckLabel(check)}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function TracePanel({ nameCheck, valueCheck, outcomes, confirmed }: {
  nameCheck: PublicChallenge['checks'][number]
  valueCheck: PublicChallenge['checks'][number]
  outcomes: CheckOutcome[]
  confirmed: boolean
}) {
  const valuePassed = outcomes.find((outcome) => outcome.check.type === 'variableEquals')?.passed
  if (nameCheck.type !== 'variableExists' || valueCheck.type !== 'variableEquals' || !valuePassed) {
    return <div className="dock-empty">Program state will appear here once this value is ready.</div>
  }
  return (
    <div
      className={`program-trace ui-trace ${confirmed ? 'is-confirmed' : ''}`}
      aria-label={`${nameCheck.name} holds the value ${String(valueCheck.value)}${confirmed ? ', confirmed by running the program' : ''}`}
    >
      <code>{nameCheck.name}</code><i /><small>holds</small><i /><strong>{String(valueCheck.value)}</strong>
      <span className="trace-status">{confirmed ? 'Run confirmed' : 'Ready to run'}</span>
    </div>
  )
}
