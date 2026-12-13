import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { interviewApi, useConsultation, useCurrentUser, useInterviewCatalog, type InterviewOptions } from '@code-trainer/sdk'
import { initialInterviewState } from '@code-trainer/interview-engine'
import { AppShell } from '../../components/AppShell'
import { ErrorState, LoadingState } from '../../components/AsyncState'
import { interviewStore, newLocalSessionId } from './interviewStore'
import { VoiceAdvancedFields, VoicePrimaryFields, useVoiceSetup } from './speech/useBrowserVoice'

const SENIORITY_LABEL: Record<string, string> = { junior: 'Junior', mid: 'Mid-level', senior: 'Senior', staff: 'Staff' }
const LENGTH_LABEL = { short: 'Short', standard: 'Standard', long: 'Long' } as const

/** A selectable tile. The radio covers the tile invisibly, so selection is shown by the tile itself. */
function Tile({ name, value, checked, onChange, title, detail }: { name: string; value: string; checked: boolean; onChange: (value: string) => void; title: string; detail?: string }) {
  return (
    <label className={`interview-option-tile${checked ? ' is-selected' : ''}`}>
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} />
      <strong>{title}</strong>
      {detail ? <span>{detail}</span> : null}
    </label>
  )
}

function Field({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="interview-field">
      <legend>{legend}</legend>
      <div className="interview-option-tiles">{children}</div>
    </fieldset>
  )
}

export function InterviewSetupPage() {
  const { collectionId = '' } = useParams()
  const navigate = useNavigate()
  const catalog = useInterviewCatalog()
  const user = useCurrentUser()
  const collection = catalog.data?.collections.find((entry) => entry.id === collectionId)
  const defaultSeniority = collection ? (collection.seniority.includes('mid') ? 'mid' : collection.seniority[0]!) : 'mid'
  const [seniority, setSeniority] = useState<string>()
  const [length, setLength] = useState<InterviewOptions['length']>('standard')
  const [mode, setMode] = useState<InterviewOptions['mode']>('mock')
  const [hints, setHints] = useState(true)
  const [personalize, setPersonalize] = useState(false)
  const voice = useVoiceSetup()
  const [subjects, setSubjects] = useState<string[]>([])
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string>()
  const chosenSeniority = (seniority ?? defaultSeniority) as InterviewOptions['seniority']
  const needsSubjects = Boolean(collection?.customSubjects?.length)
  // Résumé-informed (docs/27 §8): only when a stored analysis has questions. No request is made.
  const consultation = useConsultation(Boolean(user.data))
  const canPersonalize = Boolean(user.data && consultation.data?.analysis?.questions.length)
  const canStart = !starting && (!needsSubjects || subjects.length > 0)

  const options = useMemo<InterviewOptions>(() => ({
    blueprintId: collectionId, seniority: chosenSeniority, length, mode, hints,
    ...(needsSubjects ? { subjects } : {}),
    ...(canPersonalize && personalize ? { personalize: true } : {}),
  }), [collectionId, chosenSeniority, length, mode, hints, needsSubjects, subjects, canPersonalize, personalize])

  async function start() {
    setStarting(true)
    setError(undefined)
    try {
      if (user.data) {
        const detail = await interviewApi.createSession(options)
        navigate(`/interview/room/${detail.session.id}`)
        return
      }
      const script = await interviewApi.plan(options)
      const id = newLocalSessionId()
      const now = new Date().toISOString()
      interviewStore.save({ id, kind: 'local', script, state: initialInterviewState(), startedAt: now, updatedAt: now })
      navigate(`/interview/room/${id}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The interview could not start.')
      setStarting(false)
    }
  }

  if (catalog.isLoading) return <AppShell><div className="page-frame"><LoadingState label="Loading interview…" /></div></AppShell>
  if (!collection) return <AppShell><div className="page-frame"><ErrorState message="This interview could not be found." /></div></AppShell>

  return (
    <AppShell>
      <div className="page-frame interview-page interview-setup">
        <nav className="interview-breadcrumb" aria-label="Breadcrumb"><Link to="/interview">Mock Interviews</Link></nav>
        <header className="interview-setup__header">
          <h1>{collection.title}</h1>
          <p>{collection.summary}</p>
          <p className="interview-setup__interviewer">With {collection.interviewer.name}, {collection.interviewer.title}</p>
        </header>
        <form className="interview-setup__form" onSubmit={(event) => { event.preventDefault(); if (canStart) void start() }}>
          <Field legend="Experience level">
            {collection.seniority.map((level) => (
              <Tile key={level} name="seniority" value={level} checked={chosenSeniority === level} onChange={setSeniority} title={SENIORITY_LABEL[level] ?? level} />
            ))}
          </Field>
          <Field legend="Length">
            {(['short', 'standard', 'long'] as const).map((value) => (
              <Tile key={value} name="length" value={value} checked={length === value} onChange={(next) => setLength(next as typeof length)}
                title={LENGTH_LABEL[value]} detail={`${collection.questionCounts[value]} questions · about ${collection.minutes?.[value] ?? collection.questionCounts[value] * 2} min`} />
            ))}
          </Field>
          <Field legend="Mode">
            <Tile name="mode" value="mock" checked={mode === 'mock'} onChange={(next) => setMode(next as typeof mode)} title="Mock interview" detail="Feedback waits for the review" />
            <Tile name="mode" value="guided" checked={mode === 'guided'} onChange={(next) => setMode(next as typeof mode)} title="Guided interview" detail="Coaching after each answer" />
          </Field>
          {needsSubjects ? (
            <fieldset className="interview-field">
              <legend>Subjects</legend>
              <div className="interview-subjects">
                {collection.customSubjects!.map((subject) => (
                  <label key={subject.id} className={`interview-check${subjects.includes(subject.id) ? ' is-selected' : ''}`}>
                    <input type="checkbox" checked={subjects.includes(subject.id)} onChange={(event) => setSubjects((current) => event.target.checked ? [...current, subject.id] : current.filter((id) => id !== subject.id))} />
                    {subject.title}
                  </label>
                ))}
              </div>
              {subjects.length === 0 ? <p className="interview-field__note">Choose at least one subject.</p> : null}
            </fieldset>
          ) : null}
          {canPersonalize ? (
            <label className="interview-setting interview-setting--check interview-setup__personalize">
              <input type="checkbox" checked={personalize} onChange={(event) => setPersonalize(event.target.checked)} />
              <span>Personalize this interview using my résumé <span className="interview-muted">· adds up to {({ short: 1, standard: 2, long: 3 } as const)[length]} {length === 'short' ? 'question' : 'questions'} about your experience</span></span>
            </label>
          ) : null}
          <fieldset className="interview-field">
            <legend>Voice</legend>
            <VoicePrimaryFields {...voice} />
          </fieldset>
          <details className="interview-more">
            <summary>Additional settings</summary>
            <div className="interview-more__body">
              <label className="interview-setting interview-setting--check">
                <input type="checkbox" checked={hints} onChange={(event) => setHints(event.target.checked)} />
                <span>Allow hints (each one is noted in your review)</span>
              </label>
              <VoiceAdvancedFields {...voice} />
            </div>
          </details>
          {error ? <p className="interview-setup__error" role="alert">{error}</p> : null}
          <div className="interview-setup__actions">
            {!user.data && !user.isLoading ? <p className="interview-setup__note">Not signed in: this interview stays on this device.</p> : null}
            <button type="submit" className="primary-button" disabled={!canStart}>{starting ? 'Starting…' : 'Start interview'}</button>
          </div>
        </form>
      </div>
    </AppShell>
  )
}
