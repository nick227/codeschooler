import { useEffect, useRef, useState } from 'react'
import { checkChallenge } from '@code-trainer/evaluators'
import { DEFAULT_RUNTIME_MANIFEST } from '@code-trainer/language-javascript'
import type { InterviewItemData } from '@code-trainer/sdk'
import { EditorSurface } from '../../workspace/EditorSurface'
import { loadInterviewDraft, saveInterviewDraft } from '../interviewStore'
import { RichText } from './RichText'

type RunState = { status: 'idle' | 'running' } | { status: 'done'; logs: string[]; error?: string; checks: Array<{ label: string; passed: boolean }> }

/**
 * Live coding reuses Learn's CodeMirror EditorSurface and browser Judgment for
 * Run. Submit is re-evaluated by the server's QuickJS authority. Drafts use
 * the interview namespace, so a Learn draft for the same challenge is untouched.
 */
export function CodingActivity({ sessionId, item, disabled, onDraft, onSubmit, onActivity }: {
  sessionId: string
  item: InterviewItemData
  disabled: boolean
  onDraft: (source: string) => void
  onSubmit: () => void
  onActivity: (text: string) => void
}) {
  const challenge = item.challenge!
  const [source, setSource] = useState(() => loadInterviewDraft(sessionId, item.id) ?? challenge.starterCode)
  const [run, setRun] = useState<RunState>({ status: 'idle' })
  const saveTimer = useRef<number>()

  useEffect(() => { onDraft(source) }, [onDraft, source])
  useEffect(() => () => window.clearTimeout(saveTimer.current), [])

  const change = (next: string) => {
    setSource(next)
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => saveInterviewDraft(sessionId, item.id, next), 300)
  }

  async function runCode() {
    if (disabled || run.status === 'running') return
    saveInterviewDraft(sessionId, item.id, source)
    setRun({ status: 'running' })
    const runtime = challenge.runtime ?? DEFAULT_RUNTIME_MANIFEST
    const result = await checkChallenge(source, challenge as never, {
      lastSuccessfulRunSource: source,
      executionOptions: { timeoutMs: runtime.timeoutMs, maxOutputBytes: runtime.maxOutputBytes, capabilities: runtime.capabilities },
    })
    const checks = challenge.checks.map((check, index) => ({ label: check.label ?? `Check ${index + 1}`, passed: result.outcomes[index]?.passed ?? false }))
    setRun({ status: 'done', logs: result.execution.logs ?? [], ...(result.execution.error ? { error: result.execution.error.message } : {}), checks })
    onActivity(result.execution.success ? `Ran the code: ${checks.filter((check) => check.passed).length} of ${checks.length} checks pass.` : 'Ran the code: it stopped with an error.')
  }

  return (
    <div className="interview-coding">
      <div className="interview-coding__task">
        <h3>{challenge.title}</h3>
        <p><RichText text={challenge.instruction} /></p>
      </div>
      <div className="interview-coding__editor" aria-label="Code editor">
        <EditorSurface source={source} onChange={change} onRun={() => void runCode()} onCheck={onSubmit} />
      </div>
      <div className="interview-coding__toolbar">
        <button type="button" className="secondary-button" onClick={() => void runCode()} disabled={disabled || run.status === 'running'}>{run.status === 'running' ? 'Running…' : 'Run'}</button>
        <span className="interview-coding__shortcut">Ctrl/⌘ + Enter runs · Ctrl/⌘ + Shift + Enter submits</span>
      </div>
      <section className="interview-coding__output" aria-label="Output" aria-live="polite">
        {run.status === 'idle' ? <p className="interview-muted">Run your code to see its output and which checks pass.</p> : null}
        {run.status === 'running' ? <p className="interview-muted">Running…</p> : null}
        {run.status === 'done' ? (
          <>
            {run.logs.length ? <pre className="interview-console">{run.logs.join('\n')}</pre> : null}
            {run.error ? <p className="interview-console interview-console--error">{run.error}</p> : null}
            <ul className="interview-checks">
              {run.checks.map((check, index) => <li key={index} className={check.passed ? 'is-passed' : 'is-failed'}>{check.passed ? 'Passes' : 'Fails'}: {check.label}</li>)}
            </ul>
          </>
        ) : null}
      </section>
    </div>
  )
}
