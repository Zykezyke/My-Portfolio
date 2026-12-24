import { shape, at, clamp, ease, fuse, lerp, merge, mod, paint, place, ribbon, seeded, smokeCurl, smokeLick, smokePuff, sprite, stamp, TAU, trim, billows, type Box, type Cover, type Ctx, type Frame, type Power, type Range } from './kit'

/* Kuregumo: a cloud dragon, white smoke, blue lightning and frosty ice.
   It opens under a storm cloud. One huge strike splits it, and sparks, rain and cloud stay. */

const SMOKE = '#eef1f3'
const SHADE = '#c3ccd5'
const LINE = '#37424f'
const BOLT_EDGE = '#15324f'
const BOLT_BODY = '#8cc8f5'
const BOLT_CORE = '#f4faff'

type Point = readonly [number, number]

/** One jagged line that only splits near its end, into `splits` tapering tips. `width` is its half thickness. */
export const boltStrokes = (seed: number, from: Point, to: Point, width: number, splits: number) => {
  const rand = seeded(seed)
  const jag = (a: Point, b: Point, kink: number) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const steps = Math.max(3, Math.round(long / 62))
    const [nx, ny] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long]
    let side = rand() > 0.5 ? 1 : -1
    const points: Point[] = [a]
    for (let i = 1; i < steps; i++) {
      // Long runs one way, short kinks back
      const k = (i + (rand() - 0.5) * 0.7) / steps
      const off = side * (8 + rand() * 26) * kink
      side = -side
      points.push([lerp(a[0], b[0], k) + nx * off, lerp(a[1], b[1], k) + ny * off])
    }
    points.push(b)
    return points
  }
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
  const long = Math.hypot(dx, dy)
  const knot: Point = [from[0] + dx * 0.66, from[1] + dy * 0.66]
  const strokes = [{ points: jag(from, knot, clamp(long / 400, 0.3, 1)), width, tip: 0.72 }]
  for (let i = 0; i < splits; i++) {
    const a = Math.atan2(dy, dx) + (splits > 1 ? i / (splits - 1) - 0.5 : 0) * 1.5 + (rand() - 0.5) * 0.2
    const reach = long * (0.28 + rand() * 0.1)
    strokes.push({ points: jag(knot, [knot[0] + Math.cos(a) * reach, knot[1] + Math.sin(a) * reach], clamp(long / 700, 0.2, 0.6)), width: width * 0.66, tip: 0.06 })
  }
  return strokes
}

/** Lightning inked like the rest of the page: dark edge, blue body, white core. */
export const inkBolt = (ctx: Ctx, strokes: ReturnType<typeof boltStrokes>, thin = 1) => {
  if (thin <= 0) return
  const shapes = (scale: number) => merge(strokes.map(({ points, width, tip }) => ribbon(points, (k) => width * scale * thin * lerp(1, tip, k))))
  ctx.lineJoin = 'miter'
  const body = shapes(1)
  paint(ctx, body, undefined, BOLT_EDGE, 5)
  paint(ctx, body, BOLT_BODY)
  paint(ctx, shapes(0.45), BOLT_CORE)
}

/** The cloud dragon: one long stream of inked smoke whose front billows into a head. */
const createDragon = () => {
  const lick = smokeLick()
  const curl = smokeCurl()
  const skull = new Path2D(
    'M-46 -20 C-34 -42 -8 -46 10 -36 C24 -40 40 -34 50 -26 C66 -28 86 -20 92 -8 C94 2 84 6 74 3 C70 9 60 10 54 5 C48 12 38 12 33 6 C26 13 14 14 8 9 C-2 20 -30 22 -46 14z',
  )
  const jaw = shape('M-34 8 C-18 26 10 28 34 22 C48 20 60 24 70 18 C68 32 50 38 34 36 C8 42 -26 38 -44 22z')
  const horn = shape('M-8 -30 C-22 -52 -48 -60 -84 -52 C-96 -49 -98 -60 -88 -64 C-104 -64 -110 -48 -98 -42 C-72 -34 -50 -34 -30 -16z')
  const whisker = shape('M78 -4 C104 -10 112 12 94 26 C78 38 52 34 44 50 C40 62 54 68 60 58 C62 74 34 74 34 54 C34 32 70 32 86 18 C96 8 92 2 78 4z')

  return (ctx: Ctx, spine: readonly Point[], t: number, reach: number) => {
    const count = spine.length - 1
    const thick = (k: number) => 44 * reach * Math.sin(Math.min(1, k * 5 + 0.5) * Math.PI * 0.5) * (1 - k) ** 0.75 * (1 + 0.16 * Math.sin(k * 26 - t * 1.6))
    // Licks on either side turn opposite ways, and must be filled apart or they cut holes in each other
    const licks: [Path2D[], Path2D[]] = [[], []]
    const shade: Path2D[] = []
    const curls: Path2D[] = []
    for (let i = 2; i < count; i++) {
      const [x, y] = spine[i]!
      const [bx, by] = spine[i + 1]!
      const back = Math.atan2(by - y, bx - x)
      const w = thick(i / count)
      const s = i % 4 < 2 ? 1 : -1
      const size = (w / 34) * (1.15 + 0.5 * Math.sin(i * 2.7)) + 0.16 * reach
      const lift = back + s * (0.3 + 0.12 * Math.sin(t * 1.8 + i))
      if (i % 2 === 0) licks[s > 0 ? 0 : 1].push(place(lick, x - Math.sin(back) * w * 0.62 * s, y + Math.cos(back) * w * 0.62 * s, lift, size * 1.5, -s * size * 1.05))
      if (i % 3 === 0) shade.push(place(lick, x - Math.sin(back) * w * 0.3 * s, y + Math.cos(back) * w * 0.3 * s, back + s * 0.1, size * 0.62, -s * size * 0.62))
      if (i % 4 === 1 && i < count - 8) curls.push(place(curl, x + Math.sin(back) * w * 0.25 * s, y - Math.cos(back) * w * 0.25 * s, back, size * 0.9, s * size * 0.9))
    }
    fuse(ctx, [ribbon(spine, thick), merge(licks[0]), merge(licks[1])], SMOKE, LINE, 1.8)
    for (const shape of shade) paint(ctx, shape, SHADE)
    paint(ctx, merge(curls), undefined, LINE, 1.6)

    const [hx, hy] = spine[0]!
    const [nx, ny] = spine[2]!
    const heading = Math.atan2(hy - ny, hx - nx)
    at(ctx, hx, hy, heading, 1.02 * reach, () => {
      // It rolls over as it turns back, so its jaw always hangs below
      const roll = Math.cos(heading) * 4
      ctx.scale(1, Math.sign(roll || 1) * clamp(Math.abs(roll), 0.3, 1))
      const wave = Math.sin(t * 2.4)
      const mane = Array.from({ length: 7 }, (_, i) => place(lick, -26 - (i % 2) * 8, -30 + i * 11, Math.PI + (i - 3) * -0.24 + wave * 0.05, 1.15, i < 3 ? 1 : -1))
      fuse(ctx, [...mane, horn, place(horn, 16, 6, 0.16, 0.8), whisker, place(whisker, 6, 6, -0.25, 0.8, -0.7)], SMOKE, LINE, 1.6)
      at(ctx, 0, 0, 0.05 + 0.05 * wave, 1, () => fuse(ctx, [jaw], SHADE, LINE, 1.6))
      fuse(ctx, [skull], SMOKE, LINE, 1.6)
      paint(ctx, shape('M16 -24 C26 -30 38 -26 42 -18 C32 -14 22 -16 16 -24z'), '#8cc8f5', LINE, 2)
      paint(ctx, shape('M10 -32 C22 -38 38 -32 46 -22 M76 -15 C82 -18 88 -14 86 -8 M-34 -8 C-32 -24 -12 -28 -6 -16 C-3 -7 -14 -2 -18 -9 M-2 2 C14 -4 34 0 52 -4'), undefined, LINE, 2)
    })
  }
}

/** How many joints the dragon's body has. */
const JOINTS = 35

/** Leads the dragon by the head: after the pointer when there is one, else on a slow round of the sky. */
const createFlight = () => {
  let spine: [number, number][] = []
  let angle = 0
  return ({ t, dt, box, pointer }: Frame, reach: number): Point[] => {
    const gap = 17 * reach
    if (!spine.length) spine = Array.from({ length: JOINTS }, (_, i) => [box.w * 0.5 - i * gap, box.h * 0.3 + Math.sin(i * 0.25) * 30])
    const head = spine[0]!
    const [px, py] = [pointer.x - box.x, pointer.y - box.y]
    const led = px > 0 && px < box.w && py > 0 && py < box.h
    const goal: Point = led
      ? [px, clamp(py, 130 * reach, box.h - 130 * reach)]
      : [box.w * (0.55 + 0.38 * Math.sin(t * 0.31)), box.h * (0.3 + 0.15 * Math.sin(t * 0.62 + 1))]
    const away = Math.hypot(goal[0] - head[0], goal[1] - head[1])
    const want = Math.atan2(goal[1] - head[1], goal[0] - head[0]) - angle
    // Turns like something long and heavy, and circles once it has arrived
    angle += clamp(Math.atan2(Math.sin(want), Math.cos(want)) * 2.4, -1.7, 1.7) * dt + Math.sin(t * 2.1) * 0.5 * dt
    const speed = (led ? 230 + clamp(away / 400) * 220 : 140) * (0.55 + 0.45 * reach)
    head[0] += Math.cos(angle) * speed * dt
    head[1] += Math.sin(angle) * speed * dt
    for (let i = 1; i < JOINTS; i++) {
      const [a, b] = [spine[i - 1]!, spine[i]!]
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      b[0] = a[0] + ((b[0] - a[0]) / d) * gap
      b[1] = a[1] + ((b[1] - a[1]) / d) * gap
    }
    // The body ripples while it flies
    return spine.map(([x, y], i): Point => [box.x + x, box.y + y + Math.sin(t * 2.6 - i * 0.42) * i * 0.55 * reach])
  }
}

const iceField = (ctx: Ctx, box: Box, floor: Frame['floor'], grown: number, glints: number | null) => {
  const rand = seeded(41)
  const count = Math.round(box.w / 38)
  for (let i = 0; i < count; i++) {
    const k = i / (count - 1)
    // Tall at both edges, low in the middle
    const tall = 46 + 200 * Math.abs(k * 2 - 1) ** 1.6 + rand() * 70
    const height = tall * ease(grown * 1.6 - rand() * 0.6)
    const x = k * box.w
    const lean = (k - 0.5) * 60 + (rand() - 0.5) * 60
    const half = 16 + rand() * 20
    const notch = 0.35 + rand() * 0.3
    const base = floor(x) + 6
    const tip: [number, number] = [x + lean, base - height]
    if (glints !== null) {
      if ((i + Math.floor(glints * 1.4)) % 13) continue
      ctx.globalAlpha = Math.sin(mod(glints * 1.4, 1) * Math.PI)
      at(ctx, tip[0], tip[1] + 8, 0, 1, () => paint(ctx, shape('M0 -11 L2 -2 L11 0 L2 2 L0 11 L-2 2 L-11 0 L-2 -2z'), '#ffffff'))
      ctx.globalAlpha = 1
      continue
    }
    const left = new Path2D()
    left.moveTo(x - half, base)
    left.lineTo(x - half * 0.95 + lean * notch, base - height * notch)
    left.lineTo(x - half * 0.5 + lean * notch, base - height * (notch + 0.02))
    left.lineTo(...tip)
    left.lineTo(x + half * 0.2, base)
    const right = new Path2D()
    right.moveTo(x + half * 0.2, base)
    right.lineTo(...tip)
    right.lineTo(x + half * 0.55 + lean * notch, base - height * (notch + 0.12))
    right.lineTo(x + half * 0.95 + lean * notch, base - height * notch)
    right.lineTo(x + half, base)
    paint(ctx, left, 'rgba(208,243,248,.9)', 'rgba(38,84,104,.6)', 1)
    paint(ctx, right, 'rgba(112,188,210,.9)', 'rgba(38,84,104,.6)', 1)
  }
}

const rain = ({ ctx, box, t, view, density }: Frame, strength: number) => {
  if (strength <= 0 || density <= 0) return
  const rand = seeded(77)
  const drops = new Path2D()
  for (let i = 0; i < Math.round((box.w / 55) * density); i++) {
    const speed = 620 + rand() * 420
    const k = mod(rand() * box.h + t * speed, box.h)
    const x = mod(rand() * box.w - k * 0.14, box.w)
    const l = 18 + rand() * 30
    if (box.y + k + l < view.top || box.y + k > view.bottom) continue
    drops.moveTo(x, box.y + k)
    drops.lineTo(x - l * 0.14, box.y + k + l)
  }
  paint(ctx, drops, undefined, `rgba(176,212,236,${0.42 * strength})`, 1.5)
}

/** Short inked arcs leap off the dragon's body, flicker a few times and are gone. They fly along with it. */
const sparks = (ctx: Ctx, spine: readonly Point[], t: number, reach: number, count: number) => {
  const every = 1.5
  for (let i = 0; i < count; i++) {
    const beat = t / every + i / count
    const n = Math.floor(beat)
    const since = (beat - n) * every
    if (since > 0.42) continue
    const rand = seeded(n * 53 + i * 977)
    const joint = 1 + Math.floor(rand() * (spine.length - 8))
    const [x, y] = spine[joint]!
    const [bx, by] = spine[joint + 1]!
    // Away from the body on either side, leaning back along it
    const a = Math.atan2(by - y, bx - x) + (rand() > 0.5 ? 1 : -1) * (0.9 + rand() * 0.6)
    const [from, to] = [16 * reach, (125 + rand() * 60) * reach]
    const [c, s] = [Math.cos(a), Math.sin(a)]
    inkBolt(ctx, boltStrokes(n * 7 + i * 31 + Math.floor(since / 0.14), [x + c * from, y + s * from], [x + c * to, y + s * to], 3 * reach, 2))
  }
}

/** The opening strike: it snaps down, holds, then thins to nothing. One flash, which only ever fades. */
const greatStrike = (ctx: Ctx, x: number, top: number, ground: number, w: number, age: number, view: Range) => {
  const life = 1
  if (age <= 0 || age >= life) return
  ctx.fillStyle = `rgba(190,222,248,${0.34 * (1 - clamp(age / 0.5)) ** 2})`
  ctx.fillRect(0, view.top, w, view.bottom - view.top)
  const thin = 1 - clamp((age - 0.35) / 0.65) ** 1.5
  const size = clamp(w / 1200, 0.6, 1)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, w, top + (ground - top) * clamp(age / 0.09))
  ctx.clip()
  inkBolt(ctx, boltStrokes(921, [x - 40 * size, top - 40], [x, ground], 15 * size, 4), thin)
  ctx.restore()
}

/** When the opening's bolt lands. */
const STRIKE = 0.3

export const createStorm = (): Power => {
  const cloud = (seed: number, fill: string, line: string, detail?: number) => trim(sprite(200, (ctx) => smokePuff(ctx, seed, fill, line), detail), 200, -80, -47, 100, 45)
  const clouds = [3, 8, 21].map((seed) => cloud(seed, SMOKE, LINE))
  const thunderheads = [5, 13, 34].map((seed) => cloud(seed, '#2c3843', '#93a4b6', 3))
  const dragon = createDragon()
  const flight = createFlight()

  /** The bank of clouds: darker and larger ones behind, bright and smaller ones in front. Each layer is
      drawn once as a strip that joins up with itself, because so many large clouds are slow to draw. */
  const BANK = 520
  /** Copies overlap by this much, so no line shows where they meet. */
  const SEAM = 3
  const bank = [0, 1].map(() => document.createElement('canvas'))
  const packBank = (w: number, small: number) => {
    const lap = Math.ceil(w + 420)
    if (bank[0]!.width === lap + SEAM) return
    for (const [layer, strip] of bank.entries()) {
      strip.width = lap + SEAM
      strip.height = BANK
      const ctx = strip.getContext('2d')!
      const images = layer ? clouds : thunderheads
      const rand = seeded(12 + layer)
      const across = Math.round(clamp(w / (layer ? 230 : 170), 4, 11))
      for (let i = 0; i < across; i++) {
        const size = (layer ? 250 + rand() * 120 : 400 + rand() * 150) * lerp(0.7, 1, small)
        const y = BANK / 2 + (layer ? 14 + rand() * 26 : 66 + rand() * 50) * small
        for (const x of [-lap, 0, lap]) stamp(ctx, images[i % 3]!, (i / across) * lap + x, y, size)
      }
    }
  }
  packBank(document.documentElement.clientWidth, clamp(document.documentElement.clientWidth / 1200, 0.55, 1))

  // The ice stands still once it has grown, so it is drawn once and kept
  const frozen = document.createElement('canvas')
  const TALL = 420
  let kept = ''
  const ice = (frame: Frame) => {
    const { ctx, box, floor, grown, t, still, view } = frame
    if (Math.min(floor(0), floor(box.w)) - 330 > view.bottom || Math.max(floor(0), floor(box.w)) < view.top) return
    if (grown < 1) return iceField(ctx, box, floor, grown, null)
    const sharp = Math.min(1.5, window.devicePixelRatio || 1)
    const [lean, rise] = [floor(box.w) - floor(0), Math.max(floor(0), floor(box.w))]
    const key = `${box.w} ${Math.round(lean)} ${sharp}`
    const deep = TALL + Math.abs(lean)
    if (kept !== key) {
      kept = key
      frozen.width = Math.ceil(box.w * sharp)
      frozen.height = Math.ceil(deep * sharp)
      const once = frozen.getContext('2d')!
      once.scale(sharp, sharp)
      iceField(once, box, (x) => floor(x) - rise + deep - 8, 1, null)
    }
    ctx.drawImage(frozen, 0, rise - deep + 8, box.w, deep)
    if (!still) iceField(ctx, box, floor, 1, t)
  }

  const opening = ({ ctx, t, age, w, h, start, end, view }: Cover) => {
    const split = w * 0.6
    const cell = clamp(w / 7, 110, 230)
    const bank: { x: number; y: number; size: number; turn: number; k: number; image: HTMLCanvasElement }[] = []
    for (let row = Math.floor(view.top / (cell * 0.72)) - 1; row * cell * 0.72 < view.bottom + cell; row++) {
      const y = row * cell * 0.72
      // Each row keeps its clouds as others scroll in and out
      const rand = seeded(66 + row * 37)
      for (let x = -cell / 2; x < w + cell; x += cell * 0.98) {
        const [px, py] = [x + rand() * cell * 0.5, y + rand() * cell * 0.3]
        // The strike throws them all at once, those beside it a touch sooner
        const wait = STRIKE + 0.05 + (Math.abs(px - split) / w) * 0.3 + rand() * 0.06
        const k = clamp((age - wait) / (0.75 + rand() * 0.3))
        const side = px < split ? -1 : 1
        const push = lerp(k ** 1.6, ease(k), 0.45)
        bank.push({
          x: px + side * push * w * (0.24 + rand() * 0.2) + Math.sin(t * 0.6 + y) * 6,
          y: py - push * h * (0.05 + rand() * 0.2) + Math.sin(k * 5 + x) * 14 * k,
          size: cell * (1.65 + rand() * 0.5),
          turn: side * push * (0.4 + rand() * 0.7),
          k,
          image: thunderheads[Math.floor(rand() * 3)]!,
        })
      }
    }
    // The dark behind them is held by each cloud, so gaps open wherever a cloud has left
    ctx.fillStyle = '#1b242c'
    ctx.beginPath()
    for (const { x, y, k } of bank) {
      const r = cell * 0.95 * (1 - ease(k * 1.5))
      ctx.moveTo(x + r, y)
      ctx.arc(x, y, r, 0, TAU)
    }
    ctx.fill()
    for (const { x, y, size, turn, k, image } of bank) if (k < 1) stamp(ctx, image, x, y, size * (1 - 0.45 * k), turn, clamp((1 - k) * 3))
    // From border to border, so neither end shows however the visitor scrolls
    greatStrike(ctx, split, start(split), end(split), w, age - STRIKE, view)
  }

  const scene = (frame: Frame) => {
    const { ctx, t, box, roof, floor, grown, age, still, density, view } = frame
    const small = clamp(box.w / 1200, 0.55, 1)
    // A far-off strike now and then, out of the clouds and down into the ice
    const beat = 17
    const strike = Math.floor(t / beat)
    const since = t - strike * beat
    if (!still && age > 5 && since < 0.6 && box.y + box.h > view.top) {
      const r = seeded(strike * 13 + 5)
      const x = box.w * (r() > 0.5 ? 0.66 + r() * 0.3 : 0.04 + r() * 0.2)
      inkBolt(ctx, boltStrokes(strike + 3, [x, roof(x) + 40], [x + (r() - 0.5) * 60, floor(x) + 10], 6 * small, 3), 1 - (since / 0.6) ** 2)
    }
    if (still) inkBolt(ctx, boltStrokes(921, [box.w * 0.93, roof(box.w * 0.93) + 40], [box.w * 0.9, floor(box.w * 0.9) + 10], 9 * small, 4))

    // Storm clouds hang under the border and follow its slant
    if (box.y + 460 > view.top) {
      packBank(box.w, small)
      ctx.save()
      ctx.globalAlpha = grown
      ctx.transform(1, (roof(box.w) - roof(0)) / box.w, 0, 1, 0, roof(0) - (1 - grown) * 60)
      for (const [i, strip] of bank.entries()) {
        const lap = strip.width - SEAM
        const x = mod(t * (i ? 9 : 5), lap)
        const y = Math.sin(t * 0.5 + i * 2) * 5 - BANK / 2
        for (const at of [x - lap, x]) if (at < box.w) ctx.drawImage(strip, at, y)
      }
      ctx.restore()
    }

    ice(frame)
    rain(frame, clamp(age - 0.5))

    const reach = clamp(box.w / 1150, 0.5, 1)
    if (!still) {
      // It keeps flying out of sight, but only what can be seen is drawn
      const spine = flight(frame, reach)
      const ys = spine.map(([, y]) => y)
      if (Math.max(...ys) > view.top - 130 * reach && Math.min(...ys) < view.bottom + 130 * reach) {
        // Behind the body, so each arc comes out from under it
        if (age > 1.5 && density > 0) sparks(ctx, spine, t, reach, density < 1 ? 1 : 3)
        dragon(ctx, spine, t, reach)
      }
      return
    }
    // The still picture catches it above the page, with a bolt coming down beside it
    const pose = Array.from({ length: JOINTS }, (_, i): Point => [box.w * 0.84 - i * 17 * reach, box.y + box.h * 0.2 + Math.sin(i * 0.24 + 0.6) * 52 * reach])
    sparks(ctx, pose, 0.02, reach, 1)
    dragon(ctx, pose, 7.6, reach)
  }
  return { scene, opening, gather: (cover, k) => billows(cover, k, (x) => 1 - Math.abs(x * 2 - 1)), lasts: 2, solid: STRIKE, settles: STRIKE }
}
