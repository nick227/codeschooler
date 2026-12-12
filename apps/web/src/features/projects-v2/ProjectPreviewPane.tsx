import { useEffect, useRef } from 'react'

interface Props {
  srcDoc: string | null
  status: 'idle' | 'ready' | 'error'
  message?: string
}

/** Opaque-origin interactive preview (scripts only; no allow-same-origin). */
export function ProjectPreviewPane({ srcDoc, status, message }: Props) {
  const frameRef = useRef<HTMLIFrameElement>(null)

  useEffect(() => {
    const frame = frameRef.current
    if (!frame || srcDoc == null) return
    frame.srcdoc = srcDoc
  }, [srcDoc])

  return (
    <section className="project-preview" aria-label="Application preview">
      <div className="project-preview__header">
        <span>Preview</span>
        <span className="project-preview__status">{status === 'ready' ? 'Live' : status === 'error' ? 'Error' : 'Idle'}</span>
      </div>
      {message ? <p className="project-preview__message" role="status">{message}</p> : null}
      <iframe
        ref={frameRef}
        title="Project application preview"
        className="project-preview__frame"
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
      />
    </section>
  )
}
