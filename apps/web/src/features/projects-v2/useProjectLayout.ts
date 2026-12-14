import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const key = 'code-trainer:projects-ux:v2'
export type PreviewMode = 'docked' | 'detached' | 'full' | 'hidden'
type Preferences = { filesOpen: boolean; previewMode: PreviewMode }
const defaults: Preferences = { filesOpen: false, previewMode: 'docked' }

function isPreviewMode(value: unknown): value is PreviewMode {
  return value === 'docked' || value === 'detached' || value === 'full' || value === 'hidden'
}

function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<Preferences> & { previewHidden?: boolean } | null
    const filesOpen = typeof saved?.filesOpen === 'boolean' ? saved.filesOpen : defaults.filesOpen
    let previewMode: PreviewMode = isPreviewMode(saved?.previewMode)
      ? saved.previewMode
      : saved?.previewHidden === true ? 'hidden' : defaults.previewMode
    // Detached windows require a user gesture after reload; restore as docked.
    if (previewMode === 'detached') previewMode = 'docked'
    return { filesOpen, previewMode }
  } catch { return defaults }
}

export function useProjectLayout(expanded: boolean) {
  const root = useRef<HTMLDivElement>(null)
  const [preferences, setPreferences] = useState(readPreferences)
  const [bounds, setBounds] = useState({ width: 1440, height: 700 })

  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(preferences)) } catch { /* Layout remains usable without storage. */ }
  }, [preferences])

  useLayoutEffect(() => {
    const element = root.current
    if (!element) return
    const measure = () => {
      const rect = element.getBoundingClientRect()
      const next = { width: rect.width, height: Math.max(200, window.innerHeight - Math.max(0, rect.top)) }
      setBounds((current) => current.width === next.width && current.height === next.height ? current : next)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    const header = element.closest('.app-shell')?.querySelector('.site-header')
    if (header) observer.observe(header)
    window.addEventListener('resize', measure)
    measure()
    return () => { observer.disconnect(); window.removeEventListener('resize', measure) }
  }, [expanded])

  const setFilesOpen = (value: boolean) => setPreferences((current) => ({ ...current, filesOpen: value }))
  const setPreviewMode = (value: PreviewMode) => setPreferences((current) => ({ ...current, previewMode: value }))
  return { root, bounds, ...preferences, setFilesOpen, setPreviewMode }
}
