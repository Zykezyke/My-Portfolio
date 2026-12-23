import { shape, at, brushed, clamp, ease, INK, lerp, mod, paint, ribbon, seeded, sprite, stamp, TAU, tileDown, type Box, type Cover, type Ctx, type Frame, type Power, type Range } from './kit'

/* Magatsumi: black liquid spreads, a field of flowers drinks from it, and pure
   black insects move through it. It opens with Centipede slashing the section apart. */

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

export const lilySprite = () =>
  sprite(150, (ctx) => {
    petalRing(ctx, 3, 64, 19, '#d9d5cf', 'rgba(150,160,120,.7)', Math.PI / 3)
    petalRing(ctx, 3, 70, 21, '#f3f0ea', 'rgba(150,160,120,.7)')
    for (let i = 0; i < 6; i++)
      at(ctx, 0, 0, (i / 6) * TAU + 0.5, 1, () => {
        paint(ctx, shape('M0 0 Q4 -16 1 -30'), undefined, '#b7bd7d', 1.6)
        paint(ctx, shape('M-4 -31 h9 v4 h-9z'), '#c4762b')
      })
  })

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

/** Crawls round and round the frame of the skills grid. */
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

/** Centipede's path across the screen: far and small at the top left, huge at the bottom right. */
const slashPath = ({ w, top, bottom }: Cover, k: number) => {
  const y = (v: number) => lerp(top - 60, bottom + 60, v)
  const [a, b, c, d] = [(1 - k) ** 3, 3 * (1 - k) ** 2 * k, 3 * (1 - k) * k * k, k ** 3]
  return [a * -60 + b * w * 0.62 + c * w * 0.2 + d * (w + 60), a * y(0) + b * y(0.04) + c * y(0.86) + d * y(1)] as const
}

/** The moment Centipede's last and largest segment lands. Everything breaks from here. */
const IMPACT = 0.62

const WALL = 700

const centipedeSlash = (cover: Cover, wall: HTMLCanvasElement) => {
  const { ctx, age, w, h, cx, cy, view } = cover
  const since = age - IMPACT
  const small = clamp(w / 1200, 0.55, 1)
  // The blow holds for a beat, then the halves are blown apart
  const fall = Math.max(0, since - 0.18)
  ctx.save()
  if (since > 0 && since < 0.5) {
    const jolt = 26 * small * (1 - since / 0.5) ** 2
    ctx.translate(Math.sin(since * 95) * jolt, Math.cos(since * 78) * jolt * 0.7)
  }
  if (fall < 0.8) {
    for (const s of [-1, 1]) {
      if (since <= 0 && s > 0) break
      ctx.save()
      const gap = since > 0 ? 16 * small * ease(since / 0.05) : 0
      const drop = s * (gap * 0.5 + fall ** 1.9 * h * 1.7)
      ctx.translate(cx - s * (gap + fall ** 1.7 * w * 1.9), cy + drop)
      ctx.rotate(-s * fall * 0.2)
      ctx.translate(-cx, -cy)
      const side = new Path2D()
      for (let i = 0; i <= 40; i++) side.lineTo(...slashPath(cover, i / 40))
      // From where the cut leaves the page, round everything above or below it
      const [far, start, end] = [s > 0 ? 1e4 : -1e4, slashPath(cover, 0)[1], slashPath(cover, 1)[1]]
      for (const point of [[w * 3, end], [w * 3, far], [-w * 2, far], [-w * 2, start]] as const) side.lineTo(...point)
      side.closePath()
      // Whole until it is cut, so nothing gives the line away
      if (since > 0) ctx.clip(side)
      // Enough of the wall to fill the window wherever this half has got to
      const lean = 40 + w * 0.12 * fall
      const shown = { top: view.top - drop - lean, bottom: view.bottom - drop + lean }
      ctx.fillStyle = '#4b2f86'
      ctx.fillRect(-w, shown.top, w * 3, shown.bottom - shown.top)
      tileDown(ctx, wall, w, WALL, shown)
      if (since > 0) {
        // Cracks run back from the cut
        const rand = seeded(s + 61)
        for (let i = 0; i < 9; i++) {
          const [x, y] = slashPath(cover, 0.12 + i * 0.1)
          const a = (s > 0 ? 2.5 : -0.7) + (rand() - 0.5) * 1.3
          const reach = (120 + rand() * 260) * small * ease(since / 0.12)
          const line = Array.from({ length: 6 }, (_, j) => {
            const k = j / 5
            const kink = j % 2 ? 14 : -14
            return [x + Math.cos(a) * reach * k + kink * k, y + Math.sin(a) * reach * k - kink * k] as const
          })
          paint(ctx, ribbon(line, (k) => 7 * small * (1 - k)), INK)
        }
        paint(ctx, side, undefined, '#efe8ff', 6)
      }
      ctx.restore()
    }
  }
  const count = 24
  for (let i = 0; i < count; i++) {
    const k = (i + 0.5) / count
    // Each segment comes down faster than the one before
    const land = clamp((age - 0.16 - (1 - (1 - k) ** 1.8) * (IMPACT - 0.24)) / 0.08)
    // As the cut opens, the whole body is crushed along it into nothing
    const crush = clamp((since - 0.02) / 0.3) ** 1.5
    if (land === 0 || crush === 1) continue
    const along = lerp(k, 0.56, crush)
    const [x, y] = slashPath(cover, along)
    const [nx, ny] = slashPath(cover, along + 0.01)
    const punch = since > 0 ? 1 + 0.22 * Math.max(0, 1 - since / 0.25) : 1
    at(ctx, x, y, Math.atan2(ny - y, nx - x), lerp(0.18, 1.75, k ** 1.5) * small * (2.4 - 1.4 * land) * punch, () => {
      ctx.scale(1 - 0.75 * crush, 1 - crush)
      paint(ctx, shape('M-74 0 C-70 -52 40 -62 82 0 C40 62 -70 52 -74 0z'), INK, '#cbb6f7', 3)
      paint(ctx, shape('M-52 -12 Q0 -40 58 -8 M-50 2 Q0 -16 64 2 M-44 16 Q4 6 52 14'), undefined, 'rgba(203,182,247,.35)', 2)
      for (const s of [-1, 1]) paint(ctx, new Path2D(`M-10 ${s * 66} Q26 ${s * 84} 34 ${s * 150} Q-4 ${s * 112} -10 ${s * 66}z`), INK, '#cbb6f7', 2.4)
    })
  }
  if (since > 0 && since < 1.1) {
    // Ink and broken pieces are thrown clear of the cut
    const rand = seeded(97)
    for (let i = 0; i < 18 + 22 * cover.density; i++) {
      const [x, y] = slashPath(cover, 0.1 + rand() * 0.85)
      const a = (i % 2 ? 2.4 : -0.75) + (rand() - 0.5) * 1.7
      const reach = (60 + rand() ** 2 * 760) * small * ease(since / 0.9)
      const shrink = clamp((1.1 - since) * 2)
      const piece = i % 5 === 0
      at(ctx, x + Math.cos(a) * reach, y + Math.sin(a) * reach + since ** 2 * 260, a + (piece ? since * (rand() * 10 - 5) : 0), (0.6 + rand() * 1.5) * small * shrink, () =>
        piece
          ? paint(ctx, new Path2D(i % 2 ? 'M-34 -8 L4 -20 L20 2 L-12 16z' : 'M-14 -26 L16 -6 L6 24 L-22 6z'), '#5d3ca3', '#efe8ff', 2)
          : paint(ctx, shape('M12 0 C10 -7 0 -7 -8 -4 L-26 0 L-8 4 C0 7 10 7 12 0z'), INK, 'rgba(203,182,247,.5)', 1),
      )
    }
  }
  ctx.restore()
  if (since > -0.02 && since < 0.3) {
    // One pale flash along the cut, which only fades
    const fade = 1 - clamp(since / 0.3)
    const line = Array.from({ length: 41 }, (_, i) => slashPath(cover, i / 40))
    paint(ctx, ribbon(line, (k) => (7 + 32 * k) * small * fade ** 2), '#f6f1ff')
  }
}

export const createGarden = (): Power => {
  const lily = lilySprite()
  const iris = sprite(150, (ctx) => {
    petalRing(ctx, 3, 68, 26, '#5b3a9e', 'rgba(240,205,90,.9)', Math.PI / 3)
    petalRing(ctx, 3, 58, 20, '#8d68d6', 'rgba(230,215,255,.7)')
    ctx.fillStyle = '#ecc94f'
    ctx.beginPath()
    ctx.arc(0, 0, 8, 0, TAU)
    ctx.fill()
  })
  const gold = sprite(150, (ctx) => {
    petalRing(ctx, 9, 52, 12, '#c99a2a', 'rgba(110,70,10,.5)', 0.2)
    petalRing(ctx, 9, 46, 11, '#f0cf5a', 'rgba(150,100,20,.5)')
    ctx.fillStyle = '#6b4312'
    ctx.beginPath()
    ctx.arc(0, 0, 11, 0, TAU)
    ctx.fill()
  })
  const segments = segmentSprites()
  // The wall Centipede breaks through, drawn once for each window width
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

  const scene = (frame: Frame) => {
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
    centipedeSlash(cover, wall)
  }
  return { scene, opening, lasts: 2.2, solid: IMPACT, settles: 0.16 }
}
