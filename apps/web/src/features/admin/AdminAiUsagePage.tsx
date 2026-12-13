import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, useAdminAiLedger, useAdminAiUsage, type AiFeatureUsage, type AiLedgerStatus, type AiUsageReport } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'

// AI Usage (docs/28 §7). Everything shown comes from the gateway ledger:
// no candidate content, and opening this page makes no AI request.

const FEATURE_LABELS: Record<string, string> = {
  'interview-assessment': 'Interview feedback',
  'resume-analysis': 'Résumé analysis',
  'consultation-summary': 'Consultation summary',
}

const LEDGER_FILTERS: Array<{ id: AiLedgerStatus | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'succeeded', label: 'Succeeded' },
  { id: 'failed', label: 'Failed' },
  { id: 'ambiguous', label: 'Uncertain charge' },
  { id: 'reserved', label: 'In flight' },
]

const STATUS_LABELS: Record<AiLedgerStatus, string> = { succeeded: 'Succeeded', failed: 'Failed', ambiguous: 'Uncertain', reserved: 'In flight' }

/** Micro-dollars as USD: four decimals below a dollar, so fractions of a cent stay visible. */
export function usd(micros: number): string {
  const dollars = micros / 1_000_000
  return `$${dollars.toFixed(Math.abs(dollars) < 1 ? 4 : 2)}`
}

const count = (value: number) => value.toLocaleString('en-US')
const seconds = (ms: number) => (ms ? `${(ms / 1000).toFixed(1)} s` : '—')

function accessLabel(report: AiUsageReport, feature: AiFeatureUsage): { label: string; tone: string } {
  if (!feature.enabled || !feature.modelApproved) return { label: 'Off', tone: 'archived' }
  return report.config.access === 'public' ? { label: 'Public', tone: 'published' } : { label: 'Internal', tone: 'validated' }
}

export function AdminAiUsagePage() {
  const [period, setPeriod] = useState<string | undefined>(undefined)
  const [status, setStatus] = useState<AiLedgerStatus | 'all'>('all')
  const [feature, setFeature] = useState<string>('')
  const usage = useAdminAiUsage(period)
  const report = usage.data
  const ledger = useAdminAiLedger({ period: report?.period, ...(status === 'all' ? {} : { status }), ...(feature ? { feature } : {}) }, !!report)

  if (usage.error) {
    const denied = usage.error instanceof ApiError && (usage.error.status === 403 || usage.error.status === 401)
    return (
      <AppShell>
        <div className="page-frame admin-studio">
          <header className="studio-heading"><p className="eyebrow">Admin · Operations</p><h1>AI Usage</h1></header>
          <p className="admin-ai__notice" role="alert">{denied ? 'Administrator access is required to view AI usage.' : (usage.error as Error).message}</p>
        </div>
      </AppShell>
    )
  }

  const consumed = report && report.budget.capMicros > 0 ? ((report.budget.spentMicros + report.budget.reservedMicros) / report.budget.capMicros) * 100 : 0
  const uncertain = report ? report.totals.requests.ambiguous + report.totals.requests.unsettled : 0
  const entries = ledger.data?.pages.flatMap((page) => page.entries) ?? []

  return (
    <AppShell>
      <div className="page-frame admin-studio admin-ai">
        <header className="studio-heading admin-ai__heading">
          <div>
            <p className="eyebrow">Admin · Operations</p>
            <h1>AI Usage</h1>
          </div>
          <div className="admin-studio-actions">
            {report ? (
              <label className="admin-ai__period">
                <span>Month</span>
                <select className="ui-field admin-ai__select" value={report.period} onChange={(event) => setPeriod(event.target.value)}>
                  {report.periods.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            ) : null}
            <button type="button" className="secondary-button" onClick={() => { void usage.refetch(); void ledger.refetch() }}>Refresh</button>
            <Link to="/admin/content" className="secondary-button">Content Studio</Link>
          </div>
        </header>

        {!report ? <p className="admin-ai__notice">Loading…</p> : (
          <>
            <section className="admin-ai__stats" aria-label="Monthly budget">
              <div><span>Monthly spend</span><strong>{usd(report.budget.spentMicros)}</strong></div>
              <div><span>Reserved in flight</span><strong>{usd(report.budget.reservedMicros)}</strong></div>
              <div><span>Budget</span><strong>{usd(report.budget.capMicros)}</strong></div>
              <div><span>Remaining</span><strong>{usd(report.budget.remainingMicros)}</strong></div>
              <div><span>Budget consumed</span><strong className={consumed >= 80 ? 'is-warning' : undefined}>{consumed.toFixed(consumed < 10 ? 2 : 1)}%</strong>
                <span className="admin-ai__meter" aria-hidden="true"><span style={{ width: `${Math.min(100, consumed)}%` }} /></span>
              </div>
            </section>

            <p className="admin-ai__config">
              Provider <strong>{report.config.provider === 'openai' ? 'OpenAI' : 'Mock'}</strong>
              {' · '}AI <strong>{report.config.enabled ? 'enabled' : 'disabled'}</strong>
              {' · '}Access <strong>{report.config.access === 'public' ? 'public' : `internal (${report.config.internalAccounts} ${report.config.internalAccounts === 1 ? 'account' : 'accounts'})`}</strong>
              {' · '}<strong>{count(report.accounts)}</strong> {report.accounts === 1 ? 'account' : 'accounts'} used AI this month
            </p>

            <section className="admin-ai__section" aria-labelledby="admin-ai-features">
              <h2 id="admin-ai-features">Features</h2>
              <div className="admin-table-container admin-ai__scroll">
                <table className="admin-table admin-ai__table">
                  <thead>
                    <tr>
                      <th>Feature</th><th>Access</th><th>Model</th><th>Limits per user</th>
                      <th className="num">Succeeded</th><th className="num">Failed</th><th className="num">Uncertain</th><th className="num">Cache hits</th>
                      <th className="num">Tokens in / cached / out</th><th className="num">Cost</th><th className="num">Latency mean / p95</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.features.map((row) => {
                      const access = accessLabel(report, row)
                      return (
                        <tr key={row.feature}>
                          <td><strong>{FEATURE_LABELS[row.feature] ?? row.feature}</strong></td>
                          <td><span className={`admin-badge admin-badge-${access.tone}`}>{access.label}</span></td>
                          <td><code>{row.model}</code>{row.modelApproved ? null : <span className="admin-ai__warn"> not approved</span>}</td>
                          <td>{row.dailyQuota}/day · {row.monthlyQuota}/month</td>
                          <td className="num">{count(row.requests.succeeded)}</td>
                          <td className="num">{count(row.requests.failed)}</td>
                          <td className={`num${row.requests.ambiguous + row.requests.unsettled ? ' admin-ai__warn' : ''}`}>{count(row.requests.ambiguous + row.requests.unsettled)}</td>
                          <td className="num">{count(row.cacheHits)}</td>
                          <td className="num">{count(row.tokens.input)} / {count(row.tokens.cachedInput)} / {count(row.tokens.output)}</td>
                          <td className="num">{usd(row.costMicros)}</td>
                          <td className="num">{seconds(row.latency.meanMs)} / {seconds(row.latency.p95Ms)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={4}><strong>Total</strong></td>
                      <td className="num">{count(report.totals.requests.succeeded)}</td>
                      <td className="num">{count(report.totals.requests.failed)}</td>
                      <td className={`num${uncertain ? ' admin-ai__warn' : ''}`}>{count(uncertain)}</td>
                      <td className="num">{count(report.totals.cacheHits)}</td>
                      <td className="num">{count(report.totals.tokens.input)} / {count(report.totals.tokens.cachedInput)} / {count(report.totals.tokens.output)}</td>
                      <td className="num">{usd(report.totals.costMicros)}</td>
                      <td className="num">{seconds(report.totals.latency.meanMs)} / {seconds(report.totals.latency.p95Ms)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className="admin-ai__note">Uncertain charges are requests whose provider outcome is unknown, booked at the full reservation, plus reservations that never settled. Cache hits are requests answered from a stored result instead of the provider.</p>
            </section>

            <section className="admin-ai__section" aria-labelledby="admin-ai-ledger">
              <h2 id="admin-ai-ledger">Ledger</h2>
              <div className="admin-ai__filters">
                <div className="admin-ai__segmented" role="group" aria-label="Status">
                  {LEDGER_FILTERS.map((filter) => (
                    <button key={filter.id} type="button" aria-pressed={status === filter.id} className={status === filter.id ? 'is-active' : undefined} onClick={() => setStatus(filter.id)}>{filter.label}</button>
                  ))}
                </div>
                <select className="ui-field admin-ai__select" aria-label="Feature" value={feature} onChange={(event) => setFeature(event.target.value)}>
                  <option value="">All features</option>
                  {report.features.map((row) => <option key={row.feature} value={row.feature}>{FEATURE_LABELS[row.feature] ?? row.feature}</option>)}
                </select>
              </div>
              <div className="admin-table-container admin-ai__scroll">
                <table className="admin-table admin-ai__table">
                  <thead>
                    <tr><th>Time (UTC)</th><th>Feature</th><th>Model · prompt</th><th>Status</th><th className="num">Tokens in / cached / out</th><th className="num">Cost</th><th className="num">Reserved</th><th className="num">Latency</th><th>Account</th></tr>
                  </thead>
                  <tbody>
                    {entries.length === 0 ? (
                      <tr><td colSpan={9} className="admin-ai__empty">{ledger.isLoading ? 'Loading…' : 'No requests match.'}</td></tr>
                    ) : entries.map((entry) => (
                      <tr key={entry.id}>
                        <td><time dateTime={entry.createdAt}>{entry.createdAt.slice(0, 16).replace('T', ' ')}</time></td>
                        <td>{FEATURE_LABELS[entry.feature] ?? entry.feature}</td>
                        <td><code>{entry.model}</code> · <code>{entry.promptVersion}</code></td>
                        <td>
                          <span className={`admin-badge admin-badge-${entry.status === 'succeeded' ? 'published' : entry.status === 'failed' ? 'archived' : 'draft'}`}>{entry.unsettled ? 'Unsettled' : STATUS_LABELS[entry.status]}</span>
                          {entry.failure ? <div className="admin-ai__failure">{entry.failure}</div> : null}
                        </td>
                        <td className="num">{count(entry.inputTokens)} / {count(entry.cachedInputTokens)} / {count(entry.outputTokens)}</td>
                        <td className="num">{usd(entry.costMicros)}</td>
                        <td className="num">{usd(entry.reservedMicros)}</td>
                        <td className="num">{entry.status === 'reserved' ? '—' : seconds(entry.latencyMs)}</td>
                        <td><code>{entry.account}</code></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {ledger.hasNextPage ? (
                <div className="admin-ai__more"><button type="button" className="secondary-button" disabled={ledger.isFetchingNextPage} onClick={() => void ledger.fetchNextPage()}>{ledger.isFetchingNextPage ? 'Loading…' : 'Load more'}</button></div>
              ) : null}
            </section>
          </>
        )}
      </div>
    </AppShell>
  )
}
