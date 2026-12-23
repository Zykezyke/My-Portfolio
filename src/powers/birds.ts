import { at, clamp, ease, INK, lerp, mod, paint, ribbon, seeded, sprite, stamp, TAU, type Cover, type Ctx, type Frame, type Power } from './kit'

/* Tobimune: crow feathers and crows, the owl's watching eyes, and Suzaku's fire.
   It opens under a mass of black feathers that burns away in the shape of a phoenix. */

const RIM = 'rgba(214,208,200,.55)'

const crow = (ctx: Ctx, flap: number) => {
  for (const s of [-1, 1]) {
    ctx.save()
    ctx.scale(1, s * (s > 0 ? 0.72 : 1) * flap)
    paint(ctx, new Path2D('M14 0 C10 -30 -4 -58 -30 -76 L-28 -64 L-42 -70 L-36 -56 L-52 -58 L-42 -44 L-54 -40 L-38 -28 L-20 0z'), INK, RIM, 1.4)
    ctx.restore()
  }
  paint(ctx, new Path2D('M46 -1 L30 -7 C14 -13 -14 -9 -30 -3 L-62 -11 L-56 0 L-62 11 L-30 5 C-12 11 16 9 30 4z'), INK, RIM, 1.4)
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
    paint(ctx, new Path2D('M104 -34 L84 -42 C74 -52 58 -50 52 -38 C44 -22 24 -20 -6 -16 C-34 -10 -52 0 -58 6 C-30 20 14 20 42 4 C58 -4 68 -16 76 -26z'), '#ec5a22')
    paint(ctx, new Path2D('M84 -36 C72 -44 62 -40 58 -30 C50 -14 26 -10 0 -8 C-16 -4 -30 2 -36 6 C-10 12 20 8 40 -4 C54 -12 62 -22 84 -30z'), '#ffb14a')
    paint(ctx, new Path2D('M66 -48 C58 -66 42 -72 30 -70 C44 -62 48 -54 52 -42z M74 -50 C72 -70 60 -82 48 -84 C58 -74 60 -62 60 -46z'), '#ffb14a')
    paint(ctx, new Path2D('M72 -38 L82 -36 L74 -32z'), INK)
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

type Point = [number, number]
const FIRE = ['#8f1f12', '#d63d1e', '#f2782c', '#ffc35c'] as const

/** Where Suzaku's flames burn: root, direction, length, thickness, and how late they catch. */
const plumage = (() => {
  const plumes: { x: number; y: number; a: number; long: number; wide: number; late: number }[] = []
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) {
      // Along each wing, from the shoulder out to its tip
      const k = i / 8
      const a = lerp(0.35, -1.05, k)
      const [x, y] = [14 + k * 62, -34 - k * 34 + Math.sin(k * Math.PI) * -14]
      plumes.push({ x: s * x, y, a: s > 0 ? a : Math.PI - a, long: 92 + Math.sin(k * 2.6) * 62, wide: 17 - k * 5, late: 0.16 + k * 0.5 })
    }
  for (let i = -2; i <= 2; i++) plumes.push({ x: i * 7, y: 30, a: Math.PI / 2 - i * 0.23, long: 165 - Math.abs(i) * 22, wide: 12, late: 0.3 + Math.abs(i) * 0.1 })
  plumes.push({ x: 0, y: 60, a: -Math.PI / 2, long: 150, wide: 30, late: 0 })
  plumes.push({ x: 0, y: -52, a: -Math.PI / 2 - 0.12, long: 74, wide: 13, late: 0.24 })
  for (let i = 0; i < 3; i++) plumes.push({ x: 2, y: -108, a: -1.5 + i * 0.5, long: 42 - i * 6, wide: 5, late: 0.45 + i * 0.05 })
  return plumes
})()

/**
 * The phoenix as tongues of flame, about 330 across. They catch from the heart outwards
 * as `lit` goes from 0 to 1, and never stop licking.
 */
const flames = (t: number, lit: number, thick: number, smooth: number) => {
  const heart = new Path2D()
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU
    const r = (1 + 0.07 * Math.sin(a * 5 - t * 7) + 0.05 * Math.sin(a * 9 + t * 5)) * ease(lit * 3) * (0.55 + 0.45 * thick)
    heart.lineTo(Math.cos(a) * 25 * r, -14 + Math.sin(a) * 48 * r)
  }
  heart.closePath()
  return [heart, ...plumage.flatMap(({ x, y, a, long, wide, late }, i) => {
    const grown = ease((lit - late * 0.85) / 0.4)
    if (grown <= 0) return []
    const reach = long * grown * (1 + 0.09 * Math.sin(t * 9 + i * 1.9)) * (0.82 + thick * 0.18)
    const line = Array.from({ length: smooth + 1 }, (_, j): Point => {
      const k = j / smooth
      const sway = Math.sin(k * 5.2 - t * 8 + i * 1.3) * wide * 0.62 * k
      // Fire leans upwards the further it gets from its root
      const rise = k * k * reach * 0.12
      return [x + Math.cos(a) * reach * k - Math.sin(a) * sway, y + Math.sin(a) * reach * k + Math.cos(a) * sway - rise]
    })
    return [ribbon(line, (k) => wide * thick * grown * Math.sin(Math.min(1, k * 2.4 + 0.42) * Math.PI * 0.5) * (1 - k) ** 0.75)]
  })]
}

export const createBirds = (): Power => {
  const quill = (fill: string, line: string) =>
    sprite(120, (ctx) => {
      paint(ctx, new Path2D('M-56 6 C-34 -14 6 -24 40 -14 L30 -10 L46 -10 C52 -6 56 -2 57 1 C44 12 12 16 -8 12 L-14 5 L-16 13 C-32 13 -46 10 -56 6z'), fill, line, 1.6)
      ctx.strokeStyle = line
      ctx.lineWidth = 1
      ctx.stroke(new Path2D('M-59 7 C-30 2 20 -4 54 0 M-20 2 L-8 -12 M0 -1 L14 -15 M-6 0 L4 10 M20 -2 L30 8'))
    })
  const feather = quill(INK, RIM)
  const plume = quill('#d63d1e', '#ffc35c')
  const face = sprite(800, (ctx) => owlFace(ctx, 800))
  const pall = document.createElement('canvas')

  /** The screen packed with feathers, drawn once for each window size. */
  const packFeathers = (w: number, h: number) => {
    if (pall.width === Math.round(w) && pall.height === Math.round(h)) return
    pall.width = Math.round(w)
    pall.height = Math.round(h)
    const ctx = pall.getContext('2d')!
    ctx.fillStyle = INK
    ctx.fillRect(0, 0, w, h)
    const rand = seeded(71)
    const count = Math.round((w * h) / 2400)
    for (let i = 0; i < count; i++) stamp(ctx, feather, rand() * w, rand() * h, 90 + rand() * 110, rand() * TAU, 0.45 + rand() * 0.55, 0.7)
  }

  // Ahead of time, so the opening doesn't start with a stutter
  packFeathers(document.documentElement.clientWidth, window.innerHeight)

  const opening = ({ ctx, t, age, w, h, top, bottom, cx, cy }: Cover) => {
    packFeathers(w, h)
    const lit = clamp((age - 0.15) / 0.85)
    const spread = clamp((age - 0.95) / 0.95)
    const base = Math.min(w, bottom - top) / 400
    const size = base * (0.9 + 0.2 * ease(lit) + spread ** 2.3 * 36)
    ctx.drawImage(pall, 0, 0, w, h)
    const rand = seeded(6)
    for (let i = 0; i < 20; i++) {
      const y = mod(rand() * h + t * (30 + rand() * 60), h + 160) - 80
      stamp(ctx, feather, rand() * w, y, 120 + rand() * 90, Math.sin(t + i) * 0.6 + i, 1, 0.7)
    }
    if (lit === 0) return
    // Embers are drawn in from all over the feathers, then thrown out once the bird burns
    for (let i = 0; i < 80; i++) {
      const [a, far, start] = [rand() * TAU, 0.35 + rand() * 0.65, rand() * 0.45]
      const near = clamp((age - start) / 0.5)
      const reach = age < 0.95 ? (1 - ease(near)) * far * w * 0.55 + 30 : size * (80 + far * 80)
      const drift = Math.sin(age * 6 + i) * 14
      ctx.globalAlpha = clamp(near * 4) * clamp((2 - age) * 3)
      ctx.fillStyle = FIRE[1 + (i % 3)]!
      ctx.beginPath()
      ctx.arc(cx + Math.cos(a) * reach + drift, cy + Math.sin(a) * reach * 0.8 - (age > 0.95 ? (age - 0.95) * 90 : 0), 1.6 + far * 3.2, 0, TAU)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    const hole = ease((age - 0.92) / 0.5)
    const eaten = 0.6 * hole + clamp(spread * 1.6 - 0.2) * 0.32
    const burn = (thick: number, color: string) =>
      at(ctx, cx, cy, 0, size, () => {
        for (const flame of flames(t, lit, thick, spread > 0 ? 34 : 14)) paint(ctx, flame, color)
      })
    // As it grows, the rim of fire stays a rim instead of filling the screen
    for (const [i, thick] of [1.5, 1.22, 0.96, 0.66].entries()) burn(lerp(thick, eaten + 0.16 - i * 0.045, clamp(spread * 1.5)), FIRE[i]!)
    // Then it burns through from the heart, the edge still licking
    if (hole > 0) {
      ctx.globalCompositeOperation = 'destination-out'
      burn(eaten, '#000')
      ctx.globalCompositeOperation = 'source-over'
    }
    ctx.globalAlpha = 1
  }

  const scene = ({ ctx, t, box, grown, age, still, density, w, h, pointer, anchor }: Frame) => {
    // The owl fills the sky, and stays there as the section scrolls past
    const perch = anchor('owl')
    if (perch) {
      const size = Math.min(w * 1.15, perch.w * 1.9, 900)
      const x = Math.min(perch.x + perch.w / 2, w - size * 0.34)
      const home = perch.y + perch.h / 2
      const y = still ? home : clamp(home, h * 0.42, box.y + box.h - size * 0.3)
      const passed = still ? 0 : clamp((h * 0.42 - home) / (h * 0.4))
      ctx.globalAlpha = 0.9 - 0.65 * passed
      stamp(ctx, face, x, y, size, 0, 0.7 * grown)
      owlEyes(ctx, x, y, size, t, pointer, grown)
      ctx.globalAlpha = 1
    }

    // Crow feathers sink slowly. Among them, now and then, one of Suzaku's own
    const rand = seeded(23)
    const count = Math.round(clamp(box.w / 72, 8, 19) * density)
    // With no motion they belong to the page; otherwise they fall past the window
    const [from, span] = still ? [box.y, box.h] : [0, h]
    for (let i = 0; i < count; i++) {
      const size = 44 + rand() * 58
      const fall = mod(rand() + (t * (14 + rand() * 18)) / h, 1)
      const y = from + lerp(-80, span + 80, fall)
      const x = mod(rand() * box.w - t * (6 + rand() * 14) + Math.sin(t * 0.7 + i) * 40, box.w + 120) - 60
      stamp(ctx, i % 5 === 2 ? plume : feather, x, y, size, Math.sin(t * 0.6 + i * 2) * 0.9 + i, 1, 0.45 + 0.55 * Math.abs(Math.cos(t * 0.8 + i)))
    }

    // A murder of crows crosses every so often
    const flight = mod(t, 22) / 6.2
    if (flight < 1 && !still) {
      for (let i = 0; i < 5; i++) {
        const lag = flight * 1.35 - i * 0.045
        const x = lerp(-160, box.w + 160, lag)
        const lane = [0, -46, 40, -96, 84, -18, 132][i]!
        const y = box.y + box.h * lerp(0.52, 0.1, clamp(lag)) + lane + Math.sin(t * 2 + i) * 10
        at(ctx, x, y, -0.35, 0.62 + (i % 3) * 0.14, () => crow(ctx, 0.35 + 0.65 * Math.sin(t * 9 + i * 1.7)))
      }
    }

    // Suzaku sweeps up across whatever part of the section is on screen, trailing embers
    const cycle = 26
    const lap = mod(age - 5, cycle) / 7.5
    const path = (k: number) =>
      [lerp(box.w + 420, -520, k), clamp((still ? box.y : 0) + h * lerp(0.86, 0.2, k), box.y + 190, box.y + box.h - 120) + Math.sin(k * 9) * 26] as const
    const scale = clamp(box.w / 1250, 0.5, 1.05)
    for (let i = 0; i < (still ? 0 : 50 * density); i++) {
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
    if (lap < 1 && !still) {
      const [x, y] = path(lap)
      const [nx, ny] = path(lap + 0.01)
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(-1, 1)
      suzaku(ctx, t, 0, 0, clamp(Math.atan2(ny - y, x - nx), -0.6, 0.6), scale)
      ctx.restore()
    }
  }
  return { scene, opening, lasts: 2.05 }
}
