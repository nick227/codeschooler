import { useState } from 'react'
import { useAdminAudit, type AdminAuditEvent } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { AdminNav } from './AdminNav'

// Administrative audit trail (docs/31), read-only. Rows hold actor, time,
// action, resource, result and request id; never request contents.

const FILTERS: Array<{ id: AdminAuditEvent['result'] | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'succeeded', label: 'Succeeded' },
  { id: 'denied', label: 'Denied' },
  { id: 'failed', label: 'Failed' },
]
const TONE: Record<AdminAuditEvent['result'], string> = { succeeded: 'published', denied: 'draft', failed: 'archived' }

export function AdminAuditPage() {
  const [result, setResult] = useState<AdminAuditEvent['result'] | 'all'>('all')
  const audit = useAdminAudit(result === 'all' ? undefined : result)
  const entries = audit.data?.pages.flatMap((page) => page.entries) ?? []

  return (
    <AppShell>
      <div className="page-frame admin-studio admin-ai">
        <header className="studio-heading admin-ai__heading">
          <div>
            <AdminNav />
            <p className="eyebrow">Admin · Security</p>
            <h1>Audit log</h1>
          </div>
          <div className="admin-studio-actions">
            <button type="button" className="secondary-button" onClick={() => void audit.refetch()}>Refresh</button>
          </div>
        </header>

        <section className="admin-ai__section" aria-labelledby="admin-audit-events">
          <h2 id="admin-audit-events">Administrative changes and refused attempts</h2>
          <div className="admin-ai__filters">
            <div className="admin-ai__segmented" role="group" aria-label="Result">
              {FILTERS.map((filter) => (
                <button key={filter.id} type="button" aria-pressed={result === filter.id} className={result === filter.id ? 'is-active' : undefined} onClick={() => setResult(filter.id)}>{filter.label}</button>
              ))}
            </div>
          </div>
          {audit.error ? <p className="admin-ai__notice" role="alert">{(audit.error as Error).message}</p> : null}
          <div className="admin-table-container admin-ai__scroll">
            <table className="admin-table admin-ai__table">
              <thead>
                <tr><th>Time (UTC)</th><th>Actor</th><th>Action</th><th>Resource</th><th className="num">Status</th><th>Result</th><th>Request id</th></tr>
              </thead>
              <tbody>
                {entries.length === 0 ? (
                  <tr><td colSpan={7} className="admin-ai__empty">{audit.isLoading ? 'Loading…' : 'No events match.'}</td></tr>
                ) : entries.map((entry) => (
                  <tr key={entry.id}>
                    <td><time dateTime={entry.createdAt}>{entry.createdAt.slice(0, 19).replace('T', ' ')}</time></td>
                    <td>{entry.actorId ? <><code>{entry.actorId}</code> · {entry.actorRole}</> : entry.source === 'cli' ? 'Command line' : 'Not signed in'}</td>
                    <td><code>{entry.action}</code></td>
                    <td><code>{entry.method} {entry.resource}</code></td>
                    <td className="num">{entry.statusCode}</td>
                    <td><span className={`admin-badge admin-badge-${TONE[entry.result]}`}>{entry.result}</span></td>
                    <td><code>{entry.requestId}</code></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {audit.hasNextPage ? (
            <div className="admin-ai__more"><button type="button" className="secondary-button" disabled={audit.isFetchingNextPage} onClick={() => void audit.fetchNextPage()}>{audit.isFetchingNextPage ? 'Loading…' : 'Load more'}</button></div>
          ) : null}
          <p className="admin-ai__note">Recorded: every administrative change and every refused administrative request. Reads are not recorded. Request contents are never stored.</p>
        </section>
      </div>
    </AppShell>
  )
}
