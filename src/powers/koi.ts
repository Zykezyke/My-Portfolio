import { blob, clamp, crescent, ease, INK, lerp, paint, PAPER, seeded, sprite, stamp, TAU, at, type Box, type Cover, type Ctx, type Frame, type Power } from './kit'

/* Enten: three koi, one black, one red and one tricolour, roam the intro. It opens on a
   black screen that is cut in two and scatters into black fish. One of them stays. */

type Kind = 'black' | 'red' | 'tricolour'
type Point = [number, number]

const SEGMENTS = 18
const WIDTHS = [0.05, 0.085, 0.108, 0.122, 0.13, 0.132, 0.128, 0.12, 0.11, 0.098, 0.086, 0.073, 0.061, 0.05, 0.041, 0.034, 0.029, 0.027]

const looks: Record<Kind, { body: string; fin: string; rim: string; patches: string[] }> = {
  black: { body: INK, fin: 'rgba(24,24,30,.8)', rim: 'rgba(235,231,223,.75)', patches: ['#24242c'] },
  red: { body: '#c9302c', fin: 'rgba(224,92,78,.55)', rim: 'rgba(255,205,190,.6)', patches: ['#e8513f', '#6d1210', '#e8513f'] },
  tricolour: { body: PAPER, fin: 'rgba(235,231,223,.5)', rim: 'rgba(255,255,255,.5)', patches: ['#cf352d', INK, '#cf352d'] },
}

class Koi {
  private spine: Point[]
  private angle: number
  private phase: number
  private marks: { i: number; side: number; r: number; color: string }[]

  constructor(
    readonly kind: Kind,
    readonly length: number,
    x: number,
    y: number,
    private seed: number,
  ) {
    const rand = seeded(seed * 977)
    this.angle = rand() * TAU
    this.phase = rand() * TAU
    this.spine = Array.from({ length: SEGMENTS }, (_, i) => [
      x - Math.cos(this.angle) * i * (length / SEGMENTS),
      y - Math.sin(this.angle) * i * (length / SEGMENTS),
    ])
    const { patches } = looks[kind]
    this.marks = Array.from({ length: kind === 'tricolour' ? 9 : 5 }, (_, i) => ({
      i: 1 + Math.floor(rand() * 13),
      side: (rand() - 0.5) * 1.3,
      r: length * (0.035 + rand() * 0.06),
      color: patches[i % patches.length]!,
    }))
  }

  get head(): Point {
    return this.spine[0]!
  }

  /** `shade` is a part of the pond the koi would be hidden in, so they turn away from it. */
  swim({ t, dt, w, h, pointer }: Pick<Frame, 't' | 'dt' | 'w' | 'h' | 'pointer'>, shade: Box | null = null) {
    const head = this.spine[0]!
    const margin = this.length * 0.6
    let turn = Math.sin(t * 0.55 + this.seed * 2.1) * 0.55 + Math.sin(t * 0.21 + this.seed) * 0.5
    let speed = this.length * (0.42 + 0.14 * Math.sin(t * 0.4 + this.seed))

    const hidden = shade && head[0] > shade.x - 60 && head[0] < shade.x + shade.w + 40 && head[1] > shade.y - 60
    if (head[0] < -margin * 0.2 || head[0] > w + margin * 0.2 || head[1] < 130 || head[1] > h - 10 || hidden) {
      const home = Math.atan2(h * (hidden ? 0.2 : 0.42) - head[1], w * 0.55 - head[0])
      turn = Math.sin(home - this.angle) * 2.2
    }
    // They bolt when the pointer comes close
    const dx = head[0] - pointer.x
    const dy = head[1] - pointer.y
    const fear = clamp(1 - Math.hypot(dx, dy) / 190)
    if (fear > 0) {
      turn += Math.sin(Math.atan2(dy, dx) - this.angle) * 7 * fear
      speed *= 1 + fear * 2.6
    }
    this.angle += turn * dt
    this.phase += dt * (3 + (speed / this.length) * 5)
    head[0] += Math.cos(this.angle) * speed * dt
    head[1] += Math.sin(this.angle) * speed * dt
    const gap = this.length / SEGMENTS
    for (let i = 1; i < SEGMENTS; i++) {
      const a = this.spine[i - 1]!
      const b = this.spine[i]!
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      b[0] = a[0] + ((b[0] - a[0]) / d) * gap
      b[1] = a[1] + ((b[1] - a[1]) / d) * gap
    }
  }

  draw(ctx: Ctx, alpha: number) {
    if (alpha <= 0.01) return
    const { length: size, kind } = this
    const { body, fin, rim } = looks[kind]
    const points = this.spine.map(([x, y], i): Point => {
      const [px, py] = this.spine[Math.max(0, i - 1)]!
      const [nx, ny] = this.spine[Math.min(SEGMENTS - 1, i + 1)]!
      const d = Math.hypot(px - nx, py - ny) || 1
      const sway = Math.sin(this.phase - i * 0.42) * size * 0.055 * (i / SEGMENTS) ** 1.3
      return [x - ((py - ny) / d) * sway, y + ((px - nx) / d) * sway]
    })
    const headingAt = (i: number) => {
      const [ax, ay] = points[Math.max(0, i - 1)]!
      const [bx, by] = points[Math.min(SEGMENTS - 1, i + 1)]!
      return Math.atan2(ay - by, ax - bx)
    }
    const side = (i: number, amount: number): Point => {
      const a = headingAt(i) + Math.PI / 2
      return [points[i]![0] + Math.cos(a) * amount, points[i]![1] + Math.sin(a) * amount]
    }

    ctx.save()
    ctx.globalAlpha *= alpha
    ctx.lineJoin = ctx.lineCap = 'round'

    // Tail: long ragged veils that lag behind the body
    const tail = points[SEGMENTS - 1]!
    const heading = headingAt(SEGMENTS - 1)
    const flick = Math.sin(this.phase - SEGMENTS * 0.42 - 0.6) * 0.45
    for (const [s, spread, long] of [
      [-1, 0.78, 0.3],
      [1, 0.78, 0.32],
      [-1, 0.42, 0.52],
      [1, 0.42, 0.48],
      [1, 0.08, 0.4],
    ] as const) {
      const a = heading + Math.PI + flick * (0.6 + long) + s * spread + Math.sin(this.phase * 0.5 + spread * 9) * 0.1
      const reach = size * long
      const tip: Point = [tail[0] + Math.cos(a) * reach, tail[1] + Math.sin(a) * reach]
      const b = heading + Math.PI + flick * 0.4
      const veil = new Path2D()
      veil.moveTo(tail[0], tail[1])
      veil.quadraticCurveTo(tail[0] + Math.cos(a + s * 0.5) * reach * 0.6, tail[1] + Math.sin(a + s * 0.5) * reach * 0.6, tip[0], tip[1])
      veil.quadraticCurveTo(tail[0] + Math.cos(b) * reach * 0.62, tail[1] + Math.sin(b) * reach * 0.62, tail[0], tail[1])
      ctx.fillStyle = fin
      ctx.fill(veil)
      ctx.strokeStyle = rim
      ctx.lineWidth = 1
      ctx.stroke(veil)
      // Loose strands past the tip, like a brush running dry
      ctx.lineWidth = size * 0.008
      for (let j = 0; j < 4; j++) {
        const c = a + (j - 1.5) * 0.13
        const end = reach * (0.98 + 0.1 * Math.sin(j * 5 + s))
        ctx.beginPath()
        ctx.moveTo(tail[0] + Math.cos(c) * reach * 0.45, tail[1] + Math.sin(c) * reach * 0.45)
        ctx.quadraticCurveTo(tail[0] + Math.cos(c + s * 0.2) * reach * 0.8, tail[1] + Math.sin(c + s * 0.2) * reach * 0.8, tail[0] + Math.cos(c) * end, tail[1] + Math.sin(c) * end)
        ctx.strokeStyle = body
        ctx.stroke()
      }
    }

    // Paddling fins
    for (const [i, reach, spread] of [
      [4, 0.24, 0.85],
      [10, 0.13, 0.7],
    ] as const) {
      for (const s of [-1, 1]) {
        const root = side(i, s * WIDTHS[i]! * size * 0.8)
        const a = headingAt(i) + Math.PI - s * (spread + Math.sin(this.phase * 0.5 + i) * 0.22)
        const f = new Path2D()
        const r = reach * size
        f.moveTo(root[0], root[1])
        f.quadraticCurveTo(root[0] + Math.cos(a - s * 0.55) * r * 0.75, root[1] + Math.sin(a - s * 0.55) * r * 0.75, root[0] + Math.cos(a) * r, root[1] + Math.sin(a) * r)
        f.quadraticCurveTo(root[0] + Math.cos(a + s * 0.5) * r * 0.55, root[1] + Math.sin(a + s * 0.5) * r * 0.55, root[0], root[1])
        ctx.fillStyle = fin
        ctx.fill(f)
        ctx.strokeStyle = rim
        ctx.lineWidth = 1
        ctx.stroke(f)
      }
    }

    const nose: Point = [points[0]![0] + Math.cos(headingAt(0)) * size * 0.035, points[0]![1] + Math.sin(headingAt(0)) * size * 0.035]
    const outline = blob([
      nose,
      ...points.map((_, i) => side(i, WIDTHS[i]! * size)),
      ...points.map((_, i) => side(SEGMENTS - 1 - i, -WIDTHS[SEGMENTS - 1 - i]! * size)),
    ])
    ctx.fillStyle = body
    ctx.fill(outline)
    ctx.save()
    ctx.clip(outline)
    for (const { i, side: s, r, color } of this.marks) {
      const [x, y] = side(i, s * WIDTHS[i]! * size)
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.ellipse(x, y, r * 1.5, r, headingAt(i), 0, TAU)
      ctx.fill()
    }
    ctx.restore()
    ctx.strokeStyle = rim
    ctx.lineWidth = kind === 'black' ? 1.8 : 1.2
    ctx.stroke(outline)

    // Back fin and eyes
    ctx.beginPath()
    points.slice(5, 12).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.lineWidth = size * 0.022
    ctx.strokeStyle = fin
    ctx.stroke()
    for (const s of [-1, 1]) {
      const [x, y] = side(1, s * WIDTHS[1]! * size * 0.82)
      ctx.fillStyle = kind === 'black' ? PAPER : INK
      ctx.beginPath()
      ctx.arc(x, y, Math.max(1.4, size * 0.013), 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }
}

const createSchool = (w: number, h: number, shade: Box | null) => {
  const scale = clamp(w / 1300, 0.55, 1)
  const fish: [Kind, number, number, number][] = [
    // kind, length, x, y
    ['black', 300, 0.55, 0.6],
    ['red', 320, 0.55, 0.3],
    ['tricolour', 310, 0.85, 0.35],
  ]
  const school = fish.map(([kind, length, x, y], i) => new Koi(kind, length * scale, x * w, y * h, i + 1))
  const pointer = { x: -1e4, y: -1e4 }
  // Let bodies bend into natural curves before anyone sees them
  for (let i = 0; i < 150; i++) for (const koi of school) koi.swim({ t: i / 30, dt: 1 / 30, w, h, pointer }, shade)
  return school
}

const bubbles = ({ ctx, t, box }: Frame) => {
  const rand = seeded(7)
  ctx.strokeStyle = PAPER
  ctx.globalAlpha = 0.55
  ctx.lineWidth = 1.3
  for (let i = 0; i < 26; i++) {
    const r = 2 + rand() ** 2 * 15
    const x = rand() * box.w + Math.sin(t * 1.2 + i) * 8
    const speed = 16 + rand() * 40
    const y = box.h - (((rand() * box.h + t * speed) % (box.h + 60)) - 30)
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, r * 0.66, 3.5, 4.5)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

/** A round, bulge-eyed goldfish in ink, facing +x, trailing two ragged tail lobes. */
const goldfish = (sway: number) => {
  const ink = sprite(170, (ctx) => {
    const rand = seeded(3)
    ctx.fillStyle = ctx.strokeStyle = INK
    // Each lobe is a bundle of brush strokes, thick at the root and curling at the tip
    for (const s of [-1, 1])
      for (let i = 0; i < 7; i++) {
        const spread = s * (0.12 + i * 0.13) + sway * 0.7
        const long = 70 - i * 5 + rand() * 12
        const [ex, ey] = [-4 - Math.cos(spread) * long, Math.sin(spread) * long]
        const curl = s * (10 + i * 2) + sway * 24
        paint(ctx, new Path2D(`M2 ${s * 6 - 5} C-18 ${s * (7 + i * 2)} ${ex * 0.6} ${ey * 1.15 + curl * 0.5} ${ex} ${ey - curl * 0.4} C${ex * 0.6} ${ey * 0.7 + curl * 0.3} -14 ${s * (3 + i)} 2 ${s * 6 + 5}z`), INK)
      }
    for (const s of [-1, 1]) {
      paint(ctx, new Path2D(`M26 ${s * 12} C24 ${s * 26} ${10 + sway * 8} ${s * 40} ${-6 + sway * 10} ${s * 44} C6 ${s * 32} 6 ${s * 22} 10 ${s * 12}z`), INK)
      ctx.beginPath()
      ctx.arc(43, s * 13, 9.5, 0, TAU)
      ctx.fill()
    }
    ctx.beginPath()
    ctx.ellipse(20, 0, 28, 18, 0, 0, TAU)
    ctx.fill()
    ctx.lineWidth = 1
    ctx.strokeStyle = 'rgba(235,231,223,.45)'
    ctx.stroke(new Path2D('M8 -9 Q20 -14 32 -8 M2 -3 Q18 -8 32 -3 M6 4 Q18 1 30 4 M40 -17 Q45 -19 48 -14 M40 17 Q45 19 48 14'))
  })
  // One halo round the whole silhouette, as if the ink were backlit
  return sprite(170, (ctx) => {
    ctx.shadowColor = 'rgba(235,231,223,.9)'
    ctx.shadowBlur = 12
    ctx.drawImage(ink, -85, -85, 170, 170)
  })
}

const CUT = -0.3
const SCATTER = 0.8

export const createPond = (): Power => {
  let school: Koi[] = []
  let width = 0
  let origin: Point = [0, 0]
  const frames = [-0.5, -0.2, 0.15, 0.5].map(goldfish)

  /** The black screen on one side of the cut, slid `gap` away from it. */
  const half = ({ cx, cy, w, h }: Cover, side: number, gap: number) => {
    const far = w + h
    const [c, s] = [Math.cos(CUT), Math.sin(CUT)]
    const point = (x: number, y: number): Point => [cx + x * c - y * s, cy + x * s + y * c]
    const path = new Path2D()
    path.moveTo(...point(-far, side * gap))
    path.lineTo(...point(far, side * gap))
    path.lineTo(...point(far, side * far))
    path.lineTo(...point(-far, side * far))
    return path
  }

  const opening = (cover: Cover) => {
    const { ctx, age, w, h, cx, cy, top } = cover
    const gap = 16 * ease((age - 0.55) / 0.3)
    const screen = new Path2D()
    for (const side of [-1, 1]) screen.addPath(half(cover, side, gap))
    if (age < SCATTER) {
      paint(ctx, screen, INK)
    } else {
      // Every patch of the black screen shrinks into a fish that swims off
      const cell = clamp(w / 11, 74, 140)
      const rand = seeded(29)
      const [sin, cos] = [Math.sin(CUT), Math.cos(CUT)]
      const patches: { x: number; y: number; a: number; k: number; size: number }[] = []
      for (let gy = -1; gy * cell < h + cell; gy++)
        for (let gx = -1; gx * cell < w + cell; gx++) {
          const x = (gx + rand() * 0.3) * cell
          const y = (gy + rand() * 0.3) * cell
          const from = Math.abs((y - cy) * cos - (x - cx) * sin) / h
          const k = clamp((age - SCATTER - from * 0.5 - rand() * 0.16) / 1.15)
          patches.push({ x, y, a: Math.atan2(y - cy, x - cx) + (rand() - 0.5) * 1.5, k, size: cell * (0.7 + rand() * 1.1) })
        }
      ctx.save()
      ctx.clip(screen)
      ctx.fillStyle = INK
      ctx.beginPath()
      for (const { x, y, k } of patches) {
        const r = cell * 1.12 * (1 - ease(k * 1.7))
        ctx.moveTo(x + r, y)
        ctx.arc(x, y, r, 0, TAU)
      }
      ctx.fill()
      ctx.restore()
      const black = school[0]
      const home: Point = black ? [origin[0] + black.head[0], origin[1] + black.head[1]] : [cx, cy]
      const nearest = patches.reduce((a, b) => (Math.hypot(a.x - home[0], a.y - home[1]) < Math.hypot(b.x - home[0], b.y - home[1]) ? a : b))
      for (const [i, patch] of patches.entries()) {
        const { x, y, a, k, size } = patch
        if (k <= 0 || k >= 1) continue
        const frame = frames[Math.floor(age * 11 + i) % 4]!
        if (patch === nearest) {
          stamp(ctx, frame, lerp(x, home[0], ease(k)), lerp(y, home[1], ease(k)), size * 1.6, a, clamp(k * 6) * clamp((1 - k) * 4))
          continue
        }
        const swim = k ** 1.7 * w * 0.62
        const turn = a + Math.sin(k * 7 + i) * 0.22
        stamp(ctx, frame, x + Math.cos(a) * swim, y + Math.sin(a) * swim, size * 1.5, turn, clamp(k * 6) * clamp((1 - k) * 3))
      }
    }
    // The cut itself
    const across = clamp((age - 0.3) / 0.2)
    const fade = clamp((1.15 - age) / 0.5)
    if (across > 0 && fade > 0) {
      const long = (w + h) * 1.2
      ctx.beginPath()
      ctx.rect(0, top - h, w * ease(across), h * 3)
      ctx.clip()
      ctx.globalAlpha = fade
      at(ctx, cx, cy, CUT, 1, () => {
        paint(ctx, crescent(long, 20 * fade, 0), looks.red.body)
        paint(ctx, crescent(long, 11 * fade, 0), '#fffaf4')
      })
      ctx.globalAlpha = 1
    }
  }

  const scene = (frame: Frame) => {
    const { ctx, t, dt, box, pointer, anchor } = frame
    origin = [box.x, box.y]
    ctx.translate(box.x, box.y)
    bubbles(frame)
    const local = { x: pointer.x - box.x, y: pointer.y - box.y }
    const portrait = anchor('portrait')
    const shade = portrait && { ...portrait, x: portrait.x - box.x, y: portrait.y - box.y }
    if (width !== box.w) {
      width = box.w
      school = createSchool(box.w, box.h, shade)
    }
    for (const koi of school) {
      if (dt > 0) koi.swim({ t, dt, w: box.w, h: box.h, pointer: local }, shade)
      koi.draw(ctx, 1)
    }
  }
  return { scene, opening, lasts: 2.7 }
}
