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
  /** Seconds since the section came into view. */
  age: number
  /** True when motion is off and a single finished picture is wanted. */
  still: boolean
  pointer: { x: number; y: number }
  /** An element marked `data-power-anchor` inside the section. */
  anchor: (name: string) => Box | null
}

export type Scene = (frame: Frame) => void

/** What an opening draws with. It lies over the content and is clipped to its section. */
export interface Cover {
  ctx: Ctx
  t: number
  /** Seconds since the opening began. 0 while the section is still scrolling in. */
  age: number
  w: number
  h: number
  /** The part of the section on screen, and its middle. */
  top: number
  bottom: number
  cx: number
  cy: number
}

/** One blade's power: an opening that hides then reveals the section, and the scene that stays. */
export interface Power {
  scene: Scene
  opening: (cover: Cover) => void
  /** Seconds until the opening has fully cleared. */
  lasts: number
}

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

/** A billow of smoke drawn as curling outlines around the origin, about 200 wide. */
export const curlCloud = (ctx: Ctx, seed: number, fill: string, line: string) => {
  const rand = seeded(seed)
  const lobes = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * TAU + rand() * 0.5
    return { x: Math.cos(a) * 52, y: Math.sin(a) * 30 + 4, r: 24 + rand() * 17, a, turn: rand() > 0.5 ? 1 : -1 }
  })
  const discs = (grow: number) => {
    ctx.beginPath()
    for (const { x, y, r } of [...lobes, { x: 0, y: 4, r: 40 }]) {
      ctx.moveTo(x + r + grow, y)
      ctx.arc(x, y, r + grow, 0, TAU)
    }
    ctx.fill()
  }
  ctx.fillStyle = line
  discs(2.2)
  ctx.fillStyle = fill
  discs(0)
  ctx.strokeStyle = line
  ctx.lineWidth = 2
  for (const { x, y, r, a, turn } of lobes) {
    ctx.beginPath()
    for (let i = 0; i <= 26; i++) {
      const k = i / 26
      const spin = a + turn * (k * 5.4 - 1.2)
      ctx.lineTo(x + Math.cos(spin) * r * (0.82 - k * 0.68), y + Math.sin(spin) * r * (0.82 - k * 0.68))
    }
    ctx.stroke()
  }
}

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
