import { useEffect, useRef, useState } from 'react'
import type { CheckOutcome } from '@code-trainer/evaluators'
import { observeSource, parse } from '@code-trainer/language-javascript'
import type { InterviewItemData } from '@code-trainer/sdk'
import { EditorSurface } from '../../workspace/EditorSurface'
import { TestResultsList, type BlockedErrorInfo } from '../../workspace/TestResultsList'
import { loadInterviewDraft, saveInterviewDraft } from '../interviewStore'
import { runBrowserChecks } from './codingChecks'
import { ProblemStatement } from '../../../components/code'

type EvaluationStatus = 'idle' | 'running' | 'blocked-syntax' | 'blocked-runtime' | 'evaluated'

interface RunState {
  status: EvaluationStatus
  seq: number
  isStale: boolean
  logs: string[]
  outcomes: CheckOutcome[]
  blockedError?: BlockedErrorInfo
}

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
  const [run, setRun] = useState<RunState>({ status: 'idle', seq: 0, isStale: false, logs: [], outcomes: [] })
  const saveTimer = useRef<number>()
  const seqRef = useRef(0)

  useEffect(() => { onDraft(source) }, [onDraft, source])
  useEffect(() => () => window.clearTimeout(saveTimer.current), [])

  const observation = observeSource(source)
  const invalidDiagnostic = observation.state === 'invalid' ? observation.diagnostic : undefined

  const change = (next: string) => {
    setSource(next)
    setRun((current) => (current.status !== 'idle' && current.status !== 'running' && !current.isStale
      ? { ...current, isStale: true }
      : current))
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => saveInterviewDraft(sessionId, item.id, next), 300)
  }

  async function runCode() {
    if (disabled || run.status === 'running') return
    saveInterviewDraft(sessionId, item.id, source)
    const currentParsed = parse(source)
    if (!currentParsed.valid) {
      const seq = ++seqRef.current
      const diag = currentParsed.diagnostic ?? { message: 'Syntax error', raw: 'SyntaxError', line: 1, column: 1, severity: 'error' as const }
      setRun((prev) => ({
        ...prev,
        status: 'blocked-syntax',
        seq,
        isStale: false,
        blockedError: {
          title: `Syntax error on line ${diag.line}, column ${diag.column}`,
          message: diag.message,
          raw: diag.raw,
        },
      }))
      onActivity('Could not run code due to a syntax error.')
      return
    }

    setRun((prev) => ({ ...prev, status: 'running', isStale: false }))
    const { result, outcomes } = await runBrowserChecks(challenge, source)
    const seq = ++seqRef.current
    if (!result.execution.success) {
      const errMsg = result.execution.error?.message ?? 'Runtime error'
      setRun({
        status: 'blocked-runtime',
        seq,
        isStale: false,
        logs: result.execution.logs ?? [],
        outcomes: [],
        blockedError: {
          title: result.execution.timedOut ? 'Execution timed out' : 'Runtime error prevented checks from running',
          message: errMsg,
          raw: result.execution.error?.raw,
        },
      })
      onActivity('Ran the code: it stopped with an error.')
      return
    }
    setRun({
      status: 'evaluated',
      seq,
      isStale: false,
      logs: result.execution.logs ?? [],
      outcomes,
    })
    onActivity(`Ran the code: ${outcomes.filter((check) => check.passed).length} of ${outcomes.length} checks pass.`)
  }

  return (
    <div className="interview-coding">
      <div className="interview-coding__task">
        <h3>{challenge.title}</h3>
        <ProblemStatement
          className="interview-coding__instruction"
          instruction={challenge.instruction}
          examples={challenge.examples}
        />
      </div>
      <div className="interview-coding__editor" aria-label="Code editor">
        <EditorSurface source={source} diagnostic={invalidDiagnostic} onChange={change} onRun={() => void runCode()} onCheck={onSubmit} />
      </div>
      <div className="interview-coding__toolbar">
        <button type="button" className="secondary-button" onClick={() => void runCode()} disabled={disabled || run.status === 'running'}>{run.status === 'running' ? 'Running…' : 'Run'}</button>
        <span className="interview-coding__shortcut">Ctrl/⌘ + Enter runs · Ctrl/⌘ + Shift + Enter submits</span>
      </div>
      <section className="interview-coding__output" aria-label="Output" aria-live="polite">
        {run.logs.length ? <pre className="interview-console">{run.logs.join('\n')}</pre> : null}
        <TestResultsList
          checks={challenge.checks}
          outcomes={run.outcomes}
          evaluationStatus={run.status}
          evaluationSeq={run.seq}
          isStale={run.isStale}
          variant="light"
          listClassName="interview-checks"
          blockedError={run.blockedError}
        />
      </section>
    </div>
  )
}
