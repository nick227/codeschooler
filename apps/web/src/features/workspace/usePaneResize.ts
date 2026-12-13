import { useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'

interface ResizeOptions {
  /** Grow when dragging left/up instead of right/down (panes on the far side of a splitter). */
  invert?: boolean
  /** Persist the learner's chosen size on this device. */
  storageKey?: string
}

function readStored(key: string | undefined, fallback: number, min: number, max: number): number {
  if (!key) return fallback
  try {
    const value = Number(globalThis.localStorage?.getItem(`code-trainer:pane:${key}`))
    return Number.isFinite(value) && value > 0 ? Math.min(max, Math.max(min, value)) : fallback
  } catch {
    return fallback
  }
}

export function usePaneResize(initial: number, min: number, max: number, axis: 'x' | 'y' = 'x', options: ResizeOptions = {}) {
  const [size, setSizeState] = useState(() => readStored(options.storageKey, initial, min, max))
  const drag = useRef({ origin: 0, start: initial })
  const direction = options.invert ? -1 : 1

  const setSize = (value: number) => {
    const clamped = Math.min(max, Math.max(min, value))
    setSizeState(clamped)
    if (options.storageKey) {
      try {
        globalThis.localStorage?.setItem(`code-trainer:pane:${options.storageKey}`, String(Math.round(clamped)))
      } catch {
        // Size persistence is a convenience only.
      }
    }
  }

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
      setSize(drag.current.start + delta * direction)
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  /** Arrow keys resize a focused splitter (accessibility). */
  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    const step = event.shiftKey ? 48 : 16
    const grow = axis === 'x' ? 'ArrowRight' : 'ArrowUp'
    const shrink = axis === 'x' ? 'ArrowLeft' : 'ArrowDown'
    if (event.key === grow) setSize(size + step * direction)
    else if (event.key === shrink) setSize(size - step * direction)
    else return
    event.preventDefault()
  }

  return { size, setSize, onPointerDown, onKeyDown }
}
