import { useEffect, useRef } from 'react'

/**
 * Calls `onLoad` when the returned element comes within `rootMargin` of the viewport.
 * Does nothing while `enabled` is false or where IntersectionObserver is missing.
 */
export function useAutoLoad<T extends Element>(enabled: boolean, onLoad: () => void, rootMargin = '800px') {
  const ref = useRef<T>(null)
  const load = useRef(onLoad)
  load.current = onLoad

  useEffect(() => {
    const element = ref.current
    if (!enabled || !element || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((records) => {
      if (records.some((record) => record.isIntersecting)) load.current()
    }, { rootMargin })
    observer.observe(element)
    return () => observer.disconnect()
  }, [enabled, rootMargin])

  return ref
}
