import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const key = 'code-trainer:projects-ux:v1'
type Preferences = { filesOpen: boolean; guideHidden: boolean; previewHidden: boolean }
const defaults: Preferences = { filesOpen: false, guideHidden: false, previewHidden: false }
function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<Preferences> | null
    return Object.fromEntries(Object.entries(defaults).map(([name, fallback]) => [name, typeof saved?.[name as keyof Preferences] === 'boolean' ? saved[name as keyof Preferences] : fallback])) as Preferences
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
  // A Projects-only full viewport layer. No DOM reparenting (which reloads iframes).
  useEffect(() => {
    if (!expanded || !root.current) return
    const siblings: Array<{ element: HTMLElement; inert: boolean }> = []
    let child: HTMLElement = root.current
    while (child.parentElement && child.parentElement !== document.body) {
      for (const sibling of child.parentElement.children) {
        if (sibling !== child && sibling instanceof HTMLElement) {
          siblings.push({ element: sibling, inert: sibling.inert })
          sibling.inert = true
        }
      }
      child = child.parentElement
    }
    return () => { for (const item of siblings) item.element.inert = item.inert }
  }, [expanded])
  const setPreference = (name: keyof Preferences, value: boolean) => setPreferences((current) => ({ ...current, [name]: value }))
  return { root, bounds, ...preferences, setPreference }
}
