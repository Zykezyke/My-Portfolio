import { play } from '../../sound/sound'
import type { Cue } from '../../sound/studio'
import { at, clamp, ease, INK, lerp, mod, paint, PAPER, seeded, shape, shutters, TAU, type Cover, type Ctx, type Frame, type Power } from '../../powers/kit'

/* The Forge itself. It opens on a furnace: an ingot goes in, the view dives after it until the hot
   steel fills the screen, then pulls back out to find that ingot on an anvil, under the hammer. */

/** The ground of the Forge's section, which is `--ground` for Kumeyuri. The opening has to match it. */
export const GROUND = '#27211d'
const HOT = '#f9cf6f'
const FLAME = ['#8f2415', '#d9562a', '#f2a63c'] as const

/** Seconds until the furnace has come out of the dark. */
const LIT = 0.3
/** Seconds until the fire is heard, which then dies away just as steel fills the view. */
const ROARS = 0.27
/** Seconds: the ingot is in, the dive begins, steel fills the view, the hammer lands, the last pull back. */
const IN = 0.95
const DIVE = 0.9
const FULL = 1.75
const OUT = 1.85
const STRIKE = 2.35
const BACK = 2.65
const LASTS = 3.45

let calls = 0
/** Seconds the hammer takes to come down. */
const SWING = 0.15
/** Brings the hammer down at once, for instance when a question is answered. */
export const strike = () => {
  calls++
  play(clang, SWING, 'forge')
}

/** The files heard in The Forge. */
export const forgeFiles = ['furnace', 'hammer-1', 'hammer-2', 'hammer-3', 'quench']

let blow = 0
/** The hammer on hot steel. */
const clang: Cue = ({ hiss, tone, recording, expects }, at) => {
  blow = (blow % 3) + 1
  const file = `hammer-${blow}`
  // One that is still on its way is missed, since any other hammer would stand out
  if (recording(file, at) || expects(file)) return
  hiss({ at, lasts: 0.06, gain: 0.45, attack: 0.001, from: 3200, q: 0.7 })
  tone({ at, lasts: 0.14, gain: 0.45, attack: 0.001, from: 210, to: 90 })
  for (const [note, gain, lasts] of [[1240, 0.11, 0.5], [2015, 0.07, 0.8], [3380, 0.04, 0.6]] as const) tone({ at, lasts, gain, attack: 0.001, from: note, type: 'triangle' })
}

/** The fire, the dive into it, and the hammer coming down. */
export const forgeSound: Cue = (studio, at) => {
  if (!studio.recording('furnace', at + ROARS)) {
    studio.hiss({ at, lasts: FULL + 0.4, gain: 0.5, attack: 0.5, from: 260, to: 620, q: 0.5, filter: 'lowpass' })
    studio.hiss({ at: at + DIVE, lasts: FULL - DIVE + 0.3, gain: 0.35, attack: 0.7, from: 500, to: 2200, q: 0.8 })
  }
  clang(studio, at + STRIKE)
}
forgeSound.files = ['furnace', 'hammer-1', 'hammer-2', 'hammer-3']
forgeSound.lands = STRIKE

const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))
const mix = (from: readonly number[], to: readonly number[], t: number) => `rgb(${from.map((v, i) => Math.round(lerp(v, to[i]!, clamp(t)))).join()})`
/** Cold steel, then red, orange and pale yellow. */
const heated = (t: number) =>
  t < 0.4 ? mix([128, 132, 142], [190, 62, 34], t / 0.4) : t < 0.7 ? mix([190, 62, 34], [238, 136, 48], (t - 0.4) / 0.3) : mix([238, 136, 48], [249, 207, 111], (t - 0.7) / 0.3)

/** One layer of fire standing on y = 0, `wide` across and about `tall` high. */
const flames = (ctx: Ctx, t: number, wide: number, tall: number, color: string, seed: number) => {
  const tongues = 5
  const step = wide / tongues
  const path = new Path2D()
  path.moveTo(-wide / 2, 0)
  for (let i = 0; i < tongues; i++) {
    const x = -wide / 2 + i * step
    const middle = 1 - Math.abs((i + 0.5) / tongues - 0.5) * 1.1
    const tip = -tall * middle * (0.82 + 0.18 * Math.sin(t * (3.1 + i * 0.4) + seed + i * 2.3))
    const lean = Math.sin(t * 2.2 + seed + i) * step * 0.35
    path.bezierCurveTo(x - step * 0.1, tip * 0.45, x + step * 0.55 + lean, tip * 0.6, x + step * 0.45 + lean, tip)
    path.bezierCurveTo(x + step * 0.75 + lean, tip * 0.7, x + step * 1.05, tip * 0.5, x + step, i === tongues - 1 ? 0 : -tall * 0.16)
  }
  path.closePath()
  paint(ctx, path, color)
}

const MOUTH = 'M-150 130 V-40 C-150 -140 -80 -190 0 -190 C80 -190 150 -140 150 -40 V130z'

/** The furnace's mouth, about 390 wide, with its ring of stones. */
const furnace = (ctx: Ctx, t: number) => {
  paint(ctx, shape(MOUTH), '#1a0d0b')
  ctx.save()
  ctx.clip(shape(MOUTH))
  ctx.translate(0, 132)
  flames(ctx, t, 330, 300, FLAME[0], 0)
  flames(ctx, t * 1.15, 270, 220, FLAME[1], 2)
  flames(ctx, t * 1.3, 190, 140, FLAME[2], 5)
  ctx.restore()
  // Stones around the arch, then down both sides
  ctx.lineJoin = 'round'
  const stone = shape('M-24 -20 L22 -22 L25 20 L-22 22z')
  const hatch = shape('M-16 14 L-4 -2 M-8 16 L6 -3 M1 16 L12 2')
  for (let i = 0; i < 15; i++) {
    const arch = i - 3
    const a = Math.PI + (arch / 8) * Math.PI
    const [x, y, turn] = i < 3 ? [-176, 106 - i * 48, 0] : i > 11 ? [176, 106 - (14 - i) * 48, 0] : [Math.cos(a) * 176, -38 + Math.sin(a) * 178, a + Math.PI / 2]
    at(ctx, x, y, turn, 1.06, () => {
      paint(ctx, stone, i % 3 ? '#57473f' : '#66544a', INK, 3)
      paint(ctx, hatch, undefined, '#2f2622', 2)
    })
  }
}

/** The bar of steel, 150 by 50 around the origin. */
const ingot = (ctx: Ctx, color: string, lit: string, flat = 0) => {
  ctx.save()
  ctx.scale(1 + flat * 0.12, 1 - flat * 0.2)
  paint(ctx, shape('M-75 -14 L-62 -26 H70 L76 -16 V20 L68 26 H-70 L-76 18z'), color, INK, 4)
  paint(ctx, shape('M-72 -13 L-61 -23 H68 L73 -15 L66 -12 H-66z'), lit)
  ctx.restore()
}

const anvil = (ctx: Ctx) => {
  // Stump with an iron band
  paint(ctx, shape('M-104 150 C-60 142 60 142 104 150 L114 262 C60 274 -60 274 -114 262z'), '#6a472c', INK, 4)
  paint(ctx, shape('M-78 158 L-84 192 M-40 154 L-43 194 M4 153 V194 M46 154 L50 192 M80 158 L86 190 M-66 224 L-70 260 M-14 226 V264 M40 226 L43 262'), undefined, '#3b2515', 3)
  paint(ctx, shape('M-109 194 C-60 204 60 204 109 194 L112 220 C60 230 -60 230 -112 220z'), '#33363f', INK, 3)
  // Body: horn to the left, heel to the right
  paint(
    ctx,
    shape('M-150 26 H142 V66 C104 68 70 78 62 100 C58 116 74 124 98 130 V152 H-98 V130 C-74 124 -58 116 -62 100 C-70 80 -104 74 -150 66 C-196 62 -236 48 -258 32 C-220 34 -184 30 -150 26z'),
    '#4b4f5b',
    INK,
    4,
  )
  paint(ctx, shape('M-250 33 C-214 35 -184 31 -150 28 H140 V38 H-150 C-190 42 -222 40 -250 33z'), '#a3a7b1')
  paint(ctx, shape('M60 60 L40 84 M76 60 L46 98 M94 58 L52 112 M-120 56 L-134 64 M-100 54 L-118 70 M-80 54 L-98 74 M40 128 L28 148 M58 130 L46 148 M76 134 L66 150'), undefined, '#24262d', 3)
}

/** Holds the ingot from the left. */
const tongs = (ctx: Ctx) => {
  ctx.lineCap = 'round'
  for (const [color, width] of [
    [INK, 17],
    ['#7d818c', 10],
  ] as const)
    paint(ctx, shape('M-52 -28 C-92 -44 -108 -22 -128 -6 C-176 28 -250 0 -318 -14 M-52 26 C-92 34 -108 10 -128 -6 C-172 -34 -250 -44 -314 -56'), undefined, color, width)
  paint(ctx, shape('M-135 -6 A7 7 0 1 0 -121 -6 A7 7 0 1 0 -135 -6z'), '#c9ccd3', INK, 3)
}

const HANDLE = 330
/** `lift` 0 rests on the ingot, 1 is fully raised. It swings from the far end of its handle. */
const hammer = (ctx: Ctx, lift: number) =>
  at(ctx, HANDLE, -96, lift * 0.62, 1, () => {
    paint(ctx, shape('M-330 -11 L10 -15 C20 -14 20 14 10 15 L-330 11z'), '#9a6a3c', INK, 4)
    paint(ctx, shape('M-250 -4 L-150 -6 M-120 3 L-30 4 M-200 5 L-160 5 M-100 -7 L-60 -8'), undefined, '#5b3a1c', 2.5)
    // Cord where the hand goes
    paint(ctx, shape('M-70 -14 L8 -16 C16 -14 16 14 8 16 L-70 14z'), '#1b1b21', INK, 3)
    paint(ctx, shape('M-62 13 L-50 -13 M-46 13 L-34 -13 M-30 14 L-18 -14 M-14 14 L-2 -14'), undefined, '#d3aa52', 3)
    at(ctx, -HANDLE, 0, 0, 1, () => {
      paint(ctx, shape('M-44 -62 L-36 -72 H36 L44 -62 V56 L50 62 V72 H-50 V62 L-44 56z'), '#5a5e6a', INK, 4)
      paint(ctx, shape('M-40 -61 L-34 -68 H-14 V56 H-40z'), '#989ca7')
      paint(ctx, shape('M10 -40 L36 -62 M12 -22 L40 -46 M14 24 L40 0 M12 44 L40 18'), undefined, '#30333b', 3)
      paint(ctx, shape('M-50 61 H50 V72 H-50z'), '#c0c3cb', INK, 3)
    })
  })

const rays = seeded(77)
const SPARKS = Array.from({ length: 46 }, () => {
  const side = rays() < 0.5 ? -1 : 1
  const a = 0.1 + rays() ** 1.4 * 1.2
  const speed = 420 + rays() * 760
  return { x: side * Math.cos(a) * speed, y: -Math.sin(a) * speed, from: side * (30 + rays() * 45), lives: 0.35 + rays() * 0.55 }
})
const FALL = 1500

/** Sparks thrown by a strike `since` seconds ago, as short streaks along their paths. */
const sparks = (ctx: Ctx, since: number, share: number, turn: number) => {
  const count = Math.round(SPARKS.length * share)
  ctx.lineCap = 'round'
  for (const [part, color] of ['#fff1c9', '#f6b84a', '#ea6a2c'].entries()) {
    ctx.strokeStyle = color
    ctx.lineWidth = 5 - part
    ctx.beginPath()
    for (let i = part; i < count; i += 3) {
      const { x, y, from, lives } = SPARKS[(i + turn * 7) % SPARKS.length]!
      if (since > lives) continue
      const head = since
      const tail = Math.max(0, since - 0.045 * (1 - since / lives) - 0.008)
      ctx.moveTo(from + x * tail, -20 + y * tail + (FALL * tail * tail) / 2)
      ctx.lineTo(from + x * head, -20 + y * head + (FALL * head * head) / 2)
    }
    ctx.stroke()
  }
}

/** The clash itself: a ring of ink-edged spikes. */
const clash = (ctx: Ctx, since: number) => {
  const size = 0.75 + since * 4
  at(ctx, 0, -26, 0, size, () => {
    const spikes = new Path2D()
    for (let i = 0; i < 13; i++) {
      const a = Math.PI + (i / 12) * Math.PI
      const long = i % 2 ? 105 : i % 4 ? 150 : 190
      const [c, s] = [Math.cos(a), Math.sin(a) * 0.62]
      spikes.moveTo(c * 62 - s * 7, s * 40 + c * 7)
      spikes.lineTo(c * long, s * long)
      spikes.lineTo(c * 62 + s * 7, s * 40 - c * 7)
    }
    paint(ctx, spikes, PAPER, INK, 2)
  })
}

/** Everything that stays, drawn around the ingot. Spans about 600 by 560. */
const smithy = (ctx: Ctx, t: number, { since, before, turn }: Beat, share: number, still = false) => {
  at(ctx, 24, -30, 0, 1.12, () => furnace(ctx, t))
  const lift = still ? 0 : Math.min(ease(since / 0.5), clamp(before / 0.15) ** 0.6)
  const jolt = still ? 1 : clamp(1 - since / 0.14)
  anvil(ctx)
  ingot(ctx, HOT, '#fff1c9', jolt)
  tongs(ctx)
  if (still || since < 0.1) clash(ctx, still ? 0.04 : since)
  hammer(ctx, lift)
  if (share > 0 && since < 1) sparks(ctx, since, share, turn)
}

interface Beat {
  /** Seconds since the last strike and until the next, if one is coming. */
  since: number
  before: number
  /** Which strike it was, so that no two look the same. */
  turn: number
}

export const createForge = (): Power => {
  /** Where the ingot lies, from the top left of the section, and its size. */
  let spot = { x: 0, y: 0, size: 1 }
  let heard = calls
  /** The age at which the hammer lands for the latest answer, or 0 before the first. */
  let called = 0
  /** While the opening plays, it draws the smithy itself. */
  let covering = false

  /** The opening's own blow, then one for each answer. In between the hammer stays raised. */
  const beat = (age: number): Beat => {
    if (heard !== calls) {
      heard = calls
      if (age > BACK) called = age + SWING
    }
    // The opening is being replayed, which starts its age over
    if (called > age + SWING) called = 0
    const since = age - (called || STRIKE)
    const turn = called ? calls : 0
    return since < 0 ? { since: 9, before: -since, turn } : { since, before: Infinity, turn }
  }

  const embers = Array.from({ length: 16 }, (_, i) => {
    const rand = seeded(400 + i)
    return { x: rand(), y: rand(), speed: 16 + rand() * 26, sway: rand() * TAU, size: 2 + rand() * 3 }
  })

  const scene = (frame: Frame) => {
    const { ctx, t, age, box, view, anchor, still, density } = frame
    const place = anchor('anvil')
    if (place) spot = { x: place.x + place.w / 2 - box.x, y: place.y + place.h * 0.5 - box.y, size: clamp(Math.min(place.w / 540, place.h / 580), 0.4, 1.15) }
    if (covering && age < LASTS) return
    ctx.fillStyle = '#ea8a3c'
    for (const { x, y, speed, sway, size } of embers.slice(0, Math.round(embers.length * density))) {
      const up = mod(y * box.h + t * speed, box.h)
      const ey = box.y + box.h - up
      if (ey < view.top || ey > view.bottom) continue
      ctx.globalAlpha = clamp((1 - up / box.h) * 1.6) * 0.8
      ctx.fillRect(box.x + x * box.w + Math.sin(t * 0.9 + sway) * 22, ey, size, size)
    }
    ctx.globalAlpha = 1
    const y = box.y + spot.y
    if (y - 420 * spot.size > view.bottom || y + 320 * spot.size < view.top) return
    at(ctx, box.x + spot.x, y, 0, spot.size, () => smithy(ctx, t, beat(age), density, still))
  }

  /** Courses of brick around the furnace, wide enough for any screen. */
  const wall = () => {
    let d = ''
    for (let row = -36; row <= 36; row++) {
      d += `M-1700 ${row * 44} H1700`
      for (let x = -1700 + (row % 2 ? 50 : 0); x < 1700; x += 100) d += `M${x} ${row * 44} v44`
    }
    return shape(d)
  }

  const goingIn = ({ ctx, w, h, cx, cy, view, age }: Cover) => {
    ctx.fillStyle = '#332824'
    ctx.fillRect(0, view.top, w, view.bottom - view.top)
    const base = Math.min(w / 470, h / 560)
    // Far enough in for the ingot alone to fill the view, wherever it has been scrolled to
    const reach = Math.max(cy - view.top, view.bottom - cy)
    const deepest = Math.max(w / 116, reach / 13) / base
    const dive = clamp((age - DIVE) / (FULL - DIVE)) ** 1.7
    const inside = smooth(age / IN)
    const heat = clamp((age - 0.7) / (FULL - 0.75))
    at(ctx, cx, cy, 0, base * deepest ** dive, () => {
      // Dives towards the ingot, which lies a little below the middle of the mouth
      ctx.translate(0, lerp(20, -70, smooth(dive * 5)))
      paint(ctx, wall(), undefined, '#1f1815', 5)
      furnace(ctx, age * 1.6)
      const [y, size] = [lerp(Math.min(470, h / 2 / base + 10), 70, inside), lerp(2.3, 1, inside)]
      at(ctx, 0, y, 0, size, () => {
        const away = Math.max(0, age - IN) * 900
        if (away < 500) {
          ctx.lineCap = 'round'
          for (const [color, width] of [
            [INK, 20],
            ['#7d818c', 12],
          ] as const)
            at(ctx, 0, away, 0, 1, () => paint(ctx, shape('M-58 18 C-66 60 -14 90 10 130 L40 420 M58 18 C66 60 14 90 -10 130 L-40 420'), undefined, color, width))
        }
        ingot(ctx, heated(heat), heat > 0.95 ? HOT : heat < 0.12 ? '#b4b8c2' : heated(heat * 0.8 + 0.2))
      })
    })
    // Comes out of the dark, so a cover that waits over the section looks the same wherever it is
    if (age < LIT) {
      ctx.globalAlpha = 1 - smooth(age / LIT)
      ctx.fillStyle = GROUND
      ctx.fillRect(0, view.top, w, view.bottom - view.top)
      ctx.globalAlpha = 1
    }
  }

  const comingOut = ({ ctx, w, h, cx, cy, view, age, density }: Cover) => {
    const last = smooth((age - BACK) / (LASTS - 0.05 - BACK))
    // Opaque until the last pull back, during which the page's content comes through
    ctx.globalAlpha = 1 - smooth((age - BACK - 0.2) / (LASTS - BACK - 0.25))
    ctx.fillStyle = GROUND
    ctx.fillRect(0, view.top, w, view.bottom - view.top)
    ctx.globalAlpha = 1
    const reach = Math.max(cy - view.top, view.bottom - cy)
    const deepest = Math.max(w / 116, reach / 13)
    const near = Math.max(spot.size * 1.35, Math.min(w / 470, h / 470))
    const settle = near * (1 - 0.06 * clamp((age - STRIKE) / (BACK - STRIKE)))
    const size = age < BACK ? (age < STRIKE ? deepest * (near / deepest) ** ease((age - OUT) / (STRIKE - OUT)) : settle) : settle * (spot.size / settle) ** last
    const { since, before, turn } = beat(age)
    const shake = since < 0.2 ? Math.sin(since * 90) * (0.2 - since) * 40 : 0
    at(ctx, lerp(cx, spot.x, last), lerp(cy, spot.y, last) + shake, 0, size, () => smithy(ctx, age, { since, before, turn }, Math.max(density, 0.4)))
  }

  const opening = (cover: Cover) => {
    covering = true
    if (cover.age < OUT) goingIn(cover)
    else comingOut(cover)
  }
  const rest = () => {
    covering = false
  }

  return { scene, opening, gather: (cover, k) => shutters(cover, k, 0), rest, lasts: LASTS, clears: BACK + 0.3 }
}
