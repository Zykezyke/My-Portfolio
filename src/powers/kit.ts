/* Shared drawing helpers for the powers canvas. */

export type Ctx = CanvasRenderingContext2D

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface Spot {
  x: number
  y: number
}

/** Where the pointer is when there isn't one. */
export const AWAY: Spot = { x: -1e5, y: -1e5 }

export interface Range {
  top: number
  bottom: number
}

export interface Frame {
  ctx: Ctx
  /** Seconds on the section's own clock. It stops while the section is out of sight or motion is off. */
  t: number
  dt: number
  /** Viewport size in CSS pixels. */
  w: number
  h: number
  /** The scene's section, in viewport coordinates. */
  box: Box
  /** Height of the section's upper border at x. */
  roof: (x: number) => number
  /** Height of the section's lower border at x. Sections meet along slanted cuts. */
  floor: (x: number) => number
  /** 0 to 1: how far the section has opened since it was first seen. */
  grown: number
  /** Seconds since the section came into view. */
  age: number
  /** True when motion is off and a single finished picture is wanted. */
  still: boolean
  /** How many small things to draw: 1 with full motion, less when reduced, 0 in a still picture. */
  density: number
  /** The part of the scene worth drawing: the window, plus a margin for scrolling into. */
  view: Range
  /** The mouse, far away when there is none. */
  pointer: Spot
  /** The mouse in whatever coordinates `ctx` is drawing in now. */
  pointerIn: (ctx: Ctx) => Spot
  /** An element marked `data-power-anchor` inside the section. */
  anchor: (name: string) => Box | null
}

export type Scene = (frame: Frame) => void

/**
 * What an opening draws with. It lies over the content, is clipped to its section, and is
 * pinned to the page: its origin is the top of the section however the visitor scrolls. It must
 * hide all of `view` until it clears, so nobody who keeps scrolling runs past its edge. Drawn at
 * age 0 it is also the cover the section waits under, so that must not depend on `top`, `bottom`
 * or `cy`: those are only known once the visitor is there.
 */
export interface Cover {
  ctx: Ctx
  t: number
  /** Seconds since the opening began. 0 while the section is still scrolling in. */
  age: number
  w: number
  /** About the height of the window, for how large and fast things should be. */
  h: number
  /** The part of the section the visitor was looking at when it began, and its middle. */
  top: number
  bottom: number
  cx: number
  cy: number
  /** Where the section begins and ends at x, along its slanted borders. */
  start: (x: number) => number
  end: (x: number) => number
  /** The part of the section on screen now, plus a margin. */
  view: Range
  density: number
}

/** One blade's power: an opening that hides then reveals the section, and the scene that stays. */
export interface Power {
  scene: Scene
  opening: (cover: Cover) => void
  /** Blurs `picture` for eyes that still have to find their focus. For a page that draws its own scene behind the opening, where `scene` can't do it. */
  daze?: (cover: Cover, picture: HTMLCanvasElement) => void
  /** The part of the section already hidden while the opening closes over it to play again, from `k` 0 to 1. */
  gather: (cover: Cover, k: number) => Path2D
  /** Undoes anything the opening did to the page itself. Runs whenever the opening isn't playing. */
  rest?: () => void
  /** Seconds until the opening has fully cleared. May grow while it plays. */
  lasts: number
  /** Seconds for which it hides everything, so the scene behind it need not be drawn. */
  solid?: number
  /** Seconds until most of the section can be seen again. Left out, it is halfway between `solid` and `lasts`. */
  clears?: number
  /** Seconds before it shows anything placed by `top` and `bottom`. Until then they follow the visitor. */
  settles?: number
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

const shapes = new Map<string, Path2D>()
/** A fixed shape, built the first time it is drawn and then reused. */
export const shape = (d: string) => {
  let path = shapes.get(d)
  if (!path) shapes.set(d, (path = new Path2D(d)))
  return path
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

/** Draws once into an offscreen canvas at `detail` times the size; stamp the result freely. */
export const sprite = (size: number, draw: (ctx: Ctx) => void, detail = 2) => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * detail
  const ctx = canvas.getContext('2d')!
  ctx.scale(detail, detail)
  ctx.translate(size / 2, size / 2)
  ctx.lineCap = ctx.lineJoin = 'round'
  draw(ctx)
  return canvas
}

/** Left, top, right and bottom of what is on a picture, as shares of its size. */
const filled = new WeakMap<HTMLCanvasElement, readonly [number, number, number, number]>()
/**
 * Notes which part of a sprite of `size` has something on it, measured from its middle. The rest is
 * empty, but looks no different to a graphics card, so `stamp` leaves it out.
 */
export const trim = (image: HTMLCanvasElement, size: number, ...edges: readonly [left: number, top: number, right: number, bottom: number]) => {
  filled.set(image, edges.map((edge) => clamp(edge / size + 0.5)) as [number, number, number, number])
  return image
}

export const stamp = (ctx: Ctx, image: HTMLCanvasElement, x: number, y: number, size: number, rotate = 0, alpha = 1, squash = 1) => {
  if (alpha <= 0) return
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.translate(x, y)
  ctx.rotate(rotate)
  ctx.scale(1, squash)
  const part = filled.get(image)
  if (part) {
    const [left, top, right, bottom] = part
    ctx.drawImage(image, left * image.width, top * image.height, (right - left) * image.width, (bottom - top) * image.height, (left - 0.5) * size, (top - 0.5) * size, (right - left) * size, (bottom - top) * size)
  } else ctx.drawImage(image, -size / 2, -size / 2, size, size)
  ctx.restore()
}

/** A two-pointed slash lying along the x axis. */
export const crescent = (length: number, width: number, bow: number) =>
  new Path2D(`M${-length / 2} 0 Q0 ${bow - width} ${length / 2} 0 Q0 ${bow + width} ${-length / 2} 0z`)

/** Many shapes as one path, which costs far less to draw than each by itself. */
export const merge = (shapes: readonly Path2D[]) => {
  const path = new Path2D()
  for (const shape of shapes) path.addPath(shape)
  return path
}

/** Repeats a picture down the part of a section on screen, always at the same places. */
export const tileDown = (ctx: Ctx, tile: HTMLCanvasElement, w: number, tall: number, { top, bottom }: Range) => {
  for (let y = Math.floor(top / tall) * tall; y < bottom; y += tall) ctx.drawImage(tile, 0, y, w, tall + 0.6)
}

/** Closes from above and below, meeting along a line at `slope` through the middle. */
export const shutters = ({ w, cx, cy, view }: Cover, k: number, slope: number) => {
  const line = (x: number) => cy + (x - cx) * slope
  const lean = Math.abs(slope) * w
  const gap = Math.max(cy - view.top, view.bottom - cy, 0) + lean
  const path = new Path2D()
  for (const [side, far] of [[-1, view.top - lean - 10], [1, view.bottom + lean + 10]] as const) {
    const off = side * gap * (1 - k ** 2)
    path.moveTo(0, side * Math.max(side * far, side * (line(0) + off)))
    path.lineTo(0, line(0) + off)
    path.lineTo(w, line(w) + off)
    path.lineTo(w, side * Math.max(side * far, side * (line(w) + off)))
    path.closePath()
  }
  return path
}

/** Closes in billows that swell until they touch. `wait` says how late each one starts, from 0 to 1. */
export const billows = ({ w, h, view }: Cover, k: number, wait: (x: number, y: number) => number) => {
  const cell = clamp(w / 9, 70, 170)
  const path = new Path2D()
  for (let row = Math.floor(view.top / cell); row * cell < view.bottom + cell; row++)
    for (let x = row % 2 ? 0 : cell / 2; x < w + cell; x += cell) {
      const y = row * cell
      const r = cell * 0.85 * ease((k * 1.6 - clamp(wait(x / w, (y - view.top) / h))) / 0.6)
      if (r <= 0) continue
      path.moveTo(x + r, y)
      path.arc(x, y, r, 0, TAU)
    }
  return path
}

/** Closes outwards from a point in the middle of the window, at height `cy`. */
export const bloomOut = ({ w, cx, view }: Cover, k: number, cy: number) => {
  const path = new Path2D()
  path.arc(cx, cy, Math.hypot(w / 2, Math.max(cy - view.top, view.bottom - cy)) * 1.02 * k, 0, TAU)
  return path
}

/** Several shapes inked as one: a single outline around all of them. */
export const fuse = (ctx: Ctx, shapes: readonly Path2D[], fill: string, line: string, width = 2) => {
  ctx.lineJoin = 'round'
  ctx.strokeStyle = line
  ctx.lineWidth = width * 2
  ctx.stroke(merge(shapes))
  ctx.fillStyle = fill
  for (const shape of shapes) ctx.fill(shape)
}

/** A brush stroke through points. `width` gives its half thickness from 0 (start) to 1 (tip). */
export const ribbon = (points: readonly (readonly [number, number])[], width: (k: number) => number) => {
  const path = new Path2D()
  const last = points.length - 1
  const edge = (i: number, side: number) => {
    const [ax, ay] = points[Math.max(0, i - 1)]!
    const [bx, by] = points[Math.min(last, i + 1)]!
    const d = Math.hypot(bx - ax, by - ay) || 1
    const o = side * width(i / last)
    return [points[i]![0] - ((by - ay) / d) * o, points[i]![1] + ((bx - ax) / d) * o] as const
  }
  path.moveTo(...edge(0, 1))
  for (let i = 1; i <= last; i++) path.lineTo(...edge(i, 1))
  for (let i = last; i >= 0; i--) path.lineTo(...edge(i, -1))
  path.closePath()
  return path
}

/** Adds a copy of `shape` moved, turned and scaled. */
export const place = (shape: Path2D, x: number, y: number, turn: number, sx: number, sy = sx) => {
  const path = new Path2D()
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  path.addPath(shape, { a: c * sx, b: s * sx, c: -s * sy, d: c * sy, e: x, f: y })
  return path
}

/** One tongue of smoke, about 60 long: rooted at the origin, trailing along +x, tip curled over. */
export const smokeLick = () =>
  new Path2D('M-14 9 C-12 -10 2 -25 24 -28 C44 -31 62 -22 63 -9 C64 2 52 8 45 2 C52 1 55 -6 50 -11 C43 -18 31 -13 28 -3 C25 8 32 14 25 20 C12 27 -10 24 -14 9z')

/** The curl drawn inside smoke, about 20 across. */
export const smokeCurl = () => new Path2D('M-14 4 C-15 -10 0 -17 9 -9 C16 -2 11 9 2 8 C-4 7 -5 0 1 -1 M-20 9 C-14 15 -6 17 3 16')

/** A drifting puff of inked smoke around the origin, about 200 wide. */
export const smokePuff = (ctx: Ctx, seed: number, fill: string, line: string) => {
  const rand = seeded(seed)
  const lick = smokeLick()
  const curl = smokeCurl()
  const shapes: Path2D[] = []
  for (let i = 0; i < 5; i++) {
    const lobe = new Path2D()
    lobe.ellipse(-44 + i * 22, (rand() - 0.5) * 16 + 4, 24 + rand() * 9, 16 + rand() * 9, 0, 0, TAU)
    shapes.push(lobe)
  }
  for (let i = 0; i < 7; i++) {
    const side = i % 2 ? 1 : -1
    const size = 0.6 + rand() * 0.4
    shapes.push(place(lick, -58 + i * 16 + rand() * 8, side * (8 + rand() * 7), side * -0.1 + (rand() - 0.5) * 0.5, size, -side * size))
  }
  fuse(ctx, shapes, fill, line, 1.6)
  paint(ctx, place(curl, -30 + rand() * 24, (rand() - 0.5) * 14, rand() - 0.5, 1.15), undefined, line, 1.5)
  paint(ctx, place(curl, 26 + rand() * 22, 4 + (rand() - 0.5) * 16, rand() - 0.5, -0.7, 0.7), undefined, line, 2)
}

/** Long brushed strokes, so a flat cover reads as a drawn surface. Its top and bottom meet when tiled. */
export const brushed = (ctx: Ctx, w: number, h: number, color: string, count = 110) => {
  const rand = seeded(52)
  ctx.strokeStyle = color
  for (let i = 0; i < count; i++) {
    const [x, y, l] = [rand() * w, rand() * h, 60 + rand() * 220]
    ctx.lineWidth = 1 + rand() * 2.5
    ctx.beginPath()
    for (const lap of [0, h]) {
      ctx.moveTo(x, y + lap)
      ctx.lineTo(x + l, y + lap - l * 0.35)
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
