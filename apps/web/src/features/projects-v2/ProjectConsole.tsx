import { useEffect, useRef } from 'react'
import type { ConsoleEntry } from './useProjectWorkspaceController'

interface Props {
  entries: ConsoleEntry[]
  height: number
  onClear: () => void
}

export function ProjectConsole({ entries, height, onClear }: Props) {
  const body = useRef<HTMLOListElement>(null)
  useEffect(() => {
    body.current?.scrollTo({ top: body.current.scrollHeight })
  }, [entries])
  const errors = entries.filter((entry) => entry.level === 'error').length

  return (
    <section className="project-console" style={{ height }} aria-label="Console">
      <div className="project-console__header">
        <span>Console</span>
        {errors > 0 ? <span className="project-console__count">{errors} error{errors === 1 ? '' : 's'}</span> : null}
        <button type="button" className="text-button" onClick={onClear}>Clear</button>
      </div>
      <ol ref={body} tabIndex={0} aria-label="Console output" className="project-console__body" aria-live="polite">
        {entries.length === 0 ? (
          <li className="project-console__empty">console.log output, server requests and errors from your app appear here.</li>
        ) : entries.map((entry) => (
          <li key={entry.id} className={`project-console__line is-${entry.level} from-${entry.origin}`}>
            {entry.origin === 'server' ? <span className="project-console__origin">server</span> : null}
            <span>{entry.text}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
