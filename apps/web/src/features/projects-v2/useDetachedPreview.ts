import { useCallback, useEffect, useRef } from 'react'

interface Options {
  projectId: string
  projectTitle: string
  active: boolean
  preview: { html: string; token: string; runId: number } | null
  onMessage: (level: string, text: string) => void
  onLoaded: () => void
  onClose: () => void
}

/**
 * Manages an optional separate-window preview that keeps learner code inside
 * the exact same opaque-origin sandbox (`allow-scripts allow-forms`) as the docked pane.
 */
export function useDetachedPreview({ projectId, projectTitle, active, preview, onMessage, onLoaded, onClose }: Options) {
  const winRef = useRef<Window | null>(null)
  const frameRef = useRef<HTMLIFrameElement | null>(null)
  const handlers = useRef({ onMessage, onLoaded, onClose })
  handlers.current = { onMessage, onLoaded, onClose }

  const closeWindow = useCallback(() => {
    const win = winRef.current
    winRef.current = null
    frameRef.current = null
    if (win && !win.closed) win.close()
  }, [])

  const openWindow = useCallback((): boolean => {
    if (winRef.current && !winRef.current.closed) {
      winRef.current.focus()
      return true
    }
    const win = window.open('', `code-trainer-preview-${projectId}`, 'width=520,height=720,resizable=yes')
    if (!win) return false

    win.document.open()
    win.document.write(
      `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(projectTitle)} — Preview</title>` +
      `<style>html,body,iframe{margin:0;padding:0;width:100%;height:100%;border:0;display:block;background:#fff;}</style>` +
      `</head><body><iframe id="preview-frame" title="${escapeHtml(projectTitle)} preview" sandbox="allow-scripts allow-forms" referrerpolicy="no-referrer"></iframe></body></html>`,
    )
    win.document.close()

    const frame = win.document.getElementById('preview-frame') as HTMLIFrameElement | null
    winRef.current = win
    frameRef.current = frame
    win.addEventListener('beforeunload', () => {
      if (winRef.current === win) {
        winRef.current = null
        frameRef.current = null
        handlers.current.onClose()
      }
    })
    return true
  }, [projectId, projectTitle])

  const focusWindow = useCallback(() => {
    if (winRef.current && !winRef.current.closed) {
      winRef.current.focus()
      return true
    }
    return openWindow()
  }, [openWindow])

  useEffect(() => {
    if (!active) {
      closeWindow()
      return
    }
    const syncClosed = () => {
      if (winRef.current && winRef.current.closed) {
        winRef.current = null
        frameRef.current = null
        handlers.current.onClose()
      }
    }
    window.addEventListener('focus', syncClosed)
    document.addEventListener('visibilitychange', syncClosed)
    const frame = frameRef.current
    if (!frame || !preview) {
      return () => {
        window.removeEventListener('focus', syncClosed)
        document.removeEventListener('visibilitychange', syncClosed)
      }
    }

    const listener = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow) return
      const data = event.data as { type?: string; token?: string; level?: string; text?: string }
      if (data?.type !== 'code-trainer:preview-log' || data.token !== preview.token) return
      handlers.current.onMessage(String(data.level ?? 'log'), String(data.text ?? ''))
    }
    const handleLoad = () => handlers.current.onLoaded()
    window.addEventListener('message', listener)
    frame.addEventListener('load', handleLoad)
    frame.srcdoc = preview.html
    return () => {
      window.removeEventListener('focus', syncClosed)
      document.removeEventListener('visibilitychange', syncClosed)
      window.removeEventListener('message', listener)
      frame.removeEventListener('load', handleLoad)
    }
  }, [active, closeWindow, preview])

  useEffect(() => closeWindow, [closeWindow])

  return { openWindow, focusWindow, closeWindow }
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] ?? char))
}
