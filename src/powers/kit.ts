/* Shared drawing helpers for the powers canvas. */

export type Ctx = CanvasRenderingContext2D

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface Frame {
  ctx: Ctx
  /** Seconds on the scene clock. It stops when motion is off. */
  t: number
  dt: number
  /** Viewport size in CSS pixels. */
  w: number
  h: number
  /** The scene's section, in viewport coordinates. */
  box: Box
  /** Height of the section's lower border at x. Sections meet along slanted cuts. */
  floor: (x: number) => number
  /** 0 to 1: how far the section has opened since it was first seen. */
  grown: number
  /** Seconds since the section came into view. Drives its opening strike. */
  age: number
  pointer: { x: number; y: number }
  /** An element marked `data-power-anchor` inside the section. */
  anchor: (name: string) => Box | null
}

export type Scene = (frame: Frame) => void

export const TAU = Math.PI * 2
export const INK = '#08080b'
export const PAPER = '#ebe7df'

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (t: number) => 1 - (1 - clamp(t)) ** 3
export const mod = (v: number, n: number) => ((v % n) + n) % n

/** Small seeded generator, so every visitor gets the same composition. */
export const seeded = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const at = (ctx: Ctx, x: number, y: number, rotate: number, scale: number, draw: () => void) => {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rotate)
  ctx.scale(scale, scale)
  draw()
  ctx.restore()
}

export const paint = (ctx: Ctx, path: Path2D, fill?: string, stroke?: string, width = 1) => {
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill(path)
  }
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = width
    ctx.stroke(path)
  }
}

/** Draws once into an offscreen canvas at double size; stamp the result freely. */
export const sprite = (size: number, draw: (ctx: Ctx) => void) => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * 2
  const ctx = canvas.getContext('2d')!
  ctx.scale(2, 2)
  ctx.translate(size / 2, size / 2)
  ctx.lineCap = ctx.lineJoin = 'round'
  draw(ctx)
  return canvas
}

export const stamp = (ctx: Ctx, image: HTMLCanvasElement, x: number, y: number, size: number, rotate = 0, alpha = 1, squash = 1) => {
  if (alpha <= 0) return
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.translate(x, y)
  ctx.rotate(rotate)
  ctx.scale(1, squash)
  ctx.drawImage(image, -size / 2, -size / 2, size, size)
  ctx.restore()
}

/** A two-pointed slash lying along the x axis. */
export const crescent = (length: number, width: number, bow: number) =>
  new Path2D(`M${-length / 2} 0 Q0 ${bow - width} ${length / 2} 0 Q0 ${bow + width} ${-length / 2} 0z`)

/** Closed smooth curve through points. */
export const blob = (points: readonly (readonly [number, number])[]) => {
  const path = new Path2D()
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length]!
    const mx = (x + nx) / 2
    const my = (y + ny) / 2
    if (i === 0) {
      const [px, py] = points.at(-1)!
      path.moveTo((x + px) / 2, (y + py) / 2)
    }
    path.quadraticCurveTo(x, y, mx, my)
  })
  path.closePath()
  return path
}
