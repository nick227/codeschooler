export type Point = { x: number; y: number; z: number }
export type Scene = { width: number; height: number; portrait: boolean; time: number; pointerX: number; pointerY: number }

export function surface(u: number, v: number, time: number): Point {
  const x = (u - .5) * 3.8
  const z = (v - .5) * 2.8
  const y = .40 * Math.sin(x * 2.1 + z * .9 + time)
    + .23 * Math.cos(z * 2.4 - x * 1.2 - time * .65)
    + .12 * Math.sin(x * 4.0 - z * 2.0 + time * .45)
    + .18 * x * x - .23
  return { x, y, z }
}

export function project(point: Point, scene: Scene): [number, number] {
  const yaw = -.42 + scene.pointerX * .09
  const pitch = .57 + scene.pointerY * .06
  const x = point.x * Math.cos(yaw) - point.z * Math.sin(yaw)
  const z = point.x * Math.sin(yaw) + point.z * Math.cos(yaw)
  const y = point.y * Math.cos(pitch) - z * Math.sin(pitch)
  const depth = point.y * Math.sin(pitch) + z * Math.cos(pitch)
  const perspective = 5.8 / (5.8 + depth)
  const scale = Math.min(scene.width * .265, scene.height * .36)
  return [
    scene.width * (scene.portrait ? .54 : .62) + x * scale * perspective,
    scene.height * (scene.portrait ? .63 : .66) - y * scale * perspective,
  ]
}
