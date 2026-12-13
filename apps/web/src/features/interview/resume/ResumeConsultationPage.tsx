import { useState } from 'react'
import { Link } from 'react-router-dom'
import { consultationApi, useConsultation, useConsultationMutation, useCurrentUser, type ConsultationOverview, type ResumeFinding } from '@code-trainer/sdk'
import { AppShell } from '../../../components/AppShell'
import { ErrorState, LoadingState } from '../../../components/AsyncState'
import { ConsultationRoom } from './ConsultationRoom'

const GROUP_TITLE = { fact: 'In your résumé', inference: 'Interpretations', opportunity: 'Opportunities' } as const
const SOURCE_LABEL = { documented: 'Documented', clarification: 'Your correction', inference: 'AI interpretation' } as const

/**
 * Résumé Consultant (docs/27 §6). Preparation first (optional analysis with a
 * redacted preview and explicit consent, then findings the candidate can
 * correct or dismiss), then the consultation in the meeting room.
 */
export function ResumeConsultationPage() {
  const user = useCurrentUser()
  const overview = useConsultation(Boolean(user.data))
  const [inRoom, setInRoom] = useState(false)
  const [roomKey, setRoomKey] = useState(0)
  const start = useConsultationMutation(consultationApi.start)

  if (user.isLoading || (user.data && overview.isLoading)) return <AppShell><div className="page-frame"><LoadingState label="Loading your consultation…" /></div></AppShell>
  if (!user.data) return <AppShell><div className="page-frame interview-page resume-consult"><h1>Résumé consultation</h1><p>Sign in to upload a résumé and talk it through.</p><Link className="primary-button" to="/login">Sign in</Link></div></AppShell>
  if (!overview.data) return <AppShell><div className="page-frame"><ErrorState message="The consultation could not be loaded." retry={() => void overview.refetch()} /></div></AppShell>

  const data = overview.data
  if (inRoom && data.consultation) return <AppShell><ConsultationRoom key={roomKey} overview={data} /></AppShell>
  const begin = async (restart: boolean) => {
    if (restart || !data.consultation) await start.mutateAsync([])
    setRoomKey((value) => value + 1)
    setInRoom(true)
  }

  return (
    <AppShell>
      <div className="page-frame interview-page resume-consult">
        <header className="resume-consult__header">
          <div>
            <h1>Résumé consultation</h1>
            <p className="interview-muted">A conversation about your experience and how you present it. Nothing is scored.</p>
          </div>
          <Link className="text-button" to="/interview">Back to Mock Interviews</Link>
        </header>
        {!data.resume ? (
          <p>Upload a résumé on the <Link to="/interview">Mock Interviews</Link> page first.</p>
        ) : (
          <>
            <p className="resume-consult__file"><span className="interview-muted">Résumé</span> {data.resume.filename}</p>
            <AnalysisSection data={data} />
            {data.analysis ? <Findings data={data} /> : null}
            <section className="resume-consult__start" aria-label="Consultation">
              <h2>Consultation</h2>
              <p className="interview-muted">{data.analysis ? 'Morgan will walk through your findings, one topic at a time.' : 'Without an analysis, Morgan asks general questions about your experience. You can still use voice or text.'}</p>
              <div className="resume-consult__actions">
                {data.consultation && data.consultation.status === 'active' && data.consultation.transcript.length > 0 ? (
                  <>
                    <button type="button" className="primary-button" onClick={() => void begin(false)}>Continue consultation</button>
                    <button type="button" className="text-button" onClick={() => void begin(true)} disabled={start.isPending}>Start over</button>
                  </>
                ) : data.consultation?.status === 'completed' ? (
                  <>
                    <button type="button" className="primary-button" onClick={() => void begin(false)}>View consultation</button>
                    <button type="button" className="text-button" onClick={() => void begin(true)} disabled={start.isPending}>Start a new one</button>
                  </>
                ) : (
                  <button type="button" className="primary-button" onClick={() => void begin(true)} disabled={start.isPending}>{start.isPending ? 'Preparing…' : 'Start consultation'}</button>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </AppShell>
  )
}

function AnalysisSection({ data }: { data: ConsultationOverview }) {
  const [agreed, setAgreed] = useState(data.ai.consent)
  const analyze = useConsultationMutation(async () => {
    if (!data.ai.consent) await consultationApi.grantConsent()
    return consultationApi.analyze()
  })
  const removed = data.preview?.removed
  const removedText = removed ? [
    removed.name ? 'your name' : '',
    removed.emails ? `${removed.emails} email${removed.emails === 1 ? '' : 's'}` : '',
    removed.phones ? `${removed.phones} phone number${removed.phones === 1 ? '' : 's'}` : '',
    removed.urls ? `${removed.urls} link${removed.urls === 1 ? '' : 's'}` : '',
    removed.addresses ? `${removed.addresses} address detail${removed.addresses === 1 ? '' : 's'}` : '',
  ].filter(Boolean).join(', ') : ''

  if (data.analysis) {
    return (
      <p className="interview-muted resume-consult__analysed">
        Analysed {new Date(data.analysis.createdAt).toLocaleDateString()}.{data.analysis.demo ? ' Demo analysis from the scripted test provider, not a real model.' : ''} Replacing your résumé starts a new analysis.
      </p>
    )
  }
  if (!data.ai.available) {
    return <section className="resume-consult__analysis" aria-label="Personalized analysis"><h2>Personalized analysis</h2><p className="interview-muted">Personalized résumé analysis isn't available right now. The consultation below works without it.</p></section>
  }
  const exhausted = data.ai.usedToday >= data.ai.dailyQuota
  return (
    <section className="resume-consult__analysis" aria-label="Personalized analysis">
      <h2>Personalized analysis <span className="interview-chip">Optional</span></h2>
      <p>One AI request reads your résumé and prepares findings and topics for the consultation. Your résumé is never used for scoring.</p>
      <details className="resume-consult__preview">
        <summary>See exactly what will be sent{removedText ? ` (we removed ${removedText})` : ''}</summary>
        <pre>{data.preview?.text}</pre>
        <p className="interview-muted">Removal is automatic and can miss things. If you see personal details you don't want to send, edit your file and upload it again.</p>
      </details>
      <label className="resume-consult__consent">
        <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
        Send this text to our AI provider (OpenAI) for one analysis. It is not used to train models.
      </label>
      <div className="resume-consult__actions">
        <button type="button" className="primary-button" disabled={!agreed || analyze.isPending || exhausted} onClick={() => analyze.mutate([])}>{analyze.isPending ? 'Analysing…' : 'Analyse my résumé'}</button>
        <span className="interview-muted">{exhausted ? 'You have used today\'s analysis. Try again tomorrow.' : `${data.ai.dailyQuota - data.ai.usedToday} of ${data.ai.dailyQuota} left today`}</span>
      </div>
      {analyze.error ? <p className="interview-setup__error" role="alert">{(analyze.error as Error).message}</p> : null}
    </section>
  )
}

function Findings({ data }: { data: ConsultationOverview }) {
  const analysis = data.analysis!
  const groups = (['fact', 'inference', 'opportunity'] as const).map((group) => ({ group, findings: analysis.findings.filter((finding) => finding.group === group) })).filter((entry) => entry.findings.length)
  return (
    <section className="resume-consult__findings" aria-label="Findings">
      <h2>Findings</h2>
      <p className="interview-muted">Correct anything that's wrong, or dismiss it. The consultation uses your corrections.</p>
      {groups.map(({ group, findings }) => (
        <div key={group} className="resume-findings">
          <h3>{GROUP_TITLE[group]}</h3>
          <ul>{findings.map((finding) => <FindingRow key={finding.id} finding={finding} />)}</ul>
        </div>
      ))}
      {analysis.roles.length ? (
        <div className="resume-findings">
          <h3>Directions to explore</h3>
          <p className="interview-muted">Suggestions, not a judgment of what you can do.</p>
          <ul>{analysis.roles.map((role) => <li key={role.roleId}><strong>{role.title}.</strong> {role.reason} {role.interviewId ? <Link to={`/interview/setup/${role.interviewId}`}>Practise this interview</Link> : null}</li>)}</ul>
        </div>
      ) : null}
      {analysis.subjects.length ? (
        <div className="resume-findings">
          <h3>Worth preparing</h3>
          <ul>{analysis.subjects.map((subject) => <li key={subject.subjectId}><strong>{subject.title}.</strong> {subject.reason}</li>)}</ul>
        </div>
      ) : null}
    </section>
  )
}

function FindingRow({ finding }: { finding: ResumeFinding }) {
  const [editing, setEditing] = useState(false)
  const [correction, setCorrection] = useState(finding.correction ?? '')
  const edit = useConsultationMutation((body: { dismissed?: boolean; correction?: string | null }) => consultationApi.editFinding(finding.id, body))
  return (
    <li className={`resume-finding${finding.dismissed ? ' is-dismissed' : ''}`}>
      <div className="resume-finding__body">
        <p>{finding.correction ?? finding.statement} <span className={`resume-finding__source is-${finding.source}`}>{SOURCE_LABEL[finding.source]}</span></p>
        {finding.quote ? <blockquote>{finding.quote}</blockquote> : null}
        {finding.basis ? <p className="interview-muted">Based on: {finding.basis}</p> : null}
        {editing ? (
          <div className="resume-finding__edit">
            <label className="sr-only" htmlFor={`correction-${finding.id}`}>Correction</label>
            <input id={`correction-${finding.id}`} type="text" maxLength={500} value={correction} onChange={(event) => setCorrection(event.target.value)} placeholder="What's accurate?" />
            <button type="button" className="secondary-button" disabled={edit.isPending} onClick={() => edit.mutate([{ correction: correction.trim() || null }], { onSuccess: () => setEditing(false) })}>Save</button>
            <button type="button" className="text-button" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        ) : null}
      </div>
      <div className="resume-finding__actions">
        {!editing ? <button type="button" className="text-button" onClick={() => setEditing(true)}>Correct</button> : null}
        <button type="button" className="text-button" disabled={edit.isPending} onClick={() => edit.mutate([{ dismissed: !finding.dismissed }])}>{finding.dismissed ? 'Restore' : 'Dismiss'}</button>
      </div>
    </li>
  )
}
