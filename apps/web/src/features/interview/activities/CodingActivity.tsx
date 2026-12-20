import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { CheckOutcome } from '@code-trainer/evaluators'
import type { InterviewItemData } from '@code-trainer/sdk'
import { EditorSurface } from '../../workspace/EditorSurface'
import { challengeLanguage, observeLanguageSource, parseSource, typeScriptSyntaxError, usesReact } from '../../workspace/languageTools'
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

export interface CodingActivityHandle {
  run: () => void
}

/**
 * Live coding reuses Learn's CodeMirror EditorSurface and browser Judgment for
 * Run. Submit is re-evaluated by the server's QuickJS authority. Drafts use
 * the interview namespace, so a Learn draft for the same challenge is untouched.
 */
export const CodingActivity = forwardRef<CodingActivityHandle, {
  sessionId: string
  item: InterviewItemData
  disabled: boolean
  onDraft: (source: string) => void
  onSubmit: () => void
  onRunningChange?: (running: boolean) => void
}>(function CodingActivity({ sessionId, item, disabled, onDraft, onSubmit, onRunningChange }, ref) {
  const challenge = item.challenge!
  const [source, setSource] = useState(() => loadInterviewDraft(sessionId, item.id) ?? challenge.starterCode)
  const [run, setRun] = useState<RunState>({ status: 'idle', seq: 0, isStale: false, logs: [], outcomes: [] })
  const [taskOpen, setTaskOpen] = useState(true)
  const [resultsOpen, setResultsOpen] = useState(false)
  const saveTimer = useRef<number>()
  const seqRef = useRef(0)

  useEffect(() => { onDraft(source) }, [onDraft, source])
  useEffect(() => { onRunningChange?.(run.status === 'running') }, [onRunningChange, run.status])
  useEffect(() => () => window.clearTimeout(saveTimer.current), [])

  const language = challengeLanguage(challenge)
  const observation = observeLanguageSource(source, language)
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
    const currentParsed = parseSource(source, language)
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
      setResultsOpen(true)
      return
    }

    setRun((prev) => ({ ...prev, status: 'running', isStale: false }))
    const { result, outcomes } = await runBrowserChecks(challenge, source)
    const seq = ++seqRef.current
    // TypeScript syntax errors come from the compiler, after the checks run.
    const typeSyntaxError = typeScriptSyntaxError(result.typeDiagnostics)
    if (typeSyntaxError) {
      setRun((prev) => ({
        ...prev,
        status: 'blocked-syntax',
        seq,
        isStale: false,
        blockedError: {
          title: `Syntax error on line ${typeSyntaxError.line}, column ${typeSyntaxError.column}`,
          message: typeSyntaxError.message,
          raw: typeSyntaxError.raw,
        },
      }))
      setResultsOpen(true)
      return
    }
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
      setResultsOpen(true)
      return
    }
    const allPassed = outcomes.length > 0 && outcomes.every((outcome) => outcome.status === 'passed')
    setRun({
      status: 'evaluated',
      seq,
      isStale: false,
      logs: result.execution.logs ?? [],
      outcomes,
    })
    setResultsOpen(!allPassed)
  }

  useImperativeHandle(ref, () => ({ run: () => void runCode() }))

  const passedCount = run.outcomes.filter((outcome) => outcome.status === 'passed').length
  const totalChecks = challenge.checks.length
  const allPassed = run.status === 'evaluated' && run.outcomes.length > 0 && passedCount === run.outcomes.length
  const summaryTone = run.status === 'blocked-syntax' || run.status === 'blocked-runtime'
    ? 'is-blocked'
    : run.status === 'evaluated'
      ? (allPassed ? 'is-passed' : 'is-failed')
      : 'is-running'
  const summaryText = run.status === 'running'
    ? 'Running checks…'
    : run.status === 'blocked-syntax' || run.status === 'blocked-runtime'
      ? (run.blockedError?.title ?? 'Execution error')
      : `${passedCount} / ${totalChecks} checks passed${run.isStale ? ' (edited)' : ''}${run.logs.length ? ` · ${run.logs.length} ${run.logs.length === 1 ? 'log' : 'logs'}` : ''}`

  return (
    <div className="interview-coding">
      <div className={`interview-coding__task ${taskOpen ? 'is-open' : 'is-collapsed'}`}>
        <div className="interview-coding__task-header">
          <h3>{challenge.title}</h3>
          <button
            type="button"
            className="interview-coding__task-toggle"
            onClick={() => setTaskOpen((open) => !open)}
            aria-expanded={taskOpen}
          >
            {taskOpen ? 'Hide task' : 'Show task'}
          </button>
        </div>
        {taskOpen ? (
          <div className="interview-coding__task-body">
            <ProblemStatement
              className="interview-coding__instruction"
              instruction={challenge.instruction}
              examples={challenge.examples}
            />
          </div>
        ) : null}
      </div>
      <div className="interview-coding__editor" aria-label="Code editor">
        <EditorSurface source={source} diagnostic={invalidDiagnostic} language={language} jsx={usesReact(challenge)} onChange={change} onRun={() => void runCode()} onCheck={onSubmit} />
      </div>
      {run.status !== 'idle' ? (
        <section className={`interview-coding__results ${summaryTone}`} aria-label="Output" aria-live="polite">
          <div className="interview-coding__results-bar">
            <span className="interview-coding__results-summary">{summaryText}</span>
            {run.status !== 'running' ? (
              <button
                type="button"
                className="interview-coding__results-toggle"
                onClick={() => setResultsOpen((open) => !open)}
                aria-expanded={resultsOpen}
              >
                {resultsOpen ? 'Hide details' : 'Show details'}
              </button>
            ) : null}
          </div>
          {resultsOpen ? (
            <div className="interview-coding__output">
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
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  )
})
