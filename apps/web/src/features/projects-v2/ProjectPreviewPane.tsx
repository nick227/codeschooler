import { useEffect, useRef, useState } from 'react'

interface Props {
  projectTitle: string
  preview: { html: string; token: string; runId: number } | null
  status: 'idle' | 'running' | 'ready' | 'error'
  stale: boolean
  virtualApi: boolean
  autoRun: boolean
  onToggleAutoRun: (value: boolean) => void
  onRun: () => void
  onMessage: (level: string, text: string) => void
  onLoaded: () => void
}

/**
 * Opaque-origin interactive preview: scripts run without allow-same-origin, so
 * learner code can never read the app shell, cookies or storage. Console output
 * is relayed by postMessage and accepted only from this frame with this run's token.
 * allow-forms lets submit events fire; the preview CSP (form-action 'none') still blocks navigation.
 */
export function ProjectPreviewPane({ projectTitle, preview, status, stale, virtualApi, autoRun, onToggleAutoRun, onRun, onMessage, onLoaded }: Props) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const handlers = useRef({ onMessage, onLoaded })
  const [device, setDevice] = useState<'browser' | 'mobile'>('browser')
  handlers.current = { onMessage, onLoaded }

  useEffect(() => {
    const frame = frameRef.current
    if (!frame || !preview) return
    const listener = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow) return
      const data = event.data as { type?: string; token?: string; level?: string; text?: string }
      if (data?.type !== 'code-trainer:preview-log' || data.token !== preview.token) return
      handlers.current.onMessage(String(data.level ?? 'log'), String(data.text ?? ''))
    }
    window.addEventListener('message', listener)
    const onLoad = () => handlers.current.onLoaded()
    frame.addEventListener('load', onLoad)
    frame.srcdoc = preview.html
    return () => {
      window.removeEventListener('message', listener)
      frame.removeEventListener('load', onLoad)
    }
  }, [preview])

  return (
    <section className={`project-preview is-${device}`} aria-label="Application preview">
      <div className="project-preview__header">
        <span className="project-preview__title">{projectTitle}</span>
        <span className={`project-preview__status is-${status}`} role="status">{statusLabel(status, stale)}</span>
      </div>
      <div className="project-preview__controls">
        {virtualApi ? <span className="project-preview__badge" title="Server files run in your browser through a simulated HTTP layer — not Node.js">Simulated server</span> : null}
        <div className="project-preview__device" role="group" aria-label="Preview size">
          <button type="button" className={device === 'browser' ? 'is-active' : undefined} aria-pressed={device === 'browser'} onClick={() => setDevice('browser')}>Browser</button>
          <button type="button" className={device === 'mobile' ? 'is-active' : undefined} aria-pressed={device === 'mobile'} onClick={() => setDevice('mobile')}>Mobile</button>
        </div>
        <label className="project-preview__auto">
          <input type="checkbox" checked={autoRun} onChange={(event) => onToggleAutoRun(event.target.checked)} />
          Auto-refresh
        </label>
        <button type="button" className="secondary-button project-preview__reload" onClick={onRun}>Reload</button>
      </div>
      <div className="project-preview__stage">
        <iframe
          ref={frameRef}
          title="Project application preview"
          className="project-preview__frame"
          sandbox="allow-scripts allow-forms"
          referrerPolicy="no-referrer"
        />
      </div>
    </section>
  )
}

function statusLabel(status: Props['status'], stale: boolean): string {
  if (status === 'running') return 'Starting'
  if (status === 'ready') return stale ? 'Changes not run' : 'Up to date'
  if (status === 'error') return 'Error — see console'
  return 'Idle'
}
