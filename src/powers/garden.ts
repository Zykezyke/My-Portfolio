import { shape, at, brushed, clamp, ease, INK, lerp, mod, paint, ribbon, seeded, sprite, stamp, TAU, tileDown, shutters, type Box, type Cover, type Ctx, type Frame, type Power, type Range } from './kit'

/* Magatsumi: black liquid spreads, a field of flowers drinks from it, and pure
   black insects move through it. It opens with Centipede: it curls into
   a ring, collapses into itself, and bursts into a slash that travels out over the section. */

const RIM = 'rgba(205,190,235,.6)'

const petalRing = (ctx: Ctx, count: number, length: number, width: number, fill: string, vein: string, offset = 0) => {
  for (let i = 0; i < count; i++) {
    at(ctx, 0, 0, offset + (i / count) * TAU, 1, () => {
      const p = new Path2D()
      p.moveTo(0, 0)
      p.bezierCurveTo(-width, -length * 0.35, -width * 0.9, -length * 0.8, 0, -length)
      p.bezierCurveTo(width * 0.9, -length * 0.8, width, -length * 0.35, 0, 0)
      paint(ctx, p, fill, 'rgba(20,14,30,.55)', 1.2)
      paint(ctx, new Path2D(`M0 -6 V${-length * 0.78}`), undefined, vein, 1.6)
    })
  }
}

export const lilySprite = (detail?: number) =>
  sprite(150, (ctx) => {
    petalRing(ctx, 3, 64, 19, '#d9d5cf', 'rgba(150,160,120,.7)', Math.PI / 3)
    petalRing(ctx, 3, 70, 21, '#f3f0ea', 'rgba(150,160,120,.7)')
    for (let i = 0; i < 6; i++)
      at(ctx, 0, 0, (i / 6) * TAU + 0.5, 1, () => {
        paint(ctx, shape('M0 0 Q4 -16 1 -30'), undefined, '#b7bd7d', 1.6)
        paint(ctx, shape('M-4 -31 h9 v4 h-9z'), '#c4762b')
      })
  }, detail)

const drawButterfly = (ctx: Ctx, flap: number) => {
  for (const s of [-1, 1]) {
    ctx.save()
    ctx.scale(s * flap, 1)
    const upper = shape('M4 -8 C20 -70 74 -116 128 -112 C140 -84 126 -40 96 -18 C70 -4 28 0 4 2z')
    const lower = shape('M4 2 C36 2 80 10 94 34 C100 58 84 78 70 78 L66 104 L54 80 C32 74 12 40 4 12z')
    paint(ctx, lower, INK, RIM, 2)
    paint(ctx, upper, INK, RIM, 2)
    ctx.strokeStyle = 'rgba(169,139,224,.75)'
    ctx.lineWidth = 1.5
    ctx.stroke(shape('M8 -6 C36 -44 76 -84 118 -102 M8 -4 C44 -28 84 -48 122 -64 M8 -2 C44 -12 74 -22 104 -30 M8 6 C36 16 62 30 84 40 M8 8 C26 30 44 54 58 72'))
    ctx.fillStyle = '#a98be0'
    for (const [x, y, r] of [
      [104, -84, 7],
      [100, -58, 5],
      [84, -36, 4],
      [72, 48, 7],
    ] as const) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }
  paint(ctx, shape('M0 -30 C7 -22 6 30 0 52 C-6 30 -7 -22 0 -30z'), INK, RIM, 1.6)
  paint(ctx, shape('M-1 -28 C-8 -52 -22 -62 -32 -60 M1 -28 C8 -52 22 -62 32 -60'), undefined, RIM, 1.8)
}

export const dragonfly = (ctx: Ctx, t: number) => {
  const beat = 0.75 + 0.25 * Math.sin(t * 40)
  for (const s of [-1, 1])
    for (const [a, l] of [
      [1.15, 74],
      [1.6, 66],
    ] as const)
      at(ctx, 14, 0, s * a * beat, 1, () => paint(ctx, new Path2D(`M0 -3 C${l * 0.4} -12 ${l * 0.9} -9 ${l} 0 C${l * 0.8} 7 ${l * 0.3} 5 0 3z`), 'rgba(8,8,11,.72)', RIM, 1.2))
  paint(ctx, shape('M36 0 C36 -9 24 -9 20 -5 C10 -8 2 -6 -2 -3 L-86 -2 L-88 2 L-2 3 C2 6 10 8 20 5 C24 9 36 9 36 0z'), INK, RIM, 1.4)
}

const spider = (ctx: Ctx, t: number) => {
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const a = -0.9 + i * 0.52 + Math.sin(t * 2.4 + i * 1.7 + s) * 0.07
      const kx = Math.cos(a) * 36 * s
      const ky = Math.sin(a) * 36 - 8
      const leg = new Path2D()
      leg.moveTo(0, 0)
      leg.lineTo(kx, ky)
      leg.lineTo(kx * 1.65, ky + 34 + i * 3)
      paint(ctx, leg, undefined, RIM, 5)
      paint(ctx, leg, undefined, INK, 3)
    }
  paint(ctx, shape('M0 -2 C22 0 26 26 0 40 C-26 26 -22 0 0 -2z M0 -18 C12 -18 14 0 0 2 C-14 0 -12 -18 0 -18z'), INK, RIM, 1.5)
  ctx.fillStyle = '#c9a8ff'
  for (const [x, y, r] of [
    [-5, -11, 2.4],
    [5, -11, 2.4],
    [-2, -14, 1.5],
    [2, -14, 1.5],
    [-7, 16, 3],
    [7, 16, 3],
    [0, 26, 3.4],
  ] as const) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()
  }
}

const webCorner = (ctx: Ctx, x: number, y: number, size: number, grown: number, t: number) => {
  const threads = [0.02, 0.32, 0.64, 0.98, 1.3, 1.56]
  const point = (i: number, r: number) => {
    const a = Math.PI - threads[i]!
    const wobble = 1 + 0.012 * Math.sin(t * 1.4 + i + r)
    return [x + Math.cos(a) * r * wobble, y + Math.sin(a) * r * wobble] as const
  }
  ctx.strokeStyle = 'rgba(205,190,235,.5)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  threads.forEach((_, i) => {
    ctx.moveTo(x, y)
    ctx.lineTo(...point(i, size * ease(grown * 1.6)))
  })
  for (let ring = 1; ring <= 7; ring++) {
    if (grown * 9 < ring) break
    const r = (size * ring) / 7.6
    threads.slice(1).forEach((_, i) => {
      const a = point(i, r)
      const b = point(i + 1, r)
      ctx.moveTo(...a)
      ctx.quadraticCurveTo(...lerpPoint(x, y, a, b), ...b)
    })
  }
  ctx.stroke()
}
const lerpPoint = (x: number, y: number, a: readonly [number, number], b: readonly [number, number]) =>
  [lerp(x, (a[0] + b[0]) / 2, 0.88), lerp(y, (a[1] + b[1]) / 2, 0.88)] as const

/** How many positions the centipede's legs have. */
const STRIDE = 10

/** One segment of the centipede in every position of its legs. The head comes last. */
export const segmentSprites = () =>
  Array.from({ length: STRIDE + 1 }, (_, step) =>
    sprite(84, (ctx) => {
      const swing = Math.sin((step / STRIDE) * TAU) * 6
      for (const s of [-1, 1]) {
        const leg = new Path2D(`M0 ${s * 7} Q${4 + swing} ${s * 15} ${-7 + swing} ${s * 24}`)
        paint(ctx, leg, undefined, RIM, 3.6)
        paint(ctx, leg, undefined, INK, 2)
      }
      paint(ctx, shape('M-8 -8 C-2 -12 6 -12 9 -7 C12 -2 12 2 9 7 C6 12 -2 12 -8 8z'), INK, RIM, 1.3)
      if (step < STRIDE) return
      paint(ctx, shape('M10 -4 C26 -10 34 -24 32 -34 M10 4 C26 10 34 24 32 34'), undefined, RIM, 1.8)
      ctx.fillStyle = '#e8cf62'
      ctx.fillRect(4, -6, 3, 3)
      ctx.fillRect(4, 3, 3, 3)
    }),
  )

/** Crawls round and round the frame of the section's text. */
const centipede = (ctx: Ctx, segments: HTMLCanvasElement[], frame: Box, t: number, scale: number, view: Range) => {
  const { x, y, w, h } = frame
  const around = 2 * (w + h)
  const r = 34
  const on = (d: number): readonly [number, number] => {
    let k = mod(d, around)
    if (k < w) return [x + clamp(k, r * 0.3, w - r * 0.3), y]
    k -= w
    if (k < h) return [x + w, y + clamp(k, r * 0.3, h - r * 0.3)]
    k -= h
    if (k < w) return [x + w - clamp(k, r * 0.3, w - r * 0.3), y + h]
    return [x, y + h - clamp(k - w, r * 0.3, h - r * 0.3)]
  }
  const soft = (d: number) => {
    let sx = 0
    let sy = 0
    for (let j = -3; j <= 3; j++) {
      const [px, py] = on(d + j * 11)
      sx += px / 7
      sy += py / 7
    }
    return [sx, sy + Math.sin(d * 0.03) * 5] as const
  }
  const head = t * 74
  const count = 30
  for (let i = count; i >= 0; i--) {
    const d = head - i * 13 * scale
    const [cx, cy] = soft(d)
    const [nx, ny] = soft(d + 4)
    if (cy < view.top - 40 || cy > view.bottom + 40) continue
    const step = i ? Math.floor(mod((t * 13 - i * 0.9) / TAU, 1) * STRIDE) : STRIDE
    stamp(ctx, segments[step]!, cx, cy, 84 * scale * (i > count - 5 ? 1 - (i - count + 5) * 0.09 : 1), Math.atan2(ny - cy, nx - cx))
  }
}

/* Seconds into the opening. The sound in src/sound/cues.ts follows these. */
/** Centipede comes in from the side of the window. */
const ENTERS = 0.1
/** Its head has gone all the way round and reached its tail. */
const CLOSES = 1.15
/** The ring pulls tight and falls into its own middle. */
const COLLAPSES = 1.25
/** The slash bursts out of what is left of it, and starts to uncover the section. */
const BURSTS = 1.66
/** The slash has left the window. */
const LEAVES = 2.4

/** Seconds the garden takes to grow, and how many of them have passed when it is first seen. */
const GROWS = 2.2
const SPROUTED = 1

const WALL = 700
const PARTS = 22

/** One part of Centipede, facing along x, with its bladed legs swung by `swing`. */
const drawPart = (ctx: Ctx, swing: number) => {
  for (const s of [-1, 1])
    at(ctx, -6, s * 48, s * swing, 1, () => paint(ctx, s < 0 ? shape('M-10 0 Q26 -20 22 -88 Q-10 -50 -14 0z') : shape('M-10 0 Q26 20 22 88 Q-10 50 -14 0z'), INK, '#cbb6f7', 2.4))
  paint(ctx, shape('M-74 0 C-70 -52 40 -62 82 0 C40 62 -70 52 -74 0z'), INK, '#cbb6f7', 3)
  paint(ctx, shape('M-52 -12 Q0 -40 58 -8 M-50 2 Q0 -16 64 2 M-44 16 Q4 6 52 14'), undefined, 'rgba(203,182,247,.35)', 2)
}

const drawHead = (ctx: Ctx, swing: number) => {
  paint(ctx, shape('M50 -26 C110 -50 150 -96 146 -150 M50 26 C110 50 150 96 146 150'), undefined, '#cbb6f7', 5)
  for (const s of [-1, 1])
    at(ctx, 58, s * 26, s * swing * 0.7, 1, () => paint(ctx, s < 0 ? shape('M-12 0 C10 -34 52 -30 66 14 C44 -4 22 0 0 14z') : shape('M-12 0 C10 34 52 30 66 -14 C44 4 22 0 0 -14z'), INK, '#cbb6f7', 2.6))
  paint(ctx, shape('M-66 0 C-62 -58 48 -66 86 -20 L92 0 L86 20 C48 66 -62 58 -66 0z'), INK, '#cbb6f7', 3)
  paint(ctx, shape('M38 -34 L66 -20 L44 -16z M38 34 L66 20 L44 16z'), '#e8cf62')
}

const ringRadius = ({ w, h }: Cover) => Math.min(w * 0.31, h * 0.25)

/** The middle of the ring: the middle of what the visitor looks at, unless its legs would be cut off by the section's borders there. */
const ringMiddle = (cover: Cover) => {
  const { cx, cy, start, end } = cover
  const radius = ringRadius(cover)
  const room = radius * 1.45
  const [high, low] = [Math.max(start(cx - radius), start(cx + radius)) + room, Math.min(end(cx - radius), end(cx + radius)) - room]
  return high < low ? clamp(cy, high, low) : (high + low) / 2
}

/** Centipede crawls to the middle of the window, closes into a ring, and collapses into itself. */
const centipedeRing = (cover: Cover, cy: number) => {
  const { ctx, age, h, cx, start } = cover
  const radius = ringRadius(cover)
  const round = TAU * radius
  // Sideways into the window, then along the bottom of the ring and up its right side
  const side = Math.max(cy - h * 0.18, start(0) + radius * 0.5)
  const [x0, y0, x1, y1, x2, y2] = [(-round / PARTS) * 2, side, cx * 0.35, side - h * 0.06, cx * 0.45, cy + radius]
  const way = Array.from({ length: 41 }, (_, i) => {
    const k = i / 40
    const [a, b, c, d] = [(1 - k) ** 3, 3 * (1 - k) ** 2 * k, 3 * (1 - k) * k * k, k ** 3]
    return [a * x0 + b * x1 + c * x2 + d * cx, a * y0 + b * y1 + (c + d) * y2] as const
  })
  const marks = [0]
  for (let i = 1; i < way.length; i++) marks.push(marks[i - 1]! + Math.hypot(way[i]![0] - way[i - 1]![0], way[i]![1] - way[i - 1]![1]))
  const before = marks.at(-1)!

  const pull = clamp((age - COLLAPSES) / (BURSTS - 0.05 - COLLAPSES))
  // It draws a breath before it is pulled in
  const swell = 1 + 0.05 * Math.sin(clamp((age - CLOSES) / (COLLAPSES - CLOSES + 0.08)) * Math.PI)
  const r = radius * swell * (1 - pull ** 2.2)
  const turn = Math.max(0, age - CLOSES) * 0.9 + pull ** 2 * 5
  const spot = (d: number): readonly [number, number, number] => {
    if (d >= before) {
      const a = Math.PI / 2 - (d - before) / radius - turn
      return [cx + r * Math.cos(a), cy + r * Math.sin(a), a - Math.PI / 2]
    }
    const i = clamp(marks.findIndex((mark) => mark > d), 1, way.length - 1)
    const [[ax, ay], [bx, by]] = [way[i - 1]!, way[i]!]
    const k = (d - marks[i - 1]!) / (marks[i]! - marks[i - 1]!)
    return [lerp(ax, bx, k), lerp(ay, by, k), Math.atan2(by - ay, bx - ax)]
  }

  const crawled = 1 - (1 - clamp((age - ENTERS) / (CLOSES - ENTERS))) ** 1.35
  const head = crawled * (before + round)
  const size = (round / PARTS / 104) * lerp(0.8, 1, 1 - pull ** 2.2) * (1 - pull ** 9)
  if (size <= 0) return
  for (let i = PARTS - 1; i >= 0; i--) {
    const d = head - (i * round) / PARTS
    if (d <= 0) continue
    const [x, y, angle] = spot(d)
    const swing = Math.sin(age * 34 + i * 1.1) * 0.3
    const taper = i > PARTS - 6 ? 1 - (i - PARTS + 6) * 0.09 : 1
    at(ctx, x, y, angle, size * taper, () => (i ? drawPart : drawHead)(ctx, swing))
  }
}

/** A slash that goes all the way round: thin where it starts, widest most of the way along. */
const roundSlash = (cx: number, cy: number, radius: number, width: number, turn: number) => {
  const path = new Path2D()
  for (const side of [0.35, -0.65]) {
    for (let i = 0; i <= 90; i++) {
      const k = i / 90
      const a = turn + k * TAU
      const reach = Math.max(0, radius + side * width * (0.07 + 0.93 * Math.sin(Math.PI * k ** 2) ** 1.5))
      const [x, y] = [cx + Math.cos(a) * reach, cy + Math.sin(a) * reach]
      if (i) path.lineTo(x, y)
      else path.moveTo(x, y)
    }
    path.closePath()
  }
  return path
}

const centipedeBurst = (cover: Cover, wall: HTMLCanvasElement) => {
  const { ctx, age, w, h, cx, view, density } = cover
  const cy = ringMiddle(cover)
  const since = age - BURSTS
  const small = clamp(w / 1200, 0.55, 1)
  const pull = clamp((age - COLLAPSES) / (BURSTS - COLLAPSES))
  // Far enough to clear all of the section on screen, also for someone who has scrolled on
  const far = Math.hypot(Math.max(cx, w - cx), Math.max(h * 0.62, cy - view.top, view.bottom - cy)) + 90 * small
  const gone = clamp(since / (LEAVES - BURSTS))
  const front = far * (1 - (1 - gone) ** 1.5)
  ctx.save()
  if (since > 0 && since < 0.5) {
    const jolt = 24 * small * (1 - since / 0.5) ** 2
    ctx.translate(Math.sin(since * 95) * jolt, Math.cos(since * 78) * jolt * 0.7)
  }
  if (gone < 1) {
    ctx.save()
    const shown = { top: view.top - 40, bottom: view.bottom + 40 }
    if (front > 0) {
      const left = new Path2D()
      left.rect(-w, shown.top, w * 3, shown.bottom - shown.top)
      left.moveTo(cx + front, cy)
      left.arc(cx, cy, front, 0, TAU)
      ctx.clip(left, 'evenodd')
    }
    ctx.fillStyle = '#4b2f86'
    ctx.fillRect(-w, shown.top, w * 3, shown.bottom - shown.top)
    tileDown(ctx, wall, w, WALL, shown)
    // The air it pushes ahead of itself
    if (front > 0)
      for (const [ahead, alpha] of [[70, 0.5], [130, 0.25]] as const) {
        ctx.beginPath()
        ctx.arc(cx, cy, front + ahead * small * ease(since / 0.25), 0, TAU)
        ctx.strokeStyle = `rgba(203,182,247,${alpha})`
        ctx.lineWidth = 5 * small
        ctx.stroke()
      }
    ctx.restore()
  }
  const rand = seeded(97)
  if (pull > 0 && since < 0) {
    // Ink is dragged in with it
    for (let i = 0; i < 10 + 14 * density; i++) {
      const a = rand() * TAU
      const k = clamp(pull * 1.7 - rand() * 0.7)
      const reach = lerp(0.3 + rand() * 0.35, 0, k ** 2) * Math.min(w, h)
      if (k > 0 && k < 1) at(ctx, cx + Math.cos(a - k) * reach, cy + Math.sin(a - k) * reach, a - k + Math.PI, Math.sin(k * Math.PI) * 1.6 * small, () => paint(ctx, shape('M12 0 C10 -5 0 -5 -8 -3 L-46 0 L-8 3 C0 5 10 5 12 0z'), INK))
    }
  }
  if (since < 0) centipedeRing(cover, cy)
  // What it is crushed down to, just before it bursts
  const core = clamp((pull - 0.8) / 0.2) * (1 - clamp(since / 0.08))
  if (core > 0) {
    for (const [r, fill] of [[50, INK], [37, '#8a5cf0'], [22, '#f8f4ff']] as const) {
      ctx.beginPath()
      ctx.arc(cx, cy, r * core * small, 0, TAU)
      ctx.fillStyle = fill
      ctx.fill()
    }
  }
  if (since > 0 && since < 0.9) {
    // Ink and broken pieces are thrown clear of the burst
    for (let i = 0; i < 18 + 22 * density; i++) {
      const a = rand() * TAU
      const reach = (0.35 + rand() * 0.75) * far * ease(since / 0.85)
      const piece = i % 5 === 0
      at(ctx, cx + Math.cos(a) * reach, cy + Math.sin(a) * reach, a + (piece ? since * (rand() * 10 - 5) : 0), (0.6 + rand() * 1.5) * small * ease(since / 0.2) * clamp((0.9 - since) * 2.4), () =>
        piece
          ? paint(ctx, i % 2 ? shape('M-34 -8 L4 -20 L20 2 L-12 16z') : shape('M-14 -26 L16 -6 L6 24 L-22 6z'), '#5d3ca3', '#efe8ff', 2)
          : paint(ctx, shape('M12 0 C10 -7 0 -7 -8 -4 L-26 0 L-8 4 C0 7 10 7 12 0z'), INK, 'rgba(203,182,247,.5)', 1),
      )
    }
  }
  if (gone > 0 && gone < 1) {
    // It whips round as it travels out
    const turn = -0.6 - 2.6 * ease(gone)
    const wide = small * clamp(front / (260 * small))
    // Thinner cuts whip round with it, just inside
    for (const [from, span, inside, width] of [[2.4, 1.7, 0.86, 26], [4.6, 1.3, 0.78, 18], [0.6, 1.1, 0.72, 13]] as const) {
      const line = Array.from({ length: 25 }, (_, i) => {
        const a = turn * 1.3 + from + (i / 24) * span
        return [cx + Math.cos(a) * front * inside, cy + Math.sin(a) * front * inside] as const
      })
      const cut = ribbon(line, (k) => width * wide * Math.sin(Math.PI * k ** 1.6) * (1 - gone))
      paint(ctx, cut, '#f8f4ff', '#8a5cf0', 3 * small)
    }
    for (const [width, fill] of [[150, INK], [112, '#8a5cf0'], [62, '#f8f4ff']] as const) {
      const blade = roundSlash(cx, cy, front, width * wide, turn)
      ctx.fillStyle = fill
      ctx.fill(blade, 'evenodd')
      if (fill === INK) paint(ctx, blade, undefined, '#cbb6f7', 2)
    }
  }
  ctx.restore()
}

export const createGarden = (): Power => {
  const lily = lilySprite(1)
  const iris = sprite(150, (ctx) => {
    petalRing(ctx, 3, 68, 26, '#5b3a9e', 'rgba(240,205,90,.9)', Math.PI / 3)
    petalRing(ctx, 3, 58, 20, '#8d68d6', 'rgba(230,215,255,.7)')
    ctx.fillStyle = '#ecc94f'
    ctx.beginPath()
    ctx.arc(0, 0, 8, 0, TAU)
    ctx.fill()
  }, 1)
  const gold = sprite(150, (ctx) => {
    petalRing(ctx, 9, 52, 12, '#c99a2a', 'rgba(110,70,10,.5)', 0.2)
    petalRing(ctx, 9, 46, 11, '#f0cf5a', 'rgba(150,100,20,.5)')
    ctx.fillStyle = '#6b4312'
    ctx.beginPath()
    ctx.arc(0, 0, 11, 0, TAU)
    ctx.fill()
  }, 1)
  const segments = segmentSprites()
  // The wall Centipede crawls over and bursts through, drawn once for each window width
  const wall = document.createElement('canvas')
  const paintWall = (w: number) => {
    if (wall.width === Math.round(w)) return
    wall.width = Math.round(w)
    wall.height = WALL
    const once = wall.getContext('2d')!
    once.fillStyle = '#4b2f86'
    once.fillRect(0, 0, w, WALL)
    brushed(once, w, WALL, 'rgba(176,150,230,.28)', 80)
  }
  paintWall(document.documentElement.clientWidth)
  const blooms = [iris, lily, iris, gold, iris, lily]

  // The big butterfly: where it is, how fast it goes, and how settled it is on the pointer
  const wings = { x: 0, y: 0, vx: 0, vy: 0, size: 0, rest: 0, beat: 0, lost: true }
  const last = { x: 0, y: 0 }

  const visit = ({ ctx, t, dt, box, grown, still, view, pointer }: Frame, heart: Box) => {
    const home = [heart.x + heart.w / 2 - box.x, heart.y + heart.h / 2 - box.y] as const
    const [px, py] = [pointer.x - box.x, pointer.y - box.y]
    const called = !still && px > 0 && px < box.w && py > 0 && py < box.h
    if (wings.lost || still) Object.assign(wings, { x: home[0], y: home[1], vx: 0, vy: 0, size: heart.w / 262, rest: 0, lost: false })
    const haste = dt > 0 ? Math.hypot(px - last.x, py - last.y) / dt : 0
    Object.assign(last, { x: px, y: py })
    const [gx, gy] = called ? [px, py - 4] : home
    const away = Math.hypot(gx - wings.x, gy - wings.y)
    // It lands on a pointer that holds still, and is startled off by one that rushes away
    const settled = called && away < 26 && haste < 500
    wings.rest = clamp(wings.rest + dt * (settled ? 2.5 : -4))
    if (called && wings.rest > 0.9) Object.assign(wings, { x: gx, y: gy, vx: 0, vy: 0 })
    else {
      const flit = clamp(away / 160) * 620
      wings.vx += ((gx - wings.x) * 7 + Math.sin(t * 5.3) * flit + Math.sin(t * 2.1) * flit * 0.8) * dt
      wings.vy += ((gy - wings.y) * 7 + Math.cos(t * 6.7) * flit) * dt
      const drag = Math.exp(-3.4 * dt)
      wings.vx = clamp(wings.vx * drag, -620, 620)
      wings.vy = clamp(wings.vy * drag, -620, 620)
      wings.x += wings.vx * dt
      wings.y += wings.vy * dt
    }
    const flying = clamp(Math.hypot(wings.vx, wings.vy) / 160)
    wings.size += ((called ? 0.3 : heart.w / 262) - wings.size) * Math.min(1, dt * 3)
    wings.beat += dt * lerp(1.5, 13, flying)
    const flap = still ? 1 : 0.24 + 0.76 * Math.abs(Math.cos(wings.beat))
    const hover = still || wings.rest > 0.5 ? 0 : Math.sin(t * 3) * 6
    const y = box.y + wings.y + hover
    if (y > view.top - 160 && y < view.bottom + 160) at(ctx, box.x + wings.x, y, clamp(wings.vx / 700, -0.6, 0.6) + Math.sin(t * 0.5) * 0.08, wings.size * ease(grown * 1.3), () => drawButterfly(ctx, flap))
  }

  const scene = (seen: Frame) => {
    // The bed grows as the slash uncovers it, not behind the wall
    const frame = { ...seen, grown: clamp((seen.age - BURSTS + SPROUTED) / GROWS) }
    const { ctx, t, box, floor, grown, density, view, pointer, anchor } = frame
    const scale = clamp(box.w / 1200, 0.6, 1)
    const inView = (y: number, room: number) => y > view.top - room && y < view.bottom + room

    if (box.y + 400 * scale > view.top) {
    webCorner(ctx, box.w, box.y + 10, 330 * scale, grown, t)
    const drop = box.y + 150 * scale + 46 * Math.sin(t * 0.7)
    ctx.strokeStyle = 'rgba(205,190,235,.6)'
    ctx.beginPath()
    ctx.moveTo(box.w - 104 * scale, box.y + 60 * scale)
    ctx.lineTo(box.w - 104 * scale, drop)
    ctx.stroke()
    at(ctx, box.w - 104 * scale, drop + 14, Math.sin(t * 1.1) * 0.12, scale, () => spider(ctx, t))
    }

    // Flowers, back row first
    const rand = seeded(88)
    // None of the bed is worth working out while it is below the window
    const bedded = Math.min(floor(0), floor(box.w)) - 330 * scale < view.bottom && Math.max(floor(0), floor(box.w)) > view.top
    const count = bedded ? Math.round(box.w / 15) : 0
    const stems = new Path2D()
    const heads: [HTMLCanvasElement, number, number, number, number][] = []
    for (let i = 0; i < count; i++) {
      const row = i / count
      const x = rand() * box.w
      const base = floor(x)
      const edge = Math.abs((x / box.w) * 2 - 1) ** 2
      const tall = (44 + edge * 150 + rand() * 62) * scale
      const height = tall * ease(grown * 1.8 - rand() * 0.8)
      const push = clamp(1 - Math.abs(pointer.x - x) / 130) * clamp(1 - Math.abs(pointer.y - (base - height)) / 170)
      const sway = Math.sin(t * 1.1 + x * 0.012) * 11 + Math.sign(x - pointer.x) * push * 34
      stems.moveTo(x, base + 6)
      stems.quadraticCurveTo(x, base - height * 0.6, x + sway, base - height)
      const size = (46 + rand() * 40) * scale * ease(grown * 2.2 - 0.6 - rand() * 0.5)
      heads.push([blooms[i % blooms.length]!, x + sway, base - height, size * (0.8 + row * 0.35), rand() * 6 + Math.sin(t + i) * 0.1])
    }
    paint(ctx, stems, undefined, '#1d2a20', 4)
    paint(ctx, stems, undefined, '#3f5a42', 2)
    for (const [bloom, x, y, size, turn] of heads) stamp(ctx, bloom, x, y, size, turn, 1, 0.8)

    // The black liquid they grow from
    if (bedded) {
    const pool = new Path2D()
    pool.moveTo(-10, floor(-10) + 8)
    for (let x = -10; x <= box.w + 20; x += 24)
      pool.lineTo(x, floor(x) - (13 + 7 * Math.sin(x * 0.013 + t * 0.9) + 5 * Math.sin(x * 0.031 - t * 1.3)) * grown)
    pool.lineTo(box.w + 20, floor(box.w + 20) + 8)
    paint(ctx, pool, INK, 'rgba(205,190,235,.4)', 1.4)
    }

    // Life drawn out as drifting petals
    for (let i = 0; i < 20 * density; i++) {
      const life = mod(rand() + t * (0.05 + rand() * 0.05), 1)
      const x = rand() * box.w + Math.sin(t * 0.8 + i) * 30
      const [y, size] = [floor(x) - life * box.h * 0.85, 0.5 + rand() * 0.5]
      if (!inView(y, 20)) continue
      ctx.globalAlpha = Math.sin(life * Math.PI) * grown
      at(ctx, x, y, t * 0.8 + i, size, () =>
        paint(ctx, shape('M0 10 C-9 2 -8 -8 0 -13 C8 -8 9 2 0 10z'), ['#8d68d6', '#f3f0ea', '#5b3a9e', '#f0cf5a'][i % 4]!),
      )
    }
    ctx.globalAlpha = 1

    const grid = anchor('grid')
    if (grid) {
      const pad = Math.min(34, grid.x - 14)
      centipede(ctx, segments, { x: grid.x - pad, y: grid.y - 26, w: grid.w + pad * 2, h: grid.h + 44 }, t, scale, view)
    }

    const heart = anchor('butterfly')
    if (heart && heart.w > 0) visit(frame, heart)
    for (let i = 0; i < 3 * density; i++) {
      const x = box.w * (0.5 + 0.48 * Math.sin(t * (0.13 + i * 0.02) + i * 2.3))
      const y = box.y + box.h * (0.5 + 0.4 * Math.sin(t * (0.21 + i * 0.03) + i * 1.3))
      if (inView(y, 40)) at(ctx, x, y, Math.sin(t * 0.8 + i) * 0.6, 0.17 + (i % 3) * 0.05, () => drawButterfly(ctx, 0.2 + 0.8 * Math.abs(Math.cos(t * 6 + i))))
    }

    // Dragonflies hover, then dart
    for (let i = 0; i < 2 * density; i++) {
      const hop = t / 2.6 + i * 0.37
      const spot = (n: number) => {
        const r = seeded(n * 7 + i * 101)
        return [box.w * (0.06 + r() * 0.88), box.y + box.h * (0.1 + r() * 0.72)] as const
      }
      const [ax, ay] = spot(Math.floor(hop))
      const [bx, by] = spot(Math.floor(hop) + 1)
      const k = ease((mod(hop, 1) - 0.62) / 0.38)
      if (inView(lerp(ay, by, k), 100)) at(ctx, lerp(ax, bx, k), lerp(ay, by, k) + Math.sin(t * 3 + i) * 5, Math.atan2(by - ay, bx - ax), 0.8 * scale, () => dragonfly(ctx, t + i))
    }

    // Bees, busy over the flowers
    for (let i = 0; i < 5 * density; i++) {
      const x = box.w * (0.08 + i * 0.14) + Math.sin(t * 2.2 + i * 4) * 40 + Math.sin(t * 7 + i) * 7
      const y = floor(x) - (90 + (i % 3) * 34) * scale + Math.cos(t * 2.9 + i * 2) * 20
      if (inView(y, 30)) at(ctx, x, y, Math.cos(t * 2.2 + i * 4) > 0 ? 0 : Math.PI, 0.9, () => {
        paint(ctx, shape('M0 -5 C-6 -18 -14 -16 -8 -4z M4 -5 C2 -18 -6 -20 -2 -5z'), 'rgba(235,231,223,.55)')
        paint(ctx, shape('M10 0 C8 -7 -8 -8 -13 0 C-8 8 8 7 10 0z'), INK, '#e8cf62', 1.3)
      })
    }
  }
  const opening = (cover: Cover) => {
    paintWall(cover.w)
    centipedeBurst(cover, wall)
  }
  return { scene, opening, gather: (cover, k) => shutters(cover, k, -0.3), lasts: BURSTS + 0.9, solid: BURSTS, settles: ENTERS }
}
