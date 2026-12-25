import { AWAY, blob, clamp, crescent, ease, INK, lerp, merge, paint, PAPER, place, ribbon, seeded, sprite, stamp, TAU, trim, at, shutters, type Box, type Cover, type Ctx, type Frame, type Power } from './kit'

/* Enten: three koi, one black, one red and one tricolour, roam the intro. It opens on a
   black screen that is cut in two and scatters into black fish. One of them stays. */

type Kind = 'black' | 'red' | 'tricolour'
type Point = [number, number]

const SEGMENTS = 20
/** The body ends here along the spine. The rest is tail. */
const HIP = 9
const WIDTHS = [0.042, 0.06, 0.068, 0.08, 0.086, 0.078, 0.06, 0.042, 0.03, 0.028]

/** One fin: three long fingers curling back towards the tail. Root at the origin, y outwards. */
const FIN =
  'M10 -4 C16 10 12 22 0 32 C-14 44 -34 49 -58 46 C-42 42 -30 37 -21 29 C-36 33 -54 30 -70 20 C-50 22 -34 19 -22 11 C-34 12 -46 8 -56 -2 C-40 2 -26 0 -12 -8z'

const looks: Record<Kind, { body: string; hatch: string; eye: string; wisps: string[]; patches: string[] }> = {
  black: { body: INK, hatch: 'rgba(235,231,223,.55)', eye: INK, wisps: [INK], patches: [] },
  red: { body: '#c9302c', hatch: '#5f0f0f', eye: '#8d1a1a', wisps: ['#c9302c', '#a92222'], patches: ['#a92222'] },
  tricolour: { body: PAPER, hatch: 'rgba(8,8,11,.5)', eye: INK, wisps: [PAPER, '#cf352d', INK, PAPER], patches: ['#cf352d', INK, '#cf352d'] },
}

/** How each wisp of the tail leaves the hip: sideways reach, length, thickness, curl at the tip. */
const WISPS = [
  [0.25, 0.76, 0.046, 0.08],
  [0.15, 1, 0.062, -0.03],
  [0.065, 0.6, 0.044, 0.05],
] as const

/** Draws a koi seen from above along its spine: bulging eyes, slim body, and fins and tail of ink. */
export const drawKoi = (ctx: Ctx, spine: readonly Point[], size: number, kind: Kind, phase: number) => {
  const { body, hatch, eye, wisps, patches } = looks[kind]
  const points = spine.map(([x, y], i): Point => {
    const [px, py] = spine[Math.max(0, i - 1)]!
    const [nx, ny] = spine[Math.min(SEGMENTS - 1, i + 1)]!
    const d = Math.hypot(px - nx, py - ny) || 1
    const sway = Math.sin(phase - i * 0.42) * size * 0.05 * (i / SEGMENTS) ** 1.2
    return [x - ((py - ny) / d) * sway, y + ((px - nx) / d) * sway]
  })
  const headingAt = (i: number) => {
    const [ax, ay] = points[Math.max(0, i - 1)]!
    const [bx, by] = points[Math.min(SEGMENTS - 1, i + 1)]!
    return Math.atan2(ay - by, ax - bx)
  }
  /** A point beside the spine; `i` may fall between segments. */
  const beside = (i: number, amount: number): Point => {
    const low = Math.min(SEGMENTS - 2, Math.floor(i))
    const k = i - low
    const from = headingAt(low)
    const turn = headingAt(low + 1) - from
    const a = from + Math.atan2(Math.sin(turn), Math.cos(turn)) * k + Math.PI / 2
    return [lerp(points[low]![0], points[low + 1]![0], k) + Math.cos(a) * amount, lerp(points[low]![1], points[low + 1]![1], k) + Math.sin(a) * amount]
  }

  const tail: { path: Path2D; color: string }[] = []
  for (const s of [-1, 1])
    for (const [n, [reach, long, thick, curl]] of WISPS.entries()) {
      const line = Array.from({ length: 19 }, (_, j) => {
        const k = j / 18
        const out = reach * Math.sin(k * Math.PI * 0.5) ** 1.5 + curl * k ** 3 + 0.016 * Math.sin(phase * 0.8 + n * 2 - k * 4) * k
        return beside(HIP - 1 + k * long * (SEGMENTS - HIP - 0.01), s * (0.012 + out) * size)
      })
      const path = ribbon(line, (k) => size * thick * Math.sin(Math.min(1, k * 2.4 + 0.3) * Math.PI * 0.5) * (1 - k) ** 1.15)
      tail.push({ path, color: wisps[(n + (s > 0 ? 1 : 0)) % wisps.length]! })
    }
  const fin = new Path2D(FIN)
  const fins = ([
    [4.6, 0.8],
    [7, 0.42],
  ] as const).flatMap(([i, scale]) =>
    [-1, 1].map((s) => {
      const [x, y] = beside(i, s * WIDTHS[Math.floor(i)]! * size * 0.7)
      const k = (size / 300) * scale
      return place(fin, x, y, headingAt(Math.floor(i)) + s * Math.sin(phase * 0.5 + i) * 0.16, k, s * k)
    }),
  )
  const trunk = blob([
    beside(0, 0).map((v, axis) => v + (axis ? Math.sin(headingAt(0)) : Math.cos(headingAt(0))) * size * 0.03) as Point,
    ...WIDTHS.map((width, i) => beside(i, width * size)),
    ...WIDTHS.map((_, i) => beside(HIP - i, -WIDTHS[HIP - i]! * size)),
  ])
  const eyes = [-1, 1].map((s) => {
    const [x, y] = beside(0.8, s * size * 0.086)
    const ball = new Path2D()
    ball.arc(x, y, size * 0.058, 0, TAU)
    return { ball, x, y }
  })

  // A pale halo round the whole silhouette, as if the ink were backlit
  const all = merge([...tail.map(({ path }) => path), ...fins, trunk, ...eyes.map(({ ball }) => ball)])
  ctx.lineJoin = ctx.lineCap = 'round'
  for (const [width, color] of [
    [0.05, 'rgba(235,231,223,.1)'],
    [0.026, 'rgba(235,231,223,.22)'],
    [0.009, 'rgba(235,231,223,.95)'],
  ] as const) {
    ctx.strokeStyle = color
    ctx.lineWidth = size * width
    ctx.stroke(all)
  }
  for (const { path, color } of tail) paint(ctx, path, color)
  for (const path of fins) paint(ctx, path, wisps[0])
  paint(ctx, trunk, body)
  ctx.save()
  ctx.clip(trunk)
  patches.forEach((color, n) => {
    const [x, y] = beside(1.4 + n * 2.7, (n % 2 ? 0.035 : -0.03) * size)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x, y, size * 0.062, size * 0.05, headingAt(2 + n * 2) + n, 0, TAU)
    ctx.fill()
  })
  ctx.restore()
  // Hatching along the back and down each wisp
  ctx.strokeStyle = hatch
  ctx.lineWidth = size * 0.0042
  ctx.beginPath()
  for (const [from, to, off] of [
    [1.6, 4.4, -0.05],
    [2.2, 6.2, -0.028],
    [1.8, 7.6, -0.006],
    [3, 7, 0.018],
    [2, 5, 0.042],
  ] as const)
    for (let j = 0; j <= 6; j++) {
      const [x, y] = beside(lerp(from, to, j / 6), off * size * (1 - j * 0.07))
      if (j) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    }
  for (const s of [-1, 1])
    for (const [reach, long] of WISPS)
      for (let j = 0; j <= 6; j++) {
        const k = 0.12 + j * 0.07
        const [x, y] = beside(HIP - 1 + k * long * (SEGMENTS - HIP - 0.01), s * (0.012 + reach * Math.sin(k * Math.PI * 0.5) ** 1.5) * size)
        if (j) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
      }
  ctx.stroke()
  for (const { ball, x, y } of eyes) {
    paint(ctx, ball, eye)
    ctx.strokeStyle = 'rgba(235,231,223,.7)'
    ctx.lineWidth = size * 0.005
    ctx.beginPath()
    ctx.arc(x, y, size * 0.039, headingAt(0) - 0.9, headingAt(0) + 0.5)
    ctx.stroke()
  }
}

class Koi {
  private spine: Point[]
  private angle: number
  private phase: number

  constructor(
    readonly kind: Kind,
    readonly length: number,
    private home: Point,
    private seed: number,
    w: number,
    h: number,
  ) {
    const rand = seeded(seed * 977)
    this.angle = rand() * TAU
    this.phase = rand() * TAU
    this.spine = Array.from({ length: SEGMENTS }, (_, i) => [
      home[0] * w - Math.cos(this.angle) * i * (length / SEGMENTS),
      home[1] * h - Math.sin(this.angle) * i * (length / SEGMENTS),
    ])
  }

  get heading() {
    return this.angle
  }

  get head(): Point {
    return this.spine[0]!
  }

  /** `shade` is a part of the pond the koi would be hidden in, so they turn away from it. */
  swim({ t, dt, w, h, pointer }: Pick<Frame, 't' | 'dt' | 'w' | 'h' | 'pointer'>, shade: Box | null, school: readonly Koi[]) {
    const head = this.spine[0]!
    let turn = Math.sin(t * 0.55 + this.seed * 2.1) * 0.55 + Math.sin(t * 0.21 + this.seed) * 0.5
    let speed = this.length * (0.42 + 0.14 * Math.sin(t * 0.4 + this.seed))

    const hidden = shade && head[0] > shade.x - 60 && head[0] < shade.x + shade.w + 40 && head[1] > shade.y - 60
    // Each has its own stretch of water to come back to
    const inset = Math.min(90, w * 0.08)
    if (head[0] < inset || head[0] > w - inset || head[1] < 150 || head[1] > h - 60 || hidden) {
      const home = Math.atan2(h * this.home[1] - head[1], w * this.home[0] - head[0])
      turn = Math.sin(home - this.angle) * 2.8
    }
    // They veer off well before the pointer reaches them, and bolt when it gets close
    const dx = head[0] - pointer.x
    const dy = head[1] - pointer.y
    const fear = clamp(1 - Math.hypot(dx, dy) / 300)
    if (fear > 0) {
      turn = lerp(turn, Math.sin(Math.atan2(dy, dx) - this.angle) * 9, clamp(fear * 2.2))
      speed *= 1 + fear * 2.8
    }
    // They keep a little water between them
    for (const other of school) {
      if (other === this) continue
      const [ox, oy] = [head[0] - other.head[0], head[1] - other.head[1]]
      const near = clamp(1 - Math.hypot(ox, oy) / (this.length * 1.25))
      turn += Math.sin(Math.atan2(oy, ox) - this.angle) * 2.6 * near
    }
    this.angle += turn * dt
    this.phase += dt * (2.6 + (speed / this.length) * 5)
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

  /** Holds still in a natural curve with its head at `x`, `y`. */
  pose(x: number, y: number, angle: number, bend: number) {
    this.angle = angle
    const gap = this.length / SEGMENTS
    let back = angle + Math.PI
    this.spine = [[x, y]]
    for (let i = 1; i < SEGMENTS; i++) {
      back += bend * Math.sin((i / SEGMENTS) * 5)
      const [px, py] = this.spine[i - 1]!
      this.spine.push([px + Math.cos(back) * gap, py + Math.sin(back) * gap])
    }
  }

  draw(ctx: Ctx) {
    drawKoi(ctx, this.spine, this.length, this.kind, this.phase)
  }
}

const createSchool = (w: number, h: number, shade: Box | null) => {
  const scale = clamp(w / 1300, 0.55, 1)
  const fish: [Kind, number, number, number][] = [
    // kind, length, x, y
    ['black', 330, 0.58, 0.62],
    ['red', 340, 0.5, 0.32],
    ['tricolour', 335, 0.82, 0.3],
  ]
  const school = fish.map(([kind, length, x, y], i) => new Koi(kind, length * scale, [x, y], i + 1, w, h))
  const pointer = AWAY
  // Let bodies bend into natural curves before anyone sees them
  for (let i = 0; i < 150; i++) for (const koi of school) koi.swim({ t: i / 30, dt: 1 / 30, w, h, pointer }, shade, school)
  return school
}

/** For the still picture: each koi in open water beside the text and the portrait, the black one foremost. */
const arrange = ([black, red, tricolour]: readonly Koi[], w: number, photo: Box) => {
  const [right, foot] = [photo.x + photo.w, photo.y + photo.h]
  const up = -Math.PI / 2
  const long = black!.length
  if (photo.x < w * 0.5) {
    // The portrait lies under the text
    black!.pose(w - long * 0.3, 118, up - 0.12, 0.07)
    red!.pose(w * 0.62, foot + 42, 0.1, 0.06)
    tricolour!.pose(w * 0.74, photo.y - 22, 0.15, -0.05)
    return
  }
  if (w < 1000) {
    black!.pose(photo.x + photo.w * 0.5, foot + long * 1.15, -up - 0.15, 0.07)
    tricolour!.pose(photo.x + photo.w * 0.6, photo.y - long * 0.62, up + 0.2, -0.07)
  } else {
    black!.pose(photo.x - long * 0.44, 150, up + 0.14, 0.07)
    if (w - right > 190) tricolour!.pose(right + (w - right) * 0.5, photo.y + photo.h * 0.92, -up - 0.25, -0.07)
    else tricolour!.pose(right - 30, foot + 62, 0.1, -0.05)
  }
  red!.pose(photo.x - (w < 1000 ? long * 0.7 : 20), foot + (w < 1000 ? long : 58), 0.12, 0.06)
}

const bubbles = ({ ctx, t, box, density }: Frame) => {
  const rand = seeded(7)
  ctx.strokeStyle = PAPER
  ctx.globalAlpha = 0.4
  ctx.lineWidth = 1.3
  for (let i = 0; i < 10 * density; i++) {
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

/** The black koi mid-stroke, for the shoal in the opening. */
const swimmer = (bend: number) => {
  const picture = sprite(170, (ctx) => {
    const spine = Array.from({ length: SEGMENTS }, (_, i): Point => [66 - i * 7.6, Math.sin(i * 0.16) * bend * i * 0.9])
    drawKoi(ctx, spine, 150, 'black', bend * 3)
  })
  // Its tail swings to one side
  return trim(picture, 170, -85, bend < 0 ? -67 : -56, 76, bend < 0 ? 54 : 63)
}

const CUT = -0.3
/** When the blade passes and the dark starts to part. */
const PART = 0.62

export const createPond = (): Power => {
  let school: Koi[] = []
  let width = 0
  let posed = false
  const frames = [-0.5, -0.2, 0.15, 0.5].map(swimmer)

  const opening = (cover: Cover) => {
    const { ctx, age, w, h, cx, cy, view } = cover
    // The dark is a packed shoal. Their outlines surface first, then they swim off and take it with them
    const cell = clamp(w / 11, 90, 140)
    const [sin, cos] = [Math.sin(CUT), Math.cos(CUT)]
    const black = school[0]
    const home: Point = black ? [black.head[0], black.head[1]] : [cx, cy]
    const shoal: { x: number; y: number; a: number; k: number; size: number; away: number; id: number }[] = []
    for (let gy = Math.floor(view.top / cell) - 1; gy * cell < view.bottom + cell; gy++) {
      // Each row keeps its fish as others scroll in and out
      const rand = seeded(29 + gy * 131)
      for (let gx = -1; gx * cell < w + cell; gx++) {
        const x = (gx + rand() * 0.3) * cell
        const y = (gy + rand() * 0.3) * cell
        const off = (y - cy) * cos - (x - cx) * sin
        // Those beside the cut leave first, each heading away from it
        const k = clamp((age - PART - Math.min(0.6, Math.abs(off) / h) * 0.55 - rand() * 0.12) / (1.25 + rand() * 0.3))
        const a = CUT + (off < 0 ? -1 : 1) * (Math.PI / 2) + (rand() - 0.5) * 2
        shoal.push({ x, y, a, k, size: cell * (1.3 + rand() * 1.5), away: Math.hypot(x - home[0], y - home[1]), id: gx * 7 + gy * 13 + 90 })
      }
    }
    const staying = shoal.reduce((a, b) => (a.away < b.away ? a : b))
    const fish = shoal.map((one) => {
      const { x, y, a, k, size, id: i } = one
      const idle = Math.sin(age * 2.4 + i) * 5
      const glide = k * k * (3 - 2 * k)
      if (one === staying && black) {
        // This one crosses to where the black koi swims, and becomes it
        const turn = Math.atan2(Math.sin(black.heading - a), Math.cos(black.heading - a))
        const long = black.length * (170 / 150)
        const angle = a + turn * ease(k)
        const middle = black.length * 0.44
        return { x: lerp(x, home[0] - Math.cos(angle) * middle, glide), y: lerp(y, home[1] - Math.sin(angle) * middle, glide), a: angle, k, size: lerp(size, long, glide), fade: clamp((1 - k) * 5), id: i }
      }
      const swim = k ** 1.8 * (w * 0.5 + h * 0.5) + idle
      const angle = a + Math.sin(k * 6 + i) * 0.25 * k
      return { x: x + Math.cos(angle) * swim, y: y + Math.sin(angle) * swim, a: angle, k, size, fade: clamp((1 - k) * 2.6), id: i }
    })
    ctx.fillStyle = INK
    ctx.beginPath()
    for (const { x, y, a, k } of fish) {
      // The dark each one carries thins to its own body
      const r = cell * 1.2 * (1 - ease(k * 1.9))
      if (r < 1) continue
      ctx.moveTo(x + Math.cos(a) * r * (1 + k), y + Math.sin(a) * r * (1 + k))
      ctx.ellipse(x, y, r * (1 + k), r, a, 0, TAU)
    }
    ctx.fill()
    const surfaced = clamp((age - 0.1) / 0.6) ** 1.5
    for (const { x, y, a, k, size, fade, id } of fish) {
      if (k >= 1) continue
      stamp(ctx, frames[Math.floor(age * (3 + 9 * k) + id) % 4]!, x, y, size, a, Math.max(surfaced * 0.4, clamp(k * 10)) * fade)
    }
    // The cut itself
    const across = clamp((age - 0.4) / 0.2)
    const fade = clamp((1.15 - age) / 0.5)
    if (across > 0 && fade > 0) {
      const long = (w + h) * 1.2
      ctx.beginPath()
      ctx.rect(0, -h, w * ease(across), h * 3)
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
    const { ctx, t, dt, box, view, pointer, still, age, anchor } = frame
    ctx.translate(box.x, box.y)
    bubbles(frame)
    const local = { x: pointer.x - box.x, y: pointer.y - box.y }
    const portrait = anchor('portrait')
    const shade = portrait && { ...portrait, x: portrait.x - box.x, y: portrait.y - box.y }
    if (width !== box.w || posed !== still) {
      width = box.w
      posed = still
      school = createSchool(box.w, box.h, shade)
    }
    if (still && shade) arrange(school, box.w, shade)
    for (const koi of school) {
      if (dt > 0) koi.swim({ t, dt, w: box.w, h: box.h, pointer: local }, shade, school)
      const y = box.y + koi.head[1]
      // Until the dark parts, nobody can see them
      if (age >= PART && y > view.top - koi.length * 1.4 && y < view.bottom + koi.length * 1.4) koi.draw(ctx)
    }
  }
  return { scene, opening, gather: (cover, k) => shutters(cover, k, Math.tan(CUT)), lasts: 2.9 }
}
