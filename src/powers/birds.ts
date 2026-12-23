import { shape, at, clamp, ease, INK, lerp, merge, mod, paint, ribbon, seeded, sprite, stamp, TAU, tileDown, type Cover, type Ctx, type Frame, type Power } from './kit'

/* Tobimune: crow feathers and crows, the owl's watching eyes, and Suzaku's fire.
   It opens under a mass of black feathers that a spreading fire burns away. */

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

/** One feathered fire wing, root at the origin, sweeping up and back. */
const fireWing = (ctx: Ctx, flap: number, colors: readonly string[]) => {
  colors.forEach((color, layer) => {
    const size = 1 - layer * 0.24
    for (let i = 0; i < 9; i++) {
      const k = i / 8
      const a = -Math.PI / 2 - 0.62 + k * 2.05 * (0.75 + 0.25 * flap) - (1 - flap) * 0.7
      const reach = (330 - 150 * k) * size
      const x = Math.cos(a + Math.PI * 0) * -reach * 0.82
      const y = Math.sin(a) * reach
      const plume = new Path2D()
      plume.moveTo(26 - k * 34, 0)
      plume.bezierCurveTo(x * 0.1 + 30, y * 0.5, x * 0.55 + 14, y * 0.95, x, y)
      plume.bezierCurveTo(x * 0.6 - 24, y * 0.62, x * 0.3 - 26, y * 0.3, -6 - k * 34, 6)
      paint(ctx, plume, color)
    }
  })
}

const suzaku = (ctx: Ctx, t: number, x: number, y: number, tilt: number, scale: number) =>
  at(ctx, x, y, tilt, scale, () => {
    const flap = 0.5 + 0.5 * Math.sin(t * 4.2)
    const fire = ['#b3261a', '#ec5a22', '#ffb14a'] as const
    // Tail streamers
    for (let i = 0; i < 7; i++) {
      const lane = (i - 3) * 13
      const color = fire[i % 3]!
      ctx.beginPath()
      const point = (k: number, off: number) =>
        [-40 - k * (330 - Math.abs(lane) * 2), lane * (0.5 + k * 1.6) + Math.sin(t * 5 - k * 6 + i) * 22 * k + off * (1 - k) * 9] as const
      for (let j = 0; j <= 14; j++) ctx.lineTo(...point(j / 14, -1))
      for (let j = 14; j >= 0; j--) ctx.lineTo(...point(j / 14, 1))
      ctx.fillStyle = color
      ctx.fill()
    }
    ctx.save()
    ctx.scale(0.9, 0.55)
    ctx.globalAlpha *= 0.85
    ctx.scale(1, -1)
    fireWing(ctx, flap, fire)
    ctx.restore()
    fireWing(ctx, flap, fire)
    paint(ctx, shape('M104 -34 L84 -42 C74 -52 58 -50 52 -38 C44 -22 24 -20 -6 -16 C-34 -10 -52 0 -58 6 C-30 20 14 20 42 4 C58 -4 68 -16 76 -26z'), '#ec5a22')
    paint(ctx, shape('M84 -36 C72 -44 62 -40 58 -30 C50 -14 26 -10 0 -8 C-16 -4 -30 2 -36 6 C-10 12 20 8 40 -4 C54 -12 62 -22 84 -30z'), '#ffb14a')
    paint(ctx, shape('M66 -48 C58 -66 42 -72 30 -70 C44 -62 48 -54 52 -42z M74 -50 C72 -70 60 -82 48 -84 C58 -74 60 -62 60 -46z'), '#ffb14a')
    paint(ctx, shape('M72 -38 L82 -36 L74 -32z'), INK)
  })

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

/** Steps a feather goes through as it burns from its tip down to the quill. */
const STAGES = 24

/** Length of the opening in seconds. */
const LASTS = 2.5

export const createBirds = (): Power => {
  const quill = (fill: string, line: string) =>
    sprite(120, (ctx) => {
      paint(ctx, shape('M-56 6 C-34 -14 6 -24 40 -14 L30 -10 L46 -10 C52 -6 56 -2 57 1 C44 12 12 16 -8 12 L-14 5 L-16 13 C-32 13 -46 10 -56 6z'), fill, line, 1.6)
      ctx.strokeStyle = line
      ctx.lineWidth = 1
      ctx.stroke(shape('M-59 7 C-30 2 20 -4 54 0 M-20 2 L-8 -12 M0 -1 L14 -15 M-6 0 L4 10 M20 -2 L30 8'))
    })
  const feather = quill(INK, RIM)
  // The same feather with more and more of it burnt off, the edge still glowing
  const burning = Array.from({ length: STAGES }, (_, stage) => {
    const edge = lerp(62, -58, stage / STAGES)
    const rand = seeded(90)
    const line = Array.from({ length: 13 }, (_, i) => [edge + (rand() - 0.5) * 13, -24 + i * 4] as const)
    return sprite(120, (ctx) => {
      ctx.drawImage(feather, -60, -60, 120, 120)
      const burnt = new Path2D()
      burnt.moveTo(70, -30)
      for (const point of line) burnt.lineTo(...point)
      burnt.lineTo(70, 30)
      ctx.globalCompositeOperation = 'source-atop'
      for (const [width, color] of [[26, '#8f1f12'], [15, '#f2782c'], [7, '#ffc35c']] as const) paint(ctx, burnt, undefined, color, width)
      ctx.globalCompositeOperation = 'destination-out'
      paint(ctx, burnt, '#000')
    })
  })
  const face = sprite(800, (ctx) => owlFace(ctx, 800))
  const pall = document.createElement('canvas')

  /** A band packed with feathers, drawn once for each window width and repeated down the section. */
  const BAND = 760
  const packFeathers = (w: number) => {
    if (pall.width === Math.round(w)) return
    const h = BAND
    pall.width = Math.round(w)
    pall.height = h
    const ctx = pall.getContext('2d')!
    ctx.fillStyle = INK
    ctx.fillRect(0, 0, w, h)
    const rand = seeded(71)
    const count = Math.round((w * h) / 2400)
    for (let i = 0; i < count; i++) {
      const [x, y, size, turn, alpha] = [rand() * w, rand() * h, 90 + rand() * 110, rand() * TAU, 0.45 + rand() * 0.55]
      // Those over one edge come in again at the other, so the bands join without a seam
      for (const lap of y < 100 ? [0, h] : y > h - 100 ? [0, -h] : [0]) stamp(ctx, feather, x, y + lap, size, turn, alpha, 0.7)
    }
  }

  // Ahead of time, so the opening doesn't start with a stutter
  packFeathers(document.documentElement.clientWidth)

  const opening = ({ ctx, t, age, w, top, bottom, view, density }: Cover) => {
    packFeathers(w)
    tileDown(ctx, pall, w, BAND, view)
    const rand = seeded(6)
    for (let i = 0; i < 12; i++) {
      const y = view.top + mod(rand() * 1200 + t * (30 + rand() * 60) - view.top, 1200) - 80
      stamp(ctx, feather, rand() * w, y, 120 + rand() * 90, Math.sin(t + i) * 0.6 + i, 1, 0.7)
    }
    const tall = clamp((bottom - top) * 0.34, 150, 300)
    const run = bottom - top + tall * 1.7
    /** How high the fire has climbed at x. It catches low on the left and spreads unevenly. */
    const line = (x: number) => {
      const late = 0.12 + (x / w) * 0.4 + 0.09 * Math.sin((x / w) * 9 + 1) + 0.05 * Math.sin((x / w) * 23)
      const k = clamp((age - late) / (LASTS - 0.72))
      return bottom + tall * 0.25 - run * (0.35 * k + 0.65 * k * k) + Math.sin(x * 0.021 + t * 3) * 9
    }
    const step = clamp(w / 30, 22, 44)
    // Behind the flames nothing of the feathers is left
    ctx.globalCompositeOperation = 'destination-out'
    ctx.beginPath()
    const under = Math.max(view.bottom, bottom) + tall
    ctx.moveTo(0, under)
    for (let x = 0; x <= w + 12; x += 12) ctx.lineTo(x, line(x) + tall * 0.1)
    ctx.lineTo(w + 12, under)
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
    for (const [layer, color] of FIRE.entries()) {
      const part = 1 - layer * 0.23
      const bed = new Path2D()
      for (let x = -12; x <= w + 12; x += 12) bed.lineTo(x, line(x) - tall * 0.12 * part)
      // Its underside breaks up into scallops as the fuel runs out
      for (let x = w + 12; x >= -12; x -= 12) bed.lineTo(x, line(x) + tall * (0.05 + 0.13 * part * Math.abs(Math.sin(x * 0.028 + t * 2.2))))
      paint(ctx, bed, color)
      const spots = seeded(31)
      const tongues: Path2D[] = []
      for (let i = -1; i * step < w + step; i++) {
        const x = (i + spots()) * step
        const high = tall * (0.4 + 0.75 * spots() ** 1.4) * part
        const wide = step * (0.55 + spots() * 0.5) * (0.35 + 0.65 * part)
        tongues.push(tongue(x, line(x) + tall * 0.04, high, wide, t, i, 0.12))
      }
      paint(ctx, merge(tongues), color)
    }
    // Embers ride up ahead of the fire
    for (let i = 0; i < 12 + 18 * density; i++) {
      const x = rand() * w
      const life = mod(t * (0.5 + rand() * 0.5) + rand(), 1)
      ctx.globalAlpha = (1 - life) * clamp((bottom - line(x)) / 60)
      ctx.fillStyle = FIRE[1 + (i % 3)]!
      ctx.beginPath()
      ctx.arc(x + Math.sin(life * 7 + i) * 18, line(x) - tall * (0.2 + life * 1.5), (1.4 + rand() * 3) * (1 - life * 0.6), 0, TAU)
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

  /** Where Suzaku's present flight crosses the section, from its top. */
  let sky: number | null = null

  const scene = ({ ctx, t, box, grown, age, still, density, view, w, h, pointer, anchor }: Frame) => {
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
    // Others have caught fire, and are gone before they land
    const lasting = 9
    for (let i = 0; i < Math.round(3 * screens * density); i++) {
      const life = t / lasting + i * 0.37
      const spot = seeded(Math.floor(life) * 31 + i * 7)
      const k = mod(life, 1)
      const y = box.y + 60 + ((i + spot()) / (3 * screens * density)) * (box.h - 420) + k * 330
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

    // Suzaku sweeps up across the part of the section on screen when it sets out, trailing embers
    const cycle = 26
    const lap = mod(age - 5, cycle) / 7.5
    if (lap > 1.35) sky = null
    else sky ??= clamp(-box.y, 0, Math.max(0, box.h - h))
    const path = (k: number) =>
      [lerp(box.w + 420, -520, k), box.y + clamp((sky ?? 0) + h * lerp(0.86, 0.2, k), 190, box.h - 120) + Math.sin(k * 9) * 26] as const
    const scale = clamp(box.w / 1250, 0.5, 1.05)
    for (let i = 0; i < 22 * density; i++) {
      const born = rand() * 0.95
      const life = (lap - born) * 7.5
      if (life < 0 || life > 2.6) continue
      const [x, y] = path(born)
      const fade = 1 - life / 2.6
      ctx.fillStyle = ['#ffcf6b', '#ff8a34', '#e2401f'][i % 3]!
      ctx.globalAlpha = fade
      ctx.beginPath()
      ctx.arc(x + (rand() - 0.5) * 130 + life * 24, y + (rand() - 0.5) * 120 - life * 46 + Math.sin(life * 5 + i) * 8, (1.5 + rand() * 4) * fade, 0, TAU)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    if (lap < 1 && !still && inView(path(lap)[1], 420)) {
      const [x, y] = path(lap)
      const [nx, ny] = path(lap + 0.01)
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(-1, 1)
      suzaku(ctx, t, 0, 0, clamp(Math.atan2(ny - y, x - nx), -0.6, 0.6), scale)
      ctx.restore()
    }
    if (still && perch) {
      // The still picture has it flying up to the owl
      ctx.save()
      ctx.translate(w > 900 ? perch.x - 20 : w * 0.72, perch.y + perch.h * (w > 900 ? 0.12 : -0.3))
      suzaku(ctx, 0.35, 0, 0, -0.35, scale * 0.5)
      ctx.restore()
    }
  }
  return { scene, opening, lasts: LASTS, solid: 0.12, settles: 0.12 }
}
