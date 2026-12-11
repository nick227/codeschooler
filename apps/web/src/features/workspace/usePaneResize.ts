import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

export function usePaneResize(initial: number, min: number, max: number, axis: 'x' | 'y' = 'x') {
  const [size, setSize] = useState(initial)
  const drag = useRef({ origin: 0, start: initial })

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    event.preventDefault()
    drag.current = {
      origin: axis === 'x' ? event.clientX : event.clientY,
      start: size,
    }

    const onMove = (moveEvent: PointerEvent) => {
      const delta = axis === 'x'
        ? moveEvent.clientX - drag.current.origin
        : drag.current.origin - moveEvent.clientY
      setSize(Math.min(max, Math.max(min, drag.current.start + delta)))
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  return { size, setSize, onPointerDown }
}
