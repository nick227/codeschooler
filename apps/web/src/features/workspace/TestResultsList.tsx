import { useEffect, useState } from 'react'
import { describeCheckTitle, type CheckOutcome } from '@code-trainer/evaluators'
import { formatSnapshot } from '@code-trainer/language-javascript'
import type { PublicCheck } from './workspace.types'

export interface TestResultsBanner {
  tone: 'success' | 'error' | 'warning' | 'info'
  title: string
  detail?: string
}

export interface BlockedErrorInfo {
  title: string
  message: string
  raw?: string
  hasConsoleLogs?: boolean
  onOpenConsole?: () => void
}

export interface TestResultsListProps {
  checks: PublicCheck[]
  outcomes: CheckOutcome[]
  evaluationStatus: 'idle' | 'running' | 'blocked-syntax' | 'blocked-runtime' | 'evaluated'
  evaluationSeq: number
  isStale?: boolean
  variant?: 'dark' | 'light'
  listClassName?: string
  blockedError?: BlockedErrorInfo
  banner?: TestResultsBanner
}

function compactPreview(outcome: CheckOutcome): string | undefined {
  if (outcome.status === 'passed') return undefined
  if (outcome.status === 'error') {
    return outcome.error?.message ?? 'Threw an error'
  }
  if (outcome.detail) return outcome.detail
  if (outcome.expected && outcome.actual) {
    const exp = formatSnapshot(outcome.expected, { compact: true, maxLength: 36 })
    const act = formatSnapshot(outcome.actual, { compact: true, maxLength: 36 })
    return `Expected ${exp}, received ${act}`
  }
  return 'Did not match'
}

function summaryText(
  checksCount: number,
  outcomes: CheckOutcome[],
  status: TestResultsListProps['evaluationStatus'],
): string {
  if (status === 'running') return 'Running tests…'
  if (status === 'blocked-syntax' || status === 'blocked-runtime') {
    return 'Tests blocked — fix the error below and try again'
  }
  if (outcomes.length === 0) {
    return checksCount === 0
      ? 'This challenge has no automated tests.'
      : 'Not run yet — click Run or Submit to test your code'
  }
  const passed = outcomes.filter((o) => o.status === 'passed').length
  const failed = outcomes.filter((o) => o.status === 'failed').length
  const errors = outcomes.filter((o) => o.status === 'error').length
  if (failed === 0 && errors === 0) {
    return `All ${passed} of ${outcomes.length} ${outcomes.length === 1 ? 'test' : 'tests'} passed`
  }
  const parts = [`${passed} passed`]
  if (failed > 0) parts.push(`${failed} failed`)
  if (errors > 0) parts.push(`${errors} ${errors === 1 ? 'error' : 'errors'}`)
  return parts.join(' · ')
}

export function TestResultsList({
  checks,
  outcomes,
  evaluationStatus,
  evaluationSeq,
  isStale = false,
  variant = 'dark',
  listClassName,
  blockedError,
  banner,
}: TestResultsListProps) {
  const [expandedIndices, setExpandedIndices] = useState<Set<number>>(() => new Set())

  useEffect(() => {
    if (evaluationStatus !== 'evaluated' || outcomes.length === 0) {
      setExpandedIndices(new Set())
      return
    }
    const firstNonPassing = outcomes.findIndex((o) => o.status !== 'passed')
    setExpandedIndices(firstNonPassing >= 0 ? new Set([firstNonPassing]) : new Set())
  }, [evaluationSeq, evaluationStatus, outcomes.length])

  if (checks.length === 0) {
    return <div className={`test-results is-${variant} is-empty`}>This challenge has no automated tests.</div>
  }

  const isBlocked = evaluationStatus === 'blocked-syntax' || evaluationStatus === 'blocked-runtime'
  const showEvaluated = outcomes.length > 0 && !isBlocked
  const nonPassingIndices = showEvaluated
    ? outcomes.map((o, i) => (o.status !== 'passed' ? i : -1)).filter((i) => i >= 0)
    : []
  const allNonPassingExpanded =
    nonPassingIndices.length >= 2 && nonPassingIndices.every((index) => expandedIndices.has(index))

  const toggleIndex = (index: number) => {
    setExpandedIndices((prev) => {
      const next = new Set(prev)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }

  const toggleAllFailures = () => {
    if (allNonPassingExpanded) {
      setExpandedIndices(new Set())
    } else {
      setExpandedIndices(new Set(nonPassingIndices))
    }
  }

  return (
    <div className={`test-results is-${variant}${isStale ? ' is-stale' : ''}`}>
      {banner && !isBlocked && (
        <div className={`test-banner is-${banner.tone}`} role="status" aria-live="polite">
          <strong>{banner.title}</strong>
          {banner.detail && <span>{banner.detail}</span>}
        </div>
      )}

      <div className="test-results__header">
        <p className="test-results__summary" aria-live="polite">
          {banner && evaluationStatus === 'evaluated'
            ? `${checks.length} ${checks.length === 1 ? 'test case' : 'test cases'}`
            : summaryText(checks.length, outcomes, evaluationStatus)}
        </p>
        <div className="test-results__controls">
          {isStale && (
            <span className="test-stale-badge" title="Your code changed since the last test run">
              Outdated · re-run to update
            </span>
          )}
          {nonPassingIndices.length >= 2 && (
            <button type="button" className="test-expand-all" onClick={toggleAllFailures}>
              {allNonPassingExpanded ? 'Collapse all' : 'Expand all'}
            </button>
          )}
        </div>
      </div>

      {isBlocked && blockedError && (
        <div className="test-blocked-error" role="alert">
          <strong>{blockedError.title}</strong>
          <p>{blockedError.message}</p>
          {blockedError.raw && blockedError.raw !== blockedError.message && (
            <code className="test-blocked-raw">{blockedError.raw}</code>
          )}
          {blockedError.hasConsoleLogs && blockedError.onOpenConsole && (
            <button type="button" className="test-console-link" onClick={blockedError.onOpenConsole}>
              Inspect Console logs
            </button>
          )}
        </div>
      )}

      {showEvaluated ? (
        <ul className={`test-results__list${listClassName ? ` ${listClassName}` : ''}`}>
          {outcomes.map((outcome, index) => {
            const expanded = expandedIndices.has(index)
            const preview = !expanded ? compactPreview(outcome) : undefined
            const statusClass =
              outcome.status === 'passed'
                ? 'is-passed'
                : outcome.status === 'error'
                  ? 'is-error'
                  : 'is-failed'
            const icon = outcome.status === 'passed' ? '✓' : outcome.status === 'error' ? '!' : '✕'
            const srStatus =
              outcome.status === 'passed' ? 'Passed' : outcome.status === 'error' ? 'Threw an error' : 'Failed'

            return (
              <li key={`${outcome.check.type}-${index}`} className={`test-row ${statusClass}${expanded ? ' is-expanded' : ''}`}>
                <button
                  type="button"
                  className="test-row__toggle"
                  aria-expanded={expanded}
                  onClick={() => toggleIndex(index)}
                >
                  <span className="test-row__icon" aria-hidden="true">{icon}</span>
                  <span className="sr-only">{srStatus}: </span>
                  <span className="test-row__main">
                    <span className="test-row__title-line">
                      <span className="test-row__title">{outcome.label}</span>
                      {outcome.status === 'error' && <span className="test-row__badge is-error">Error</span>}
                    </span>
                    {preview && <span className="test-row__preview">{preview}</span>}
                  </span>
                  <span className="test-row__chevron" aria-hidden="true">{expanded ? '▾' : '▸'}</span>
                </button>

                {expanded && (
                  <div className="test-row__details">
                    <dl className="test-detail-grid">
                      <dt>Tested</dt>
                      <dd><code>{outcome.operation}</code></dd>

                      {outcome.status === 'error' && outcome.error && (
                        <>
                          <dt>Error</dt>
                          <dd>
                            <pre className="test-detail-error">{outcome.error.message}</pre>
                          </dd>
                        </>
                      )}

                      {outcome.expected !== undefined && (
                        <>
                          <dt>Expected</dt>
                          <dd><code>{formatSnapshot(outcome.expected)}</code></dd>
                        </>
                      )}

                      {outcome.status !== 'error' && outcome.actual !== undefined && (
                        <>
                          <dt>Received</dt>
                          <dd><code>{formatSnapshot(outcome.actual)}</code></dd>
                        </>
                      )}

                      {outcome.detail && outcome.status !== 'error' && (
                        <>
                          <dt>Note</dt>
                          <dd className="test-detail-note">{outcome.detail}</dd>
                        </>
                      )}

                      {outcome.logs && outcome.logs.length > 0 && (
                        <>
                          <dt>Console</dt>
                          <dd>
                            <pre className="test-detail-logs">{outcome.logs.join('\n')}</pre>
                            {outcome.logsTruncated && (
                              <span className="test-detail-truncated">Test console output truncated.</span>
                            )}
                          </dd>
                        </>
                      )}
                    </dl>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <ul className={`test-results__list${listClassName ? ` ${listClassName}` : ''}`}>
          {checks.map((check, index) => (
            <li
              key={`${check.type}-${index}`}
              className={`test-row ${isBlocked ? 'is-blocked' : 'is-untested'}`}
            >
              <div className="test-row__static">
                <span className="test-row__icon" aria-hidden="true">{isBlocked ? '—' : '○'}</span>
                <span className="test-row__title">{describeCheckTitle(check as never)}</span>
                <span className="test-row__state-tag">{isBlocked ? 'Not run' : 'Not tested'}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
