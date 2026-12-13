import { useState } from 'react'
import { Link } from 'react-router-dom'
import { interviewApi } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'
import { LoadingState } from '../../components/AsyncState'
import { interviewStore } from './interviewStore'
import { formatInterviewDate, interviewEntryHref, useInterviewHistory, type InterviewHistoryEntry } from './useInterviewHistory'

export function InterviewHistoryPage() {
  const history = useInterviewHistory()
  const [confirming, setConfirming] = useState<string>()

  async function remove(entry: InterviewHistoryEntry) {
    setConfirming(undefined)
    if (entry.where === 'device') interviewStore.remove(entry.id)
    else {
      await interviewApi.deleteSession(entry.id).catch(() => undefined)
      interviewStore.remove(entry.id)
      await history.refetch()
    }
    history.reloadDevice()
  }

  return (
    <AppShell>
      <div className="page-frame interview-page interview-history">
        <nav className="interview-breadcrumb" aria-label="Breadcrumb"><Link to="/interview">Mock Interviews</Link></nav>
        <h1>Interview history</h1>
        <p className="interview-muted">{history.signedIn ? 'Interviews saved to your account, and any still on this device.' : 'Interviews on this device. Sign in to save them to an account.'} Deleting an interview removes its answers and transcript.</p>
        {history.loading ? <LoadingState label="Loading history…" /> : null}
        {!history.loading && history.entries.length === 0 ? <p>No interviews yet. <Link to="/interview">Start one</Link>.</p> : null}
        <ul className="interview-history-rows">
          {history.entries.map((entry) => (
            <li key={entry.id}>
              <Link to={interviewEntryHref(entry)} className="interview-history-rows__main">
                <strong>{entry.title}</strong>
                <span>{formatInterviewDate(entry.startedAt)} · {entry.completed ? `${entry.correct !== undefined ? `${entry.correct} correct · ` : ''}${entry.answered} of ${entry.total} answered` : `In progress · ${entry.answered} of ${entry.total} answered`}{entry.where === 'device' ? ' · on this device' : ''}</span>
              </Link>
              <span className="interview-history-rows__status">{entry.completed ? 'Review' : 'Resume'}</span>
              {confirming === entry.id ? (
                <span className="interview-history-rows__confirm">
                  <button type="button" className="text-button danger-text" onClick={() => void remove(entry)}>Delete</button>
                  <button type="button" className="text-button" onClick={() => setConfirming(undefined)}>Cancel</button>
                </span>
              ) : <button type="button" className="text-button" onClick={() => setConfirming(entry.id)} aria-label={`Delete ${entry.title} from ${formatInterviewDate(entry.startedAt)}`}>Delete</button>}
            </li>
          ))}
        </ul>
      </div>
    </AppShell>
  )
}
