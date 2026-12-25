import { shape, at, clamp, crescent, ease, INK, lerp, merge, mod, paint, ribbon, seeded, sprite, stamp, TAU, tileDown, trim, billows, type Cover, type Ctx, type Frame, type Power } from './kit'

/* Tobimune: crow feathers and crows, the owl's watching eyes, and Suzaku's fire, known only by
   its embers. It opens under a mass of black feathers. A flaming slash cuts across them, and
   its flames burn them away one by one to either side. */

const RIM = 'rgba(214,208,200,.55)'

export const crow = (ctx: Ctx, flap: number) => {
  for (const s of [-1, 1]) {
    ctx.save()
    ctx.scale(1, s * (s > 0 ? 0.72 : 1) * flap)
    paint(ctx, shape('M14 0 C10 -30 -4 -58 -30 -76 L-28 -64 L-42 -70 L-36 -56 L-52 -58 L-42 -44 L-54 -40 L-38 -28 L-20 0z'), INK, RIM, 1.4)
    ctx.restore()
  }
  paint(ctx, shape('M46 -1 L30 -7 C14 -13 -14 -9 -30 -3 L-62 -11 L-56 0 L-62 11 L-30 5 C-12 11 16 9 30 4z'), INK, RIM, 1.4)
}

/** The owl's face without its eyes: brows swept up from the beak and ruffs around each eye. */
const owlFace = (ctx: Ctx, size: number) => {
  const rand = seeded(17)
  const shade = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.5)
  shade.addColorStop(0, 'rgba(8,8,11,.95)')
  shade.addColorStop(0.7, 'rgba(8,8,11,.75)')
  shade.addColorStop(1, 'rgba(8,8,11,0)')
  ctx.fillStyle = shade
  ctx.fillRect(-size / 2, -size / 2, size, size)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 90; i++) {
      const k = rand()
      const a = -Math.PI / 2 + s * (0.1 + k * 1.02)
      const start = size * (0.03 + rand() * 0.2)
      const end = start + size * (0.07 + rand() * 0.17)
      const bend = s * 0.16
      const y = size * 0.07
      ctx.strokeStyle = `rgba(214,205,190,${0.25 + rand() * 0.45})`
      ctx.lineWidth = 0.8 + rand() * 1.8
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * start, y + Math.sin(a) * start)
      ctx.quadraticCurveTo(Math.cos(a) * end * 0.7, y + Math.sin(a) * end * 0.7, Math.cos(a + bend) * end, y + Math.sin(a + bend) * end)
      ctx.stroke()
    }
    for (let i = 0; i < 70; i++) {
      const a = -0.5 + (i / 70) * 3.3
      const r = size * (0.135 + rand() * 0.01)
      const l = size * (0.03 + rand() * 0.05)
      const x = s * size * 0.2
      ctx.strokeStyle = `rgba(214,205,190,${0.2 + rand() * 0.4})`
      ctx.lineWidth = 1 + rand() * 1.4
      ctx.beginPath()
      ctx.moveTo(x + s * Math.cos(a) * r, Math.sin(a) * r)
      ctx.lineTo(x + s * Math.cos(a - 0.12) * (r + l), Math.sin(a - 0.12) * (r + l))
      ctx.stroke()
    }
  }
  const beak = new Path2D()
  beak.moveTo(-size * 0.028, size * 0.04)
  beak.quadraticCurveTo(0, size * 0.01, size * 0.028, size * 0.04)
  beak.quadraticCurveTo(size * 0.022, size * 0.13, 0, size * 0.19)
  beak.quadraticCurveTo(-size * 0.022, size * 0.13, -size * 0.028, size * 0.04)
  paint(ctx, beak, '#16151a', 'rgba(214,205,190,.7)', 1.6)
}

/** Yellow ringed eyes that watch the pointer and blink now and then. */
const owlEyes = (ctx: Ctx, cx: number, cy: number, size: number, t: number, pointer: Frame['pointer'], grown: number) => {
  const r = size * 0.115
  const blink = mod(t, 6.4)
  const lid = ease(grown * 1.4) * (blink < 0.32 ? Math.abs(blink / 0.16 - 1) : 1)
  for (const s of [-1, 1]) {
    const ex = cx + s * size * 0.2
    const [dx, dy] = pointer.x < -999 ? [Math.sin(t * 0.7) * 200, 40] : [pointer.x - ex, pointer.y - cy]
    const d = Math.hypot(dx, dy) || 1
    const look = Math.min(1, d / 260) * r * 0.2
    ctx.save()
    ctx.translate(ex, cy)
    ctx.rotate(s * 0.16)
    ctx.beginPath()
    ctx.ellipse(0, 0, r * 1.12, Math.max(0.5, r * 0.88 * lid), 0, 0, TAU)
    ctx.fillStyle = INK
    ctx.fill()
    ctx.clip()
    for (let ring = 0; ring < 5; ring++) {
      const k = 1 - ring * 0.19
      const pulse = 1 + 0.025 * Math.sin(t * 2.2 - ring)
      ctx.beginPath()
      ctx.ellipse((dx / d) * look * (1 - k) * 1.4, (dy / d) * look * (1 - k) * 1.4, r * 1.08 * k * pulse, r * 0.84 * k * pulse, 0, 0, TAU)
      ctx.strokeStyle = ring % 2 ? '#fff0a8' : '#f2c230'
      ctx.lineWidth = r * (0.05 + ring * 0.006)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc((dx / d) * look * 1.2, (dy / d) * look * 1.2, r * 0.17, 0, TAU)
    ctx.fillStyle = '#ffe98a'
    ctx.fill()
    ctx.restore()
  }
}

const FIRE = ['#8f1f12', '#d63d1e', '#f2782c', '#ffc35c'] as const

/** One lick of flame standing on (x, y): it sways more towards its tip and never holds still. */
const tongue = (x: number, y: number, tall: number, wide: number, t: number, seed: number, lean = 0) => {
  const reach = tall * (0.82 + 0.18 * Math.sin(t * 9 + seed * 1.9))
  const line = Array.from({ length: 10 }, (_, j) => {
    const k = j / 9
    return [x + (Math.sin(k * 4.4 - t * 8 + seed * 1.3) * wide * 0.75 + lean * tall) * k, y - reach * k] as const
  })
  return ribbon(line, (k) => wide * Math.sin(Math.min(1, k * 2 + 0.5) * Math.PI * 0.5) * (1 - k) ** 0.8)
}

/** A flame that stands by itself, round at the foot. */
const flame = (x: number, y: number, tall: number, wide: number, t: number, seed: number) => {
  const reach = tall * (0.82 + 0.18 * Math.sin(t * 9 + seed * 1.9))
  const line = Array.from({ length: 7 }, (_, j) => {
    const k = (j / 6) ** 1.4
    return [x + (Math.sin(k * 4.4 - t * 8 + seed * 1.3) * wide * 0.75 + 0.12 * tall) * k, y - reach * k] as const
  })
  return ribbon(line, (k) => wide * Math.sin(Math.min(1, k * 2.4 + 0.12) * Math.PI * 0.5) * (1 - k) ** 0.9)
}

/** Steps a feather goes through as it burns from its tip down to the quill. */
const STAGES = 24

/** Length a feather of the cover is drawn at. */
const PLUME = 200
/** One feather of the cover, where it lies in the band. */
interface Plume {
  x: number
  y: number
  size: number
  turn: number
  seed: number
}

/** When the flaming slash begins, and how long it takes to cross. */
const SLASH = 0.22
const CROSSES = 0.16
/** When the feathers start to burn away from it. */
const IGNITES = SLASH + CROSSES
/** How steeply it rises to the right. */
const RISE = -0.26
/** About how long the opening takes, in seconds. */
const LASTS = 2.2

export const createBirds = (): Power => {
  const slim = (image: HTMLCanvasElement) => trim(image, 120, -60, -22, 60, 18)
  const quill = (fill: string, line: string) =>
    slim(sprite(120, (ctx) => {
      paint(ctx, shape('M-56 6 C-34 -14 6 -24 40 -14 L30 -10 L46 -10 C52 -6 56 -2 57 1 C44 12 12 16 -8 12 L-14 5 L-16 13 C-32 13 -46 10 -56 6z'), fill, line, 1.6)
      ctx.strokeStyle = line
      ctx.lineWidth = 1
      ctx.stroke(shape('M-59 7 C-30 2 20 -4 54 0 M-20 2 L-8 -12 M0 -1 L14 -15 M-6 0 L4 10 M20 -2 L30 8'))
    }))
  const feather = quill(INK, RIM)
  // The same feather with more and more of it burnt off, the edge still glowing
  const burning = Array.from({ length: STAGES }, (_, stage) => {
    const edge = lerp(62, -58, stage / STAGES)
    const rand = seeded(90)
    const line = Array.from({ length: 13 }, (_, i) => [edge + (rand() - 0.5) * 13, -24 + i * 4] as const)
    return slim(sprite(120, (ctx) => {
      ctx.drawImage(feather, -60, -60, 120, 120)
      const burnt = new Path2D()
      burnt.moveTo(70, -30)
      for (const point of line) burnt.lineTo(...point)
      burnt.lineTo(70, 30)
      ctx.globalCompositeOperation = 'source-atop'
      for (const [width, color] of [[26, '#8f1f12'], [15, '#f2782c'], [7, '#ffc35c']] as const) paint(ctx, burnt, undefined, color, width)
      ctx.globalCompositeOperation = 'destination-out'
      paint(ctx, burnt, '#000')
    }))
  })
  const face = sprite(800, (ctx) => owlFace(ctx, 800))

  // The large feathers of the cover: a curved vane split in places, with every barb inked
  const plume = trim(sprite(PLUME, (ctx) => {
    const vane = shape('M-58 9 C-40 -8 -4 -21 38 -22 C66 -22 86 -15 96 -3 C94 6 80 13 60 17 L51 9 L47 19 C28 23 8 25 -8 25 L-14 17 L-19 25 C-36 24 -50 18 -58 9z')
    const shaft = shape('M-99 22 C-76 13 -40 2 -4 -5 C32 -11 68 -10 95 -4')
    ctx.lineJoin = 'round'
    for (const [width, color] of [[9, 'rgba(214,208,200,.08)'], [5, 'rgba(214,208,200,.14)']] as const) paint(ctx, vane, undefined, color, width)
    const sheen = ctx.createLinearGradient(0, -22, 0, 25)
    sheen.addColorStop(0, '#17171d')
    sheen.addColorStop(0.5, INK)
    sheen.addColorStop(1, '#0e0e12')
    ctx.fillStyle = sheen
    ctx.fill(vane)
    ctx.save()
    ctx.clip(vane)
    const rand = seeded(12)
    for (let i = 0; i < 56; i++) {
      const k = i / 55
      const [x, y] = [lerp(-62, 90, k), lerp(9, -5, k) - 6 * Math.sin(k * Math.PI)]
      for (const side of [-1, 1]) {
        ctx.strokeStyle = `rgba(214,208,200,${0.1 + rand() * 0.26})`
        ctx.lineWidth = 0.5 + rand() * 0.5
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo(x + 12, y + side * 8, x + 32, y + side * 24)
        ctx.stroke()
      }
    }
    ctx.restore()
    paint(ctx, vane, undefined, 'rgba(226,220,211,.85)', 1.3)
    // Down at the root, then the shaft
    paint(ctx, shape('M-56 6 C-62 -1 -67 -3 -74 -3 M-61 8 C-67 3 -72 2 -79 4 M-57 11 C-62 18 -66 21 -72 23 M-52 14 C-55 21 -59 25 -64 27'), undefined, 'rgba(214,208,200,.5)', 0.9)
    paint(ctx, shaft, undefined, 'rgba(236,230,221,.9)', 1.8)
  }), PLUME, -PLUME / 2, -28, PLUME / 2, 30)
  /** What glows along the edge of a feather where the fire has got to. */
  const glow = sprite(40, (ctx) => {
    const rand = seeded(8)
    const ragged = Array.from({ length: 11 }, (_, i) => [(rand() - 0.5) * 9, -20 + i * 4] as const)
    for (const [width, color] of [[17, '#8f1f12'], [11, '#f2782c'], [5, '#ffc35c']] as const) {
      const line = new Path2D()
      for (const point of ragged) line.lineTo(...point)
      paint(ctx, line, undefined, color, width)
    }
  })

  /** The same, further down in the pile. */
  const dull = trim(sprite(PLUME, (ctx) => {
    ctx.drawImage(plume, -PLUME / 2, -PLUME / 2, PLUME, PLUME)
    ctx.globalCompositeOperation = 'source-atop'
    ctx.fillStyle = 'rgba(8,8,11,.5)'
    ctx.fillRect(-PLUME / 2, -PLUME / 2, PLUME, PLUME)
  }), PLUME, -PLUME / 2, -28, PLUME / 2, 30)

  /** A band packed with feathers, drawn once for each window width and repeated down the section. */
  const pall = document.createElement('canvas')
  const BAND = 940
  /** Those of them that burn up by themselves. */
  let loose: Plume[] = []
  let packed = 0
  const packFeathers = (w: number) => {
    if (packed === w) return
    packed = w
    // As sharp as the canvases it is drawn on
    const sharp = clamp(window.devicePixelRatio || 1, 1, 1.25)
    pall.width = Math.round(w * sharp)
    pall.height = Math.round(BAND * sharp)
    const ctx = pall.getContext('2d')!
    ctx.scale(sharp, sharp)
    ctx.fillStyle = INK
    ctx.fillRect(0, 0, w, BAND)
    const rows = Math.round(BAND / clamp(w / 11, 78, 134))
    const cell = BAND / rows
    const rand = seeded(71)
    loose = []
    for (const dim of [true, false])
      for (let i = 0; i < rows * Math.ceil(w / cell + 1); i++) {
        const [x, y] = [(Math.floor(i / rows) + rand() - 0.5) * cell, ((i % rows) + rand()) * cell]
        const one: Plume = { x, y, size: cell * (1.75 + rand() * 0.95), turn: rand() * TAU, seed: rand() * 90 }
        // Those over one edge come in again at the other, so the bands join without a seam
        for (const lap of [-BAND, 0, BAND]) if (Math.abs(y + lap - BAND / 2) < BAND / 2 + one.size / 2) stamp(ctx, dim ? dull : plume, x, y + lap, one.size, one.turn)
        if (!dim) loose.push(one)
      }
  }

  // Ahead of time, so the opening doesn't start with a stutter
  packFeathers(document.documentElement.clientWidth)

  /** How far the fire has eaten up and down from the slash, and when it was last seen burning. */
  const blaze = { up: 0, down: 0, age: 0, out: false }

  const opening = ({ ctx, t, age, w, h, top, bottom, cx, cy: middle, view, start, density }: Cover) => {
    packFeathers(w)
    tileDown(ctx, pall, w, BAND, view)
    const tall = clamp((bottom - top) * 0.3, 130, 260)
    const cy = Math.max(middle, start(cx) + (bottom - top) * 0.36)
    const cut = (x: number) => cy + (x - cx) * RISE
    const [highest, lowest] = [cut(w), cut(0)]
    /** How far behind its front the fire still has feathers to finish. */
    const deep = tall * 2.3
    if (age <= IGNITES) Object.assign(blaze, { up: 0, down: 0, out: false })
    else {
      // Faster as it takes hold. It never falls behind a visitor who scrolls away, so every feather they see burns
      const eaten = h * lerp(0.35, 1.5, clamp((age - IGNITES) / 1.3)) * (age - blaze.age)
      blaze.up = Math.max(blaze.up, highest - view.bottom - tall * 0.2) + eaten
      blaze.down = Math.max(blaze.down, view.top - lowest - tall * 0.2) + eaten
    }
    blaze.age = age
    blaze.out = lowest - blaze.up < view.top - tall * 1.6 - deep && highest + blaze.down > view.bottom + tall * 1.6 + deep
    /** It eats unevenly, and starts later where the slash arrived later. */
    const uneven = (x: number, n: number) => tall * (0.3 + (0.35 * x) / w + 0.2 * Math.sin((x / w) * 9 + n) + 0.1 * Math.sin((x / w) * 23 + n))
    const above = (x: number) => cut(x) - Math.max(0, blaze.up - uneven(x, 1)) + Math.sin(x * 0.021 + t * 3) * Math.min(9, blaze.up * 0.1)
    const below = (x: number) => cut(x) + Math.max(0, blaze.down - uneven(x, 4)) + Math.sin(x * 0.019 - t * 3) * Math.min(9, blaze.down * 0.1)

    if (age > IGNITES) {
      // Between the two edges nothing of the feathers is left
      const gone = new Path2D()
      for (let x = 0; x <= w + 16; x += 16) gone.lineTo(x, above(x))
      for (let x = w + 16; x >= 0; x -= 16) gone.lineTo(x, below(x))
      ctx.globalCompositeOperation = 'destination-out'
      paint(ctx, gone, '#000')
      ctx.globalCompositeOperation = 'source-over'
      // Except those that came loose as it reached them, and burn up by themselves
      const licks: Path2D[][] = FIRE.map(() => [])
      for (let lap = Math.floor(view.top / BAND) - 1; lap * BAND < view.bottom; lap++)
        for (const { x: px, y, size, turn, seed } of loose) {
          if (density < 1 && seed > 45) continue
          const py = y + lap * BAND
          // How far behind the front it has been left
          const left = clamp(((py < cut(px) ? py - above(px) : below(px) - py) + size * 0.45) / deep)
          if (left <= 0 || left >= 1) continue
          // It comes out of the fire whole, and burns from there
          const k = clamp((left - 0.3) / 0.7)
          // The heat lifts it and turns it over as it goes
          const fx = px + Math.sin(k * 5 + seed) * 22 * k
          const fy = py - k ** 2 * tall * 0.4
          if (fy < view.top - size || fy > view.bottom + size) continue
          const angle = turn + (seed % 2 < 1 ? 0.9 : -0.9) * k
          // Burnt from the tip down: what is left ends in a glowing edge, with flames standing on it
          const unit = size / PLUME
          const edge = lerp(PLUME / 2, -PLUME * 0.46, k)
          const vane = 46 * Math.sqrt(clamp(1 - ((edge - 12) / 86) ** 2, 0.02))
          const kept = edge / PLUME + 0.5
          ctx.save()
          ctx.translate(fx, fy)
          ctx.globalAlpha = clamp((1 - k) * 6)
          ctx.rotate(angle)
          ctx.scale(unit, unit)
          ctx.drawImage(plume, 0, plume.height * 0.32, plume.width * kept, plume.height * 0.36, -PLUME / 2, -PLUME * 0.18, PLUME * kept, PLUME * 0.36)
          if (k > 0) ctx.drawImage(glow, edge - 20, 1 - vane / 2, 40, vane)
          ctx.restore()
          const strength = clamp(k * 6) * clamp((1 - k) * 4) * size
          for (let i = 0; i < (density < 1 ? 1 : 3); i++) {
            const across = [0, 9, -9][i]! * unit
            const [ex, ey] = [fx + Math.cos(angle) * edge * unit - Math.sin(angle) * across, fy + Math.sin(angle) * edge * unit + Math.cos(angle) * across]
            for (const [layer, paths] of licks.entries()) {
              // The small ones beside it are drawn in fewer shades
              if (i && layer % 2) continue
              const part = 1 - layer * 0.23
              paths.push(flame(ex, ey + strength * 0.05, strength * (i ? 0.34 : 0.62) * part, strength * (i ? 0.055 : 0.085) * part, t, seed + i * 3))
            }
          }
        }
      for (const [layer, paths] of licks.entries()) paint(ctx, merge(paths), FIRE[layer])

      const step = clamp(w / 24, 24, 56)
      const caught = clamp((age - IGNITES) / 0.25)
      for (const [side, line] of [above, below].entries()) {
        const middleY = line(cx)
        if (middleY < view.top - w * 0.2 - tall * 2 || middleY > view.bottom + w * 0.2 + tall * 2) continue
        const size = tall * (side ? 0.72 : 1) * (0.35 + 0.65 * caught)
        for (const [layer, color] of FIRE.entries()) {
          const part = 1 - layer * 0.23
          const bed = new Path2D()
          for (let x = -16; x <= w + 16; x += 16) bed.lineTo(x, line(x) - size * 0.12 * part)
          // Its underside breaks up into scallops as the fuel runs out
          for (let x = w + 16; x >= -16; x -= 16) bed.lineTo(x, line(x) + size * (0.05 + 0.13 * part * Math.abs(Math.sin(x * 0.028 + t * 2.2))))
          paint(ctx, bed, color)
          const spots = seeded(31 + side)
          const tongues: Path2D[] = []
          for (let i = -1; i * step < w + step; i++) {
            const x = (i + spots()) * step
            const high = size * (0.4 + 0.75 * spots() ** 1.4) * part
            const wide = step * (0.5 + spots() * 0.45) * (0.35 + 0.65 * part)
            tongues.push(tongue(x, line(x) + size * 0.04, high, wide, t, i, 0.12))
          }
          paint(ctx, merge(tongues), color)
        }
      }
    }

    // The slash itself: a blade of fire that sweeps across, trailing flames, and burns down to nothing
    const since = age - SLASH
    const swept = ease(since / CROSSES)
    const left = 1 - clamp((since - CROSSES - 0.06) / 0.34)
    if (since > 0 && left > 0) {
      const long = Math.hypot(w, w * RISE) * 1.25
      const reach = long * swept
      // Grows from its left end, coming to a point wherever it has got to
      at(ctx, cx, cy, Math.atan(RISE), 1, () => {
        ctx.translate((reach - long) / 2, 0)
        const thick = tall * 0.34 * left
        for (const [layer, color] of FIRE.entries()) {
          const part = 1 - layer * 0.23
          const licks: Path2D[] = []
          for (let i = 0; i < 26; i++) {
            const x = (i / 25 - 0.5) * reach * 0.94
            const swell = Math.sin((i / 25) * Math.PI)
            licks.push(tongue(x, 0, thick * 2.6 * swell * part * (0.6 + 0.4 * Math.sin(i * 2.3)), 20 * part * left, t * 1.6, i, 0.55))
          }
          paint(ctx, merge(licks), color)
          paint(ctx, crescent(reach, thick * 2 * part, -thick * 0.3), color)
        }
        paint(ctx, crescent(reach, thick * 0.55, 0), '#fff6dc')
      })
    }

    const rand = seeded(6)
    // Embers fly off the cut, then ride up ahead of the fire
    for (let i = 0; i < 14 + 20 * density; i++) {
      const x = rand() * w
      const life = mod(t * (0.5 + rand() * 0.5) + rand(), 1)
      const size = 1.4 + rand() * 3
      if (since < (x / w) * CROSSES) continue
      ctx.globalAlpha = 1 - life
      ctx.fillStyle = FIRE[1 + (i % 3)]!
      ctx.beginPath()
      ctx.arc(x + life * 60 + Math.sin(life * 7 + i) * 18, above(x) - tall * (0.1 + life * 1.5), size * (1 - life * 0.6), 0, TAU)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  /** A falling feather on fire: `burnt` runs from 0, just caught, to 1, all gone. */
  const burningFeather = (ctx: Ctx, x: number, y: number, size: number, turn: number, squash: number, burnt: number, t: number, seed: number) => {
    stamp(ctx, burning[Math.min(STAGES - 1, Math.floor(burnt * STAGES))]!, x, y, size, turn, clamp((1 - burnt) * 8), squash)
    const unit = size / 120
    const edge = lerp(58, -56, burnt) * unit
    const [ex, ey] = [x + Math.cos(turn) * edge, y + Math.sin(turn) * edge]
    const strength = clamp(burnt * 8) * clamp((1 - burnt) * 6)
    for (const [layer, color] of FIRE.slice(1).entries())
      for (let i = -1; i <= 1; i++) {
        const spread = i * 8 * unit
        paint(ctx, tongue(ex - Math.sin(turn) * spread, ey + Math.cos(turn) * spread * squash + 4 * unit, (i ? 25 : 40) * unit * strength * (1 - layer * 0.26), 7.5 * unit * strength * (1 - layer * 0.24), t, seed * 3 + i), color)
      }
    // Sparks drift up from the burning edge
    for (let i = 0; i < 5; i++) {
      const life = mod(t * 0.55 + i / 5 + seed * 0.13, 1)
      ctx.globalAlpha = (1 - life) * strength
      ctx.fillStyle = FIRE[1 + (i % 3)]!
      ctx.beginPath()
      ctx.arc(ex + Math.sin(life * 6 + i * 2 + seed) * 14 * unit, ey - life * 92 * unit, 2.6 * unit * (1 - life * 0.5), 0, TAU)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  const scene = ({ ctx, t, box, grown, still, density, view, w, h, pointer, anchor }: Frame) => {
    const inView = (y: number, room: number) => y > view.top - room && y < view.bottom + room
    // The owl fills the sky over the heading
    const perch = anchor('owl')
    if (perch) {
      const size = Math.min(w * 1.15, perch.w * 1.9, 900)
      const x = Math.min(perch.x + perch.w / 2, w - size * 0.34)
      const y = perch.y + perch.h / 2
      if (inView(y, size / 2)) {
        ctx.globalAlpha = 0.9
        stamp(ctx, face, x, y, size, 0, 0.7 * grown)
        owlEyes(ctx, x, y, size, t, pointer, grown)
        ctx.globalAlpha = 1
      }
    }

    // Crow feathers sink slowly down the section
    const rand = seeded(23)
    const screens = box.h / h
    const count = Math.round(clamp(box.w / 110, 5, 11) * screens * (still ? 0.6 : density))
    for (let i = 0; i < count; i++) {
      const size = 44 + rand() * 58
      const y = box.y + mod(rand() * box.h + t * (14 + rand() * 18), box.h + 160) - 80
      const x = mod(rand() * box.w - t * (6 + rand() * 14) + Math.sin(t * 0.7 + i) * 40, box.w + 120) - 60
      if (inView(y, size)) stamp(ctx, feather, x, y, size, Math.sin(t * 0.6 + i * 2) * 0.9 + i, 1, 0.45 + 0.55 * Math.abs(Math.cos(t * 0.8 + i)))
    }
    // The still picture shows some fire too
    const fiery = still ? 0.6 : density
    // Others have caught fire, and are gone before they land
    const lasting = 9
    for (let i = 0; i < Math.round(3 * screens * fiery); i++) {
      const life = t / lasting + i * 0.37
      const spot = seeded(Math.floor(life) * 31 + i * 7)
      const k = mod(life, 1)
      const y = box.y + 60 + ((i + spot()) / (3 * screens * fiery)) * (box.h - 420) + k * 330
      const x = box.w * (0.04 + spot() * 0.92) + Math.sin(t * 0.7 + i) * 40
      if (!inView(y, 200)) continue
      const turn = Math.sin(t * 0.6 + i * 2) * 0.9 + i
      const squash = 0.45 + 0.55 * Math.abs(Math.cos(t * 0.8 + i))
      const size = 92 + spot() * 50
      const burnt = clamp((k - 0.14) / 0.84)
      if (burnt === 0) stamp(ctx, feather, x, y, size, turn, k / 0.14, squash)
      else burningFeather(ctx, x, y, size, turn, squash, burnt, t, i)
    }

    // A murder of crows crosses every so often
    const flight = mod(t, 22) / 6.2
    if (flight < 1 && density > 0) {
      for (let i = 0; i < Math.ceil(4 * density); i++) {
        const lag = flight * 1.35 - i * 0.045
        const x = lerp(-160, box.w + 160, lag)
        const lane = [0, -46, 40, -96, 84, -18, 132][i]!
        const y = box.y + box.h * lerp(0.52, 0.1, clamp(lag)) + lane + Math.sin(t * 2 + i) * 10
        if (inView(y, 80)) at(ctx, x, y, -0.35, 0.62 + (i % 3) * 0.14, () => crow(ctx, 0.35 + 0.65 * Math.sin(t * 9 + i * 1.7)))
      }
    }

    // Of Suzaku there is only a trace: small embers carried across on the wind
    for (let i = 0; i < 16 * fiery; i++) {
      const [gust, rise, size] = [46 + rand() * 60, 10 + rand() * 22, 1.3 + rand() * 2.4]
      const x = mod(rand() * box.w + t * gust + Math.sin(t * 0.9 + i) * 30, box.w + 60) - 30
      const y = box.y + mod(rand() * box.h - t * rise + Math.sin(t * 1.3 + i * 2) * 14, box.h)
      if (!inView(y, 10)) continue
      const heat = 0.55 + 0.45 * Math.sin(t * 5 + i * 1.7)
      ctx.globalAlpha = heat * grown
      // Drawn out along the wind
      paint(ctx, new Path2D(`M${x - size * 4} ${y + size} Q${x} ${y - size} ${x + size * 1.6} ${y - size * 0.4} Q${x} ${y + size} ${x - size * 4} ${y + size}z`), FIRE[1 + (i % 3)]!)
    }
    ctx.globalAlpha = 1
  }
  return {
    scene,
    opening,
    gather: (cover, k) => billows(cover, k, (x, y) => (x + y) / 2),
    // Until the fire has left the window, however long the visitor keeps it busy
    get lasts() {
      return blaze.out ? blaze.age : Math.max(LASTS, blaze.age + 0.1)
    },
    solid: IGNITES,
    settles: SLASH,
  }
}
