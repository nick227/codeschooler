import { useEffect, useRef } from 'react'
import { mountArtwork } from './artwork/renderer'

export function GenerativeArtwork() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const region = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!canvas.current || !region.current) return
    return mountArtwork(canvas.current, region.current)
  }, [])

  return (
    <div className="home-artwork" ref={region} aria-hidden="true">
      <div className="home-artwork-fallback" />
      <canvas ref={canvas} className="home-artwork-canvas" />
    </div>
  )
}
