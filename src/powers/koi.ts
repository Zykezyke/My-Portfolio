import { blob, clamp, INK, PAPER, seeded, TAU, type Ctx, type Frame, type Scene } from './kit'

/* Enten: black, red and tricolour koi roaming the intro, seen from above. */

type Kind = 'black' | 'red' | 'tricolour'
type Point = [number, number]

const SEGMENTS = 18
const WIDTHS = [0.05, 0.085, 0.108, 0.122, 0.13, 0.132, 0.128, 0.12, 0.11, 0.098, 0.086, 0.073, 0.061, 0.05, 0.041, 0.034, 0.029, 0.027]

const looks: Record<Kind, { body: string; fin: string; rim: string; patches: string[] }> = {
  black: { body: INK, fin: 'rgba(24,24,30,.8)', rim: 'rgba(235,231,223,.75)', patches: ['#24242c'] },
  red: { body: '#c9302c', fin: 'rgba(224,92,78,.55)', rim: 'rgba(255,205,190,.6)', patches: ['#e8513f', PAPER] },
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

  swim({ t, dt, w, h, pointer }: Pick<Frame, 't' | 'dt' | 'w' | 'h' | 'pointer'>) {
    const head = this.spine[0]!
    const margin = this.length * 0.6
    let turn = Math.sin(t * 0.55 + this.seed * 2.1) * 0.55 + Math.sin(t * 0.21 + this.seed) * 0.5
    let speed = this.length * (0.42 + 0.14 * Math.sin(t * 0.4 + this.seed))

    if (head[0] < -margin * 0.2 || head[0] > w + margin * 0.2 || head[1] < 60 || head[1] > h - 10) {
      const home = Math.atan2(h * 0.52 - head[1], w * 0.5 - head[0])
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

    // Tail: two long veils that lag behind the body
    const tail = points[SEGMENTS - 1]!
    const heading = headingAt(SEGMENTS - 1)
    const flick = Math.sin(this.phase - SEGMENTS * 0.42 - 0.6) * 0.45
    for (const s of [-1, 1]) {
      const a = heading + Math.PI + flick + s * 0.36
      const reach = size * 0.36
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

const createSchool = (w: number, h: number) => {
  const scale = clamp(w / 1300, 0.55, 1)
  const fish: [Kind, number, number, number][] = [
    // kind, length, x, y
    ['black', 250, 0.62, 0.72],
    ['red', 215, 0.52, 0.55],
    ['tricolour', 235, 0.8, 0.3],
    ['red', 130, 0.7, 0.85],
    ['black', 150, 0.4, 0.8],
    ['tricolour', 140, 0.9, 0.6],
    ['black', 105, 0.56, 0.9],
    ['red', 100, 0.3, 0.3],
  ]
  const school = fish.map(([kind, length, x, y], i) => new Koi(kind, length * scale, x * w, y * h, i + 1))
  const pointer = { x: -1e4, y: -1e4 }
  // Let bodies bend into natural curves before anyone sees them
  for (let i = 0; i < 90; i++) for (const koi of school) koi.swim({ t: i / 30, dt: 1 / 30, w, h, pointer })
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

export const createPond = (): Scene => {
  let school: Koi[] = []
  let width = 0
  return (frame) => {
    const { ctx, t, dt, box, age, pointer } = frame
    if (width !== box.w) {
      width = box.w
      school = createSchool(box.w, box.h)
    }
    ctx.translate(box.x, box.y)
    bubbles(frame)
    const local = { x: pointer.x - box.x, y: pointer.y - box.y }
    for (const koi of school) {
      if (dt > 0) koi.swim({ t, dt, w: box.w, h: box.h, pointer: local })
      koi.draw(ctx, clamp(0.25 + age))
    }
  }
}
