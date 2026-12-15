import { project, surface, type Scene } from './geometry'

const PAPER = '#f6f8f5'
const PURPLE = '#9565e8'

function draw(ctx: CanvasRenderingContext2D, scene: Scene, density: number) {
  const { width: w, height: h, portrait, time, pointerX, pointerY } = scene
  ctx.clearRect(0, 0, w, h)
  const sunX = w * (portrait ? .62 : .63) + Math.sin(time * .43) * w * .025 + pointerX * 12
  const sunY = h * (portrait ? .39 : .34) + Math.cos(time * .38) * h * .022 + pointerY * 10
  const radius = Math.min(w * .265, h * .30)
  ctx.fillStyle = PURPLE
  ctx.beginPath()
  ctx.arc(sunX, sunY, radius, 0, Math.PI * 2)
  ctx.fill()

  ctx.lineWidth = .7
  for (let ring = 1; ring <= 3; ring++) {
    ctx.strokeStyle = 'rgba(107, 70, 170, .19)'
    ctx.beginPath()
    ctx.arc(sunX, sunY, radius + ring * Math.max(9, radius * .095) + Math.sin(time * .5 + ring) * 3, 0, Math.PI * 2)
    ctx.stroke()
  }

  const columns = Math.round(62 * density)
  const rows = Math.round(46 * density)
  const points: Array<Array<[number, number]>> = []
  for (let row = 0; row <= rows; row++) {
    const line: Array<[number, number]> = []
    for (let col = 0; col <= columns; col++) {
      line.push(project(surface(col / columns, row / rows, time), scene))
    }
    points.push(line)
  }
  // Fine black lines form a single mathematical surface, not an illustrative card.
  ctx.lineWidth = portrait ? .65 : .78
  ctx.strokeStyle = 'rgba(25, 27, 25, .63)'
  for (const line of points) {
    ctx.beginPath()
    line.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y))
    ctx.stroke()
  }
  ctx.lineWidth = .55
  ctx.strokeStyle = 'rgba(25, 27, 25, .42)'
  for (let col = 0; col <= columns; col++) {
    ctx.beginPath()
    points.forEach((line, i) => {
      const p = line[col]
      if (!p) return
      if (i === 0) ctx.moveTo(p[0], p[1])
      else ctx.lineTo(p[0], p[1])
    })
    ctx.stroke()
  }

  // A few vertices travel along the surface itself.
  ctx.fillStyle = '#272b27'
  for (let i = 0; i < 5; i++) {
    const u = (i * .193 + time * .045) % 1
    const v = .16 + (i % 4) * .20
    const [x, y] = project(surface(u, v, time), scene)
    ctx.beginPath()
    ctx.arc(x, y, portrait ? 1.3 : 1.8, 0, Math.PI * 2)
    ctx.fill()
  }

  // A small registration grid anchors the composition.
  ctx.fillStyle = 'rgba(25, 27, 25, .42)'
  const spacing = Math.max(8, Math.min(w, h) * .018)
  for (let i = 0; i < 7; i++) {
    for (let j = 0; j < 4; j++) {
      ctx.beginPath()
      ctx.arc(w - spacing * (8 - i), h - spacing * (6 - j), .9, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  if (!portrait) {
    const mask = ctx.createLinearGradient(0, 0, w * .25, 0)
    mask.addColorStop(0, PAPER)
    mask.addColorStop(1, 'rgba(246,248,245,0)')
    ctx.fillStyle = mask
    ctx.fillRect(0, 0, w * .25, h)
  }
}

export function mountArtwork(canvas: HTMLCanvasElement, region: HTMLElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const portraitQuery = window.matchMedia('(max-width: 860px), (max-aspect-ratio: 4/5)')
  const finePointer = window.matchMedia('(pointer: fine)')
  let width = 0, height = 0, frame = 0, previous = 0, elapsed = 0
  let pointerX = 0, pointerY = 0, targetX = 0, targetY = 0
  let visible = true, density = 1, slowFrames = 0, fastFrames = 0

  function render() {
    if (!width || !height) return
    draw(ctx!, {
      width, height, portrait: portraitQuery.matches,
      time: elapsed * .00032, pointerX, pointerY,
    }, density)
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    previous = 0
  }

  function tick(now: number) {
    frame = 0
    if (motion.matches || document.hidden || !visible) return
    const delta = previous ? now - previous : 16.7
    previous = now
    elapsed += Math.min(delta, 50)
    const ease = 1 - Math.exp(-Math.min(delta, 50) / 260)
    pointerX += (targetX - pointerX) * ease
    pointerY += (targetY - pointerY) * ease
    if (delta > 28) {
      slowFrames++
      fastFrames = 0
    } else if (delta < 20) {
      fastFrames++
      slowFrames = 0
    }
    if (slowFrames > 25) {
      density = Math.max(.45, density - .15)
      slowFrames = 0
    }
    if (fastFrames > 180) {
      density = Math.min(portraitQuery.matches ? .65 : 1, density + .10)
      fastFrames = 0
    }
    render()
    frame = requestAnimationFrame(tick)
  }

  function sync() {
    stop()
    if (motion.matches) {
      pointerX = pointerY = targetX = targetY = 0
      elapsed = 0
      render()
    } else if (visible && !document.hidden) {
      frame = requestAnimationFrame(tick)
    }
  }

  function resize() {
    const bounds = region.getBoundingClientRect()
    width = bounds.width
    height = bounds.height
    if (!width || !height) return
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(2_400_000 / (width * height)))
    canvas.width = Math.max(1, Math.round(width * dpr))
    canvas.height = Math.max(1, Math.round(height * dpr))
    ctx!.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
    density = portraitQuery.matches ? .65 : 1
    render()
    canvas.classList.add('is-ready')
  }

  function move(event: PointerEvent) {
    if (motion.matches || !finePointer.matches) return
    const rect = region.getBoundingClientRect()
    targetX = Math.max(-1, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width) * 2 - 1))
    targetY = Math.max(-1, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height) * 2 - 1))
  }

  function reset() {
    targetX = targetY = 0
  }

  const host = region.parentElement ?? region
  const observer = new ResizeObserver(resize)
  observer.observe(region)
  const intersection = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting)
    sync()
  })
  intersection.observe(region)
  host.addEventListener('pointermove', move)
  host.addEventListener('pointerleave', reset)
  document.addEventListener('visibilitychange', sync)
  motion.addEventListener('change', sync)
  portraitQuery.addEventListener('change', resize)
  resize()
  sync()

  return () => {
    stop()
    observer.disconnect()
    intersection.disconnect()
    host.removeEventListener('pointermove', move)
    host.removeEventListener('pointerleave', reset)
    document.removeEventListener('visibilitychange', sync)
    motion.removeEventListener('change', sync)
    portraitQuery.removeEventListener('change', resize)
    canvas.classList.remove('is-ready')
  }
}
