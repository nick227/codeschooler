interface Props {
  logs: string[]
  status: 'idle' | 'running' | 'success' | 'error'
  height: number
}

export function ProjectConsole({ logs, status, height }: Props) {
  return (
    <section className="project-console" style={{ height }} aria-label="Console">
      <div className="project-console__header">
        <span>Console</span>
        <span className={`project-console__status is-${status}`}>{statusLabel(status)}</span>
      </div>
      <pre className="project-console__body">
        {logs.length > 0 ? logs.join('\n') : 'Run the project to see output and errors here.'}
      </pre>
    </section>
  )
}

function statusLabel(status: Props['status']): string {
  if (status === 'running') return 'Running'
  if (status === 'success') return 'Ready'
  if (status === 'error') return 'Error'
  return 'Idle'
}
