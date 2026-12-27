import type { Blade } from '../../../content/sections'
import { drawPuff } from '../../../powers/bloom'
import { crow } from '../../../powers/birds'
import { dragonfly, lilySprite, segmentSprites } from '../../../powers/garden'
import { plants } from './plants'
import { at, blob, brushed, clamp, fuse, INK, lerp, paint, PAPER, place, ribbon, seeded, smokePuff, sprite, TAU, type Ctx } from '../../../powers/kit'
import { drawKoi } from '../../../powers/koi'
import { BLUE, forked, spark } from './bolts'
import { boundsOf, drawFigure, things, type Look } from './figure'
import type { Dressed } from './strips'
import { palettes } from './looks'
import type { Mood } from '../rules/levels'
import { drawField, fieldTones } from './field'
import { drawProps, gorge, harbor, hours, pines, PROPS, ruins, tones } from './places'

/* Every picture the game uses, drawn once in code into canvases before play. */

export const canvasOf = (w: number, h: number, draw: (ctx: Ctx) => void, detail = 2) => {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(w * detail)
  canvas.height = Math.ceil(h * detail)
  const ctx = canvas.getContext('2d')!
  ctx.scale(detail, detail)
  ctx.lineCap = ctx.lineJoin = 'round'
  draw(ctx)
  return canvas
}

const parse = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
export const mixColor = (a: string, b: string, share: number) => {
  const [x, y] = [parse(a), parse(b)]
  return `#${x.map((v, i) => Math.round(lerp(y[i]!, v, share)).toString(16).padStart(2, '0')).join('')}`
}
export const toNumber = (hex: string) => parseInt(hex.slice(1), 16)

/** The box each frame of a fighter is drawn in. The feet stand at (footX, footY). */
export const FRAME = { w: 370, h: 252, footX: 180, footY: 214 } as const
/** The widest a sheet gets, in pixels. */
const SHEET = 2048

export interface Sheet {
  canvas: HTMLCanvasElement
  detail: number
  /** First frame and length of each strip. */
  strips: Record<string, { at: number; count: number }>
  /** Where each frame is on the canvas, and where it belongs in the box. */
  frames: { x: number; y: number; w: number; h: number; dx: number; dy: number }[]
}

/** Draws every frame of a fighter, each cut to its own size so that no memory goes to empty space. */
export const drawSheet = (look: Look, strips: Record<string, readonly Dressed[]>, detail: number): Sheet => {
  const all = Object.values(strips).flat()
  const frames = all.map(({ pose, cloth }) => {
    const [left, top, right, bottom] = boundsOf(look, pose, cloth).map((v) => Math.floor(v * detail)) as [number, number, number, number]
    return { x: 0, y: 0, w: right - left + 1, h: bottom - top + 1, dx: Math.round(FRAME.footX * detail) + left, dy: Math.round(FRAME.footY * detail) + top }
  })
  let [x, y, row] = [0, 0, 0]
  // Tall ones together, so rows waste little
  for (const frame of [...frames].sort((one, other) => other.h - one.h)) {
    if (x + frame.w > SHEET) [x, y, row] = [0, y + row + 2, 0]
    Object.assign(frame, { x, y })
    x += frame.w + 2
    row = Math.max(row, frame.h)
  }
  const canvas = canvasOf(SHEET, y + row, (ctx) => {
    for (const [i, { pose, cloth }] of all.entries()) {
      const { x: left, y: top, w, h, dx, dy } = frames[i]!
      ctx.save()
      ctx.beginPath()
      ctx.rect(left, top, w, h)
      ctx.clip()
      ctx.translate(left - dx + Math.round(FRAME.footX * detail), top - dy + Math.round(FRAME.footY * detail))
      ctx.scale(detail, detail)
      drawFigure(ctx, look, pose, cloth)
      ctx.restore()
    }
  }, 1)
  let next = 0
  return { canvas, detail, frames, strips: Object.fromEntries(Object.entries(strips).map(([name, list]) => [name, { at: (next += list.length) - list.length, count: list.length }])) }
}

/** The same for something that stands still: one picture. */
export const drawThing = (id: keyof typeof things, detail: number): Sheet => ({
  canvas: canvasOf(FRAME.w, FRAME.h, (ctx) => at(ctx, FRAME.footX, FRAME.footY, 0, 1, () => things[id](ctx)), detail),
  detail,
  strips: { idle: { at: 0, count: 1 } },
  frames: [{ x: 0, y: 0, w: Math.ceil(FRAME.w * detail), h: Math.ceil(FRAME.h * detail), dx: 0, dy: 0 }],
})

/** A brushed crescent, thick in the middle, with a dry edge. Its tips are at top and bottom, bulging right. */
const crescent = (ctx: Ctx, color: string) => {
  const outer = new Path2D('M-18 -76 C44 -62 66 -20 58 14 C50 48 16 72 -30 78 C16 54 32 34 34 8 C36 -26 20 -54 -18 -76z')
  paint(ctx, outer, color, INK, 3)
  paint(ctx, new Path2D('M-6 -66 C40 -46 56 -14 50 14 C44 42 16 62 -10 70 C22 50 38 32 40 8 C42 -20 26 -48 -6 -66z'), PAPER)
  paint(ctx, new Path2D('M-34 -70 C-8 -62 10 -50 18 -34 M-40 72 C-10 64 8 50 18 34 M-20 -52 C0 -42 14 -28 18 -14'), undefined, color, 2)
}

const koi = (kind: 'black' | 'red' | 'tricolour', bend: number) =>
  sprite(190, (ctx) => {
    const spine = Array.from({ length: 20 }, (_, i): [number, number] => [70 - i * 7.6, Math.sin(i * 0.16) * bend * i * 0.9])
    drawKoi(ctx, spine, 160, kind, bend * 3)
  }, 1.5)

/** A goldfish small enough to swim along a sword, so with only what can be seen at that size. Swims to the right. */
const smallKoi = (beat: number) =>
  sprite(64, (ctx) => {
    const [ink, rim] = ['#0a090d', '#d8d3cb']
    const fin = (d: string) => new Path2D(d)
    const parts = [
      // The forked tail, soft as a brush lets go, then two fins, the body and its bulging eyes
      fin(`M-7 -1 C-12 ${-3 + beat} -16 ${-10 + beat * 4} -27 ${-8 + beat * 8} C-24 ${-3 + beat * 6} -20 ${1 + beat * 3} -12 ${1 + beat} C-19 ${4 + beat * 3} -21 ${8 + beat * 5} -25 ${12 + beat * 7} C-15 ${12 + beat * 4} -10 6 -7 2z`),
      fin(`M4 -6 C1 -11 -4 -13 -9 ${-12 + beat * 2} C-6 -9 -4 -6 -3 -4z`),
      fin(`M4 6 C1 11 -3 13 -8 ${12 + beat * 2} C-6 9 -4 6 -3 4z`),
      fin('M19 0 C18 -7 10 -8.6 3 -7 C-3 -5.6 -7 -2.6 -10 0 C-7 2.6 -3 5.6 3 7 C10 8.6 18 7 19 0z'),
      fin('M13 -10.4 a4 4 0 1 0 .1 0z M13 2.4 a4 4 0 1 0 .1 0z'),
    ]
    for (const part of parts) paint(ctx, part, rim, rim, 2.2)
    for (const part of parts) paint(ctx, part, ink)
    paint(ctx, fin('M14 -8 a1.7 1.7 0 1 0 .1 0z M14 4.8 a1.7 1.7 0 1 0 .1 0z'), rim)
    paint(ctx, fin('M5 -2 q-4 2 -8 1 M4 2 q-3 1.4 -6 .8'), undefined, '#8b8792', 0.9)
  })

/**
 * A flying slash of nothing but wet black ink, to the right: a full crescent, and behind it the long strokes in
 * which the brush ran dry, each at its own length, with drops that didn't keep up.
 */
const inkSlash = (seed: number) =>
  sprite(250, (ctx) => {
    const rand = seeded(seed)
    const [ink, wet, rim] = ['#0a090d', '#8b8792', '#c9c4bd']
    /** On the back of the crescent, from its upper tip at 0 to its lower one at 1. */
    const back = (k: number): [number, number] => [34 + 52 * Math.sin(k * Math.PI) ** 0.8 - 26 * (k - 0.5) ** 2 * 4, -80 + 160 * k]
    // A few long ones that wind like ink in water, with short ragged ones between them
    const tails = Array.from({ length: 11 }, (_, i) => {
      const k = clamp(0.05 + (i / 10) * 0.9 + (rand() - 0.5) * 0.05)
      const [x, y] = back(k)
      const great = i % 3 === 1
      const long = (great ? 104 + rand() * 40 : 26 + rand() * 30) * (0.62 + 0.42 * Math.sin(k * Math.PI))
      const [bend, thick, sway, turn] = [(k - 0.5) * (great ? 44 : 18), great ? 7.5 + rand() * 2.5 : 5 + rand() * 3, great ? 7 + rand() * 4 : 2, rand() * 6]
      const at = (t: number) => [x + 7 - long * t, y - bend * t ** 1.3 + (Math.sin(t * 5.2 + turn) - Math.sin(turn)) * sway * t] as const
      return { path: ribbon(Array.from({ length: 22 }, (_, n) => at(n / 21)), (t) => thick * (1 - t) ** 1.25 * (1 + 0.22 * Math.sin(t * 13 + turn)) + 0.3), end: at(1.06), great }
    })
    const body = new Path2D('M12 -88 C70 -78 112 -40 112 2 C112 44 68 82 6 90 C44 66 64 40 66 6 C68 -28 50 -62 12 -88z')
    // One pale edge around all of it, then the black on top
    for (const { path } of tails) paint(ctx, path, rim, rim, 3)
    paint(ctx, body, rim, rim, 4)
    for (const { path } of tails) paint(ctx, path, ink)
    paint(ctx, body, ink)
    for (const { end: [x, y], great } of tails)
      if (great) paint(ctx, new Path2D(`M${x} ${y} q-4 -3.6 -9 0 q4 3.6 9 0z M${x - 14} ${y + 2} q-2 -2 -5 0 q2 2 5 0z`), ink, rim, 1.2)
    // Where the bristles left it a little thinner
    paint(ctx, new Path2D('M30 -74 C74 -60 100 -30 101 0 M44 -50 C74 -34 84 -14 85 4 M97 26 C90 48 66 66 40 76'), undefined, wet, 1.7)
  }, 1.5)

const ring = (ctx: Ctx, color: string) => {
  ctx.strokeStyle = color
  for (const [r, a, w] of [[118, 0.2, 7], [112, 2.5, 4], [120, 4.4, 5]] as const) {
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.arc(0, 0, r, a, a + 1.8)
    ctx.stroke()
  }
}

/** Threads laid over the ground, seen from a low angle. */
const web = (ctx: Ctx) => {
  const [flat, count] = [0.17, 8]
  const ring = (r: number) => {
    const path = new Path2D()
    for (let i = 0; i <= count; i++) {
      const [a, half] = [(i / count) * TAU, ((i - 0.5) / count) * TAU]
      if (!i) path.moveTo(r, 0)
      else path.quadraticCurveTo(Math.cos(half) * r * 0.8, Math.sin(half) * r * 0.8 * flat, Math.cos(a) * r, Math.sin(a) * r * flat)
    }
    return path
  }
  paint(ctx, ring(146), 'rgba(20,12,30,.6)')
  for (const [r, alpha] of [[146, 0.9], [84, 0.55]] as const) paint(ctx, ring(r), undefined, `rgba(201,184,240,${alpha})`, 3)
  const spokes = new Path2D()
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU
    spokes.moveTo(0, 0)
    spokes.lineTo(Math.cos(a) * 146, Math.sin(a) * 146 * flat)
  }
  paint(ctx, spokes, undefined, 'rgba(201,184,240,.35)', 2.6)
}

const eye = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-70 6 C-50 -34 40 -44 74 -8 C50 34 -40 40 -70 6z'), INK, 'rgba(235,231,223,.6)', 2)
  const iris = new Path2D()
  iris.arc(4, -1, 27, 0, TAU)
  paint(ctx, iris, '#f0c93e', INK, 3)
  const pupil = new Path2D()
  pupil.arc(4, -1, 13, 0, TAU)
  paint(ctx, pupil, INK)
  paint(ctx, new Path2D('M-78 -16 C-50 -52 40 -58 84 -26 C44 -40 -40 -38 -78 -16z'), INK, 'rgba(235,231,223,.5)', 1.6)
  paint(ctx, new Path2D('M-8 -12 l8 -5'), undefined, PAPER, 4)
}

const wave = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-80 100 C-70 20 -40 -50 20 -88 C52 -106 84 -90 84 -64 C70 -78 48 -72 46 -52 C58 -56 66 -46 62 -36 C48 -44 34 -30 40 -8 C48 34 60 70 84 100z'), '#4d86b8', INK, 3.4)
  paint(ctx, new Path2D('M-58 100 C-46 30 -18 -30 26 -64 C16 -20 22 40 50 100z'), '#8fc3ee')
  paint(ctx, new Path2D('M20 -88 C52 -106 84 -90 84 -64 C70 -78 48 -72 46 -52 C40 -62 40 -74 50 -80 C38 -84 26 -80 20 -88z'), PAPER, INK, 2)
  paint(ctx, new Path2D('M-44 92 C-34 34 -12 -12 14 -38 M-22 94 C-16 50 0 10 18 -14 M6 96 C6 66 12 36 24 14'), undefined, '#eaf5fb', 2.6)
}

const spike = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-34 40 L-22 -6 L-12 14 L2 -42 L14 10 L24 -14 L36 40z'), '#cfe9f2', INK, 2.6)
  paint(ctx, new Path2D('M2 -42 L6 40 L-4 40z M-22 -6 L-18 40 M24 -14 L22 40'), '#93c4d9', 'rgba(20,50,70,.6)', 1.2)
}

/** A drop of ink. */
const BLOT = () => blob([[-9, -1], [-5, -14], [3, -19], [6, -8], [13, 1], [5, 12], [-6, 10]])

/** Two moments of the same fire: hooked tips, hollow sides, and bits that have come off above it. */
const FLAMES = [
  {
    body: 'M-3 -34 C1 -26 11 -24 9 -13 C13 -15 15 -19 14 -24 C23 -14 19 -4 24 2 C24 -2 26 -6 28 -8 C33 8 30 22 21 31 C14 38 5 40 -4 40 C-18 40 -29 33 -30 20 C-31 12 -27 6 -26 0 C-23 5 -20 7 -17 5 C-13 -2 -19 -9 -15 -18 C-12 -13 -9 -12 -7 -14 C-4 -19 -6 -27 -3 -34z',
    heart: 'M0 -18 C3 -9 9 -7 8 3 C12 2 15 -1 16 -4 C22 10 19 21 13 28 C8 34 -3 35 -11 32 C-20 28 -23 21 -21 13 C-17 17 -12 15 -10 9 C-6 1 -8 -9 0 -18z',
    bits: 'M9 -42 C15 -39 16 -33 12 -30 C12 -34 8 -36 9 -42z M-13 -31 C-9 -30 -9 -25 -12 -23 C-12 -26 -15 -28 -13 -31z',
  },
  {
    body: 'M6 -36 C7 -26 0 -22 3 -13 C8 -10 14 -14 15 -20 C22 -10 18 0 23 6 C25 3 26 0 26 -3 C32 12 28 26 19 33 C12 39 4 40 -4 40 C-17 40 -27 34 -28 22 C-29 15 -26 11 -27 4 C-23 8 -20 9 -17 7 C-14 0 -20 -6 -18 -14 C-13 -10 -10 -9 -8 -12 C-6 -22 2 -26 6 -36z',
    heart: 'M1 -16 C2 -7 8 -4 11 -7 C16 2 12 8 17 12 C20 22 15 30 8 33 C-1 37 -13 34 -18 26 C-21 21 -20 16 -20 12 C-15 15 -11 13 -9 7 C-8 0 -4 -8 1 -16z',
    bits: 'M-6 -42 C0 -38 0 -32 -5 -29 C-4 -33 -8 -36 -6 -42z M18 -34 C21 -32 21 -28 18 -26 C18 -29 16 -31 18 -34z',
  },
] as const
const flame = (ctx: Ctx, deep = '#e04a1c', bright = '#ffc93c', edge = INK, moment: 0 | 1 = 0) => {
  const { body, heart, bits } = FLAMES[moment]
  paint(ctx, new Path2D(`${body} ${bits}`), deep, edge, 2)
  paint(ctx, new Path2D(heart), bright)
}

const FLAME = { edge: '#7d1f0c', deep: '#cf3f1b', mid: '#f0792b', bright: '#ffc766' }
type Flame = typeof FLAME
/** Black fire, with embers along its edges so it stands out against the dark. */
const BLACK_FLAME: Flame = { edge: '#f2703a', deep: '#0d0b11', mid: '#2b1d24', bright: '#a8321c' }

/** One of the phoenix's wings, raised to the right from its shoulder: flames for feathers, longest at the top. */
const phoenixWing = (ctx: Ctx, fire: Flame) => {
  // A flame that licks upwards at its tip
  const feather = (turn: number, long: number, wide: number) =>
    place(new Path2D(`M0 0 C${long * 0.25} ${-wide * 0.9} ${long * 0.6} ${-wide * 0.7} ${long} ${-wide * 1.7} C${long * 0.93} ${-wide * 0.5} ${long * 0.8} ${wide * 0.75} ${long * 0.52} ${wide * 0.85} C${long * 0.3} ${wide * 0.9} ${long * 0.1} ${wide * 0.5} 0 0z`), 0, 0, turn, 1)
  const row = (count: number, reach: number, wide: number) =>
    Array.from({ length: count }, (_, i) => {
      const k = i / (count - 1)
      return feather(lerp(0.55, -1.02, k), reach * lerp(0.42, 1, Math.sin(k * 1.9)), wide * lerp(0.8, 1, k))
    })
  fuse(ctx, row(8, 156, 12), fire.deep, fire.edge, 1.6)
  fuse(ctx, row(7, 112, 9), fire.mid, fire.edge, 0.7)
  for (const path of row(6, 70, 6)) paint(ctx, path, fire.bright)
}

/** Its body: a small crested head on a long curved neck, and tail plumes streaming out behind. Faces right. */
const phoenixBody = (ctx: Ctx, fire: Flame) => {
  const plume = (points: [number, number][], wide: number) => ribbon(points, (k) => wide * (0.35 + 0.65 * Math.sin(Math.min(1, k * 1.15) * Math.PI)))
  const tail = [
    plume([[-2, 12], [-26, 40], [-62, 52], [-100, 44], [-126, 20], [-130, 2]], 6),
    plume([[-1, 14], [-18, 52], [-52, 76], [-94, 78], [-124, 62], [-136, 46]], 6),
    plume([[0, 14], [-8, 58], [-34, 94], [-72, 106], [-104, 100], [-120, 86]], 5.5),
  ]
  const neck = ribbon([[-1, 26], [-3, 4], [-9, -20], [-6, -44], [6, -60], [17, -64]], (k) => lerp(12, 4, k))
  const head = new Path2D('M8 -62 C8 -72 18 -76 26 -71 C32 -70 38 -66 44 -61 C36 -62 32 -60 28 -57 C20 -53 10 -54 8 -62z')
  const crest = [new Path2D('M17 -72 C12 -84 2 -92 -12 -94 C-4 -86 2 -78 8 -68z'), new Path2D('M13 -69 C4 -78 -8 -82 -22 -80 C-10 -76 -2 -70 6 -62z')]
  fuse(ctx, [...tail, neck, ...crest, head], fire.deep, fire.edge, 1.6)
  for (const [i, end] of ([[-129, 6], [-133, 48], [-117, 88]] as const).entries()) {
    // Plumes end in an eye, like a peacock's
    paint(ctx, disc(end[0], end[1], 9 - i), fire.mid, fire.edge, 1.6)
    paint(ctx, disc(end[0], end[1], 4.5 - i * 0.5), fire.bright)
  }
  paint(ctx, new Path2D('M-2 14 C-24 42 -60 54 -100 45 M-1 16 C-16 54 -52 78 -94 79 M0 16 C-6 60 -34 96 -72 107'), undefined, fire.bright, 2.6)
  paint(ctx, ribbon([[-1, 22], [-3, 4], [-7, -20], [-4, -42], [6, -56]], (k) => lerp(6, 1.6, k)), fire.bright)
  paint(ctx, new Path2D('M29 -70 C36 -69 40 -65 44 -61 C38 -62 33 -62 29 -61z'), '#ffe3a6', fire.edge, 0.9)
  paint(ctx, new Path2D('M19 -66.5 l6 1'), undefined, INK, 2.2)
}
const disc = (x: number, y: number, r: number) => {
  const path = new Path2D()
  path.arc(x, y, r, 0, TAU)
  return path
}

const icons: Record<string, (ctx: Ctx) => void> = {
  slowed: (ctx) => paint(ctx, new Path2D('M-7 -8 L0 -2 L7 -8 M-7 1 L0 7 L7 1'), undefined, PAPER, 3),
  burning: (ctx) => at(ctx, 0, 0, 0, 0.26, () => flame(ctx)),
  soaked: (ctx) => paint(ctx, new Path2D('M0 -10 C5 -2 8 2 7 6 C5 12 -5 12 -7 6 C-8 2 -5 -2 0 -10z'), '#8fc3ee', INK, 1.4),
  drenched: (ctx) => {
    for (const [x, y, k] of [[-5, 3, 0.75], [6, 4, 0.7], [0, -3, 0.95]] as const) at(ctx, x, y, 0, k, () => paint(ctx, new Path2D('M0 -10 C5 -2 8 2 7 6 C5 12 -5 12 -7 6 C-8 2 -5 -2 0 -10z'), '#4f93e0', INK, 1.6))
  },
  cracked: (ctx) => {
    paint(ctx, new Path2D('M0 -11 L9 -5 L9 6 L0 12 L-9 6 L-9 -5z'), '#cfe9f2', INK, 1.6)
    paint(ctx, new Path2D('M-2 -10 L2 -3 L-3 1 L2 5 L-1 11 M2 -3 L8 -2 M-3 1 L-8 3'), undefined, INK, 1.8)
  },
  zapped: (ctx) => paint(ctx, new Path2D('M3 -11 L-7 2 H-1 L-4 12 L8 -3 H1z'), '#8fd0f5', INK, 1.6),
  drunk: (ctx) => paint(ctx, new Path2D('M1 1 C-3 -3 5 -7 7 0 C9 9 -7 10 -9 1 C-10 -8 2 -13 9 -8'), undefined, '#ea9f45', 2.6),
  marked: (ctx) => at(ctx, 0, 0, 0, 0.14, () => eye(ctx)),
  stunned: (ctx) => paint(ctx, new Path2D('M0 -11 L3 -3 L11 -3 L5 2 L7 10 L0 5 L-7 10 L-5 2 L-11 -3 L-3 -3z'), '#f0d35e', INK, 1.6),
  charred: (ctx) => at(ctx, 0, 0, 0, 0.26, () => flame(ctx, BLACK_FLAME.deep, BLACK_FLAME.bright, BLACK_FLAME.edge)),
  blinded: (ctx) => paint(ctx, new Path2D('M-11 -3 C-6 5 6 5 11 -3 M-8 2 L-11 7 M-3 4 L-4 10 M3 4 L4 10 M8 2 L11 7'), undefined, '#f0a3c2', 2.4),
}

const mark = (ctx: Ctx) => {
  // A four-pointed glint: an attack is coming
  paint(ctx, new Path2D('M0 -26 C3 -7 7 -3 24 0 C7 3 3 7 0 26 C-3 7 -7 3 -24 0 C-7 -3 -3 -7 0 -26z'), PAPER, INK, 3)
}

export const drawArt = (blade: Blade): Record<string, HTMLCanvasElement> => {
  const { accent, second } = palettes[blade]
  const art: Record<string, HTMLCanvasElement> = {
    slash: sprite(170, (ctx) => crescent(ctx, accent)),
    slash2: sprite(170, (ctx) => crescent(ctx, second)),
    arrow: sprite(60, (ctx) => {
      paint(ctx, new Path2D('M-24 0 H16'), undefined, INK, 5)
      paint(ctx, new Path2D('M-24 0 H16'), undefined, '#d8c9a6', 2.4)
      paint(ctx, new Path2D('M14 -6 L28 0 L14 6z'), PAPER, INK, 1.6)
      paint(ctx, new Path2D('M-27 -5 L-17 -1 M-27 5 L-17 1'), undefined, PAPER, 2)
    }),
    lantern: sprite(56, (ctx) => {
      paint(ctx, new Path2D('M-13 -17 h26 q10 17 0 34 h-26 q-10 -17 0 -34z'), '#d99a3e', INK, 2.4)
      paint(ctx, new Path2D('M-17 -8 h34 M-18 1 h36 M-17 10 h34'), undefined, 'rgba(70,30,5,.65)', 1.4)
      paint(ctx, new Path2D('M-9 -21 h18 v4 h-18z M-9 17 h18 v4 h-18z'), INK)
    }),
    rock: sprite(76, (ctx) => {
      paint(ctx, blob([[-24, -10], [-6, -28], [20, -22], [28, 4], [14, 26], [-16, 24], [-28, 8]]), '#8d857a', INK, 3)
      paint(ctx, new Path2D('M-16 4 L-2 -10 M-10 14 L8 -6 M2 18 L18 0'), undefined, 'rgba(8,8,11,.5)', 1.8)
    }),
    quake: sprite(80, (ctx) => {
      paint(ctx, new Path2D('M-34 24 L-26 2 L-14 14 L-4 -22 L8 6 L18 -10 L32 24z'), '#cfc6b4', INK, 3)
      paint(ctx, new Path2D('M-4 -22 L0 24 M18 -10 L16 24 M-26 2 L-22 24'), undefined, 'rgba(8,8,11,.55)', 1.6)
    }),
    mark: sprite(60, mark),
    // Spirits that follow the player. They face the way they fly
    wisp: sprite(76, (ctx) => {
      paint(ctx, new Path2D('M26 0 C26 -15 8 -20 -4 -13 C-14 -8 -20 -12 -34 -7 C-24 -3 -26 2 -32 8 C-20 7 -16 12 -4 14 C10 18 26 14 26 0z'), '#9fd3cc', INK, 2.6)
      paint(ctx, new Path2D('M20 0 C20 -9 8 -11 0 -7 C-6 -4 -8 2 -2 6 C8 10 20 8 20 0z'), PAPER)
      paint(ctx, new Path2D('M8 -3 v4 M15 -3 v4'), undefined, INK, 2.6)
    }),
    splinter: sprite(50, (ctx) => paint(ctx, new Path2D('M-20 -5 L6 -9 L20 -3 L8 1 L16 7 L-10 9z'), '#8a7355', INK, 2)),
    link: sprite(40, (ctx) => paint(ctx, new Path2D('M0 -13 L9 0 L0 13 L-9 0z'), PAPER, INK, 2.4)),
    ember: sprite(24, (ctx) => paint(ctx, new Path2D('M0 -10 L5 -1 L1 9 L-5 2z'), '#ffb133', '#f47a22', 2)),
    emberBlack: sprite(24, (ctx) => paint(ctx, new Path2D('M0 -10 L5 -1 L1 9 L-5 2z'), '#15101a', '#e2602c', 3)),
    streak: sprite(80, (ctx) => paint(ctx, new Path2D('M-36 0 C-10 -4 20 -4.5 36 0 C20 4.5 -10 4 -36 0z'), PAPER, accent, 2)),
    drop: sprite(36, (ctx) => paint(ctx, new Path2D('M-14 0 C-4 -7 6 -7 14 0 C6 7 -4 7 -14 0z'), PAPER, INK, 1.4)),
    ink: sprite(40, (ctx) => paint(ctx, blob([[-12, -3], [-2, -12], [11, -6], [12, 7], [0, 12], [-11, 7]]), INK, 'rgba(235,231,223,.5)', 1.4)),
    dust: sprite(210, (ctx) => smokePuff(ctx, 7, '#8f8a86', INK), 1),
    flame: sprite(90, (ctx) => flame(ctx)),
    flame2: sprite(90, (ctx) => flame(ctx, undefined, undefined, undefined, 1)),
    // The blade's own color, and one without a color of its own for everyone else's
    ring: sprite(260, (ctx) => ring(ctx, accent)),
    halo: sprite(260, (ctx) => ring(ctx, PAPER)),
    snare: canvasOf(320, 60, (ctx) => at(ctx, 160, 30, 0, 1, () => web(ctx))),
    ...drawGifts(),
    shade: sprite(100, (ctx) => {
      ctx.scale(1, 0.18)
      ctx.fillStyle = 'rgba(5,5,8,.5)'
      ctx.beginPath()
      ctx.arc(0, 0, 44, 0, TAU)
      ctx.fill()
    }, 1),
    ice: sprite(130, (ctx) => {
      paint(ctx, new Path2D('M-34 52 L-42 -8 L-22 -46 L4 -56 L32 -40 L42 0 L34 52z'), 'rgba(190,228,240,.5)', '#eaf7fb', 3)
      paint(ctx, new Path2D('M-22 -46 L-12 52 M4 -56 L10 10 L34 52 M-42 -8 L-14 6'), undefined, 'rgba(234,247,251,.8)', 1.8)
    }),
    // Two thin arcs, so a whole guarded crowd can still be seen
    ward: sprite(130, (ctx) => {
      ctx.strokeStyle = PAPER
      ctx.globalAlpha = 0.6
      for (const turn of [0, Math.PI]) {
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.ellipse(0, 0, 38, 56, 0, turn - 0.75, turn + 0.75)
        ctx.stroke()
      }
    }),

  }
  for (const [name, draw] of Object.entries(icons)) art[`is-${name}`] = sprite(28, draw)

  const own: Record<Blade, () => void> = {
    enten: () => {
      for (const [name, fill, line] of [['blot', '#0a090d', '#c9c4bd'], ['blotRed', '#d63a31', INK], ['blotWhite', '#fbf6ec', INK]] as const) art[name] = sprite(44, (ctx) => paint(ctx, BLOT(), fill, line, 1.8))
      art.smallKoi = smallKoi(0)
      art.smallKoi2 = smallKoi(0.9)
      art.smallKoi3 = smallKoi(-0.9)
      art.inkSlash = inkSlash(11)
      art.inkSlash2 = inkSlash(29)
      art.fishBlack = koi('black', 0.6)
      art.fishBlack2 = koi('black', -0.6)
      art.fishRed = koi('red', 0.5)
      art.fishMixed = koi('tricolour', 0.6)
      art.fishMixed2 = koi('tricolour', -0.6)
    },
    kuregumo: () => {
      for (const i of [0, 1, 2])
        art[`bolt${i}`] = canvasOf(160, 480, (ctx) => {
          const pen = {
            fillStyle: (color: number) => void (ctx.fillStyle = ctx.strokeStyle = `#${color.toString(16).padStart(6, '0')}`),
            fillTriangle: (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => {
              ctx.beginPath()
              ctx.moveTo(ax, ay)
              ctx.lineTo(bx, by)
              ctx.lineTo(cx, cy)
              ctx.closePath()
              ctx.fill()
              // Hides the seams between them
              ctx.lineWidth = 0.6
              ctx.stroke()
            },
          }
          // Narrow enough for its loose ends to fit
          ctx.translate(80, 0)
          ctx.scale(0.76, 1)
          ctx.translate(-80, 0)
          spark(() => pen, forked(3 + i * 5, [80 + (i - 1) * 24, 0], [80, 476], 9), BLUE, 3)
        }, 1.5)
      art.spike = sprite(96, spike)
      art.shard = sprite(40, (ctx) => paint(ctx, new Path2D('M-15 4 L-3 -10 L15 -3 L4 9z'), '#cfe9f2', INK, 1.8))
      art.pool = canvasOf(640, 130, (ctx) =>
        at(ctx, 320, 65, 0, 1, () => {
          // Rings of water winding inwards, seen from a low angle
          for (const [r, fill] of [[300, 'rgba(30,58,84,.8)'], [215, 'rgba(22,42,64,.85)'], [130, 'rgba(12,24,40,.9)']] as const) {
            const path = new Path2D()
            for (let i = 0; i <= 60; i++) {
              const a = (i / 60) * TAU
              const far = r * (1 + 0.03 * Math.sin(a * 5 + r))
              path.lineTo(Math.cos(a) * far, Math.sin(a) * far * 0.17)
            }
            paint(ctx, path, fill, r === 300 ? PAPER : accent, r === 300 ? 3 : 2)
          }
        }),
      )
      art.flood = sprite(220, wave, 1.5)
    },
    tobimune: () => {
      art.crow = sprite(170, (ctx) => crow(ctx, 1), 1.5)
      art.crow2 = sprite(170, (ctx) => crow(ctx, -0.5), 1.5)
      art.feather = sprite(60, (ctx) => {
        paint(ctx, new Path2D('M-26 3 C-12 -11 10 -13 26 -5 C12 7 -8 11 -26 3z'), INK, 'rgba(235,231,223,.6)', 1.6)
        paint(ctx, new Path2D('M-28 5 C-8 0 10 -4 24 -5'), undefined, 'rgba(235,231,223,.6)', 1.2)
      })
      // A crow's flight feather, large enough to cover the view with
      art.plume = sprite(190, (ctx) => {
        const vane = new Path2D('M-52 9 C-44 -8 -22 -21 6 -24 C34 -27 64 -22 86 -8 C76 -6 70 -3 74 0 C62 0 56 3 58 7 C44 6 38 10 40 14 C22 13 14 17 14 21 C-2 19 -10 21 -12 25 C-28 25 -44 19 -52 9z')
        paint(ctx, vane, '#0c0b10', 'rgba(150,146,160,.55)', 1.2)
        paint(ctx, new Path2D('M-40 4 C-20 -10 14 -17 62 -14 C30 -12 -6 -4 -40 4z'), '#25232d')
        paint(ctx, new Path2D('M-22 1 L-8 -14 M-2 -4 L14 -19 M18 -8 L34 -21 M38 -10 L52 -20 M-20 4 L-16 18 M0 0 L8 15 M20 -4 L32 9 M40 -7 L52 4'), undefined, 'rgba(120,116,132,.4)', 1)
        paint(ctx, new Path2D('M-88 19 C-60 10 -30 2 6 -4 C36 -9 62 -11 84 -8'), undefined, 'rgba(205,200,210,.7)', 1.8)
      }, 1.5)
      art.flameBlack = sprite(90, (ctx) => flame(ctx, BLACK_FLAME.deep, BLACK_FLAME.bright, BLACK_FLAME.edge))
      art.flameBlack2 = sprite(90, (ctx) => flame(ctx, BLACK_FLAME.deep, BLACK_FLAME.bright, BLACK_FLAME.edge, 1))
      art.eye = sprite(180, eye)
      art.wing = canvasOf(190, 220, (ctx) => at(ctx, 14, 160, 0, 1, () => phoenixWing(ctx, FLAME)))
      art.phoenix = sprite(290, (ctx) => phoenixBody(ctx, FLAME))
      art.wingBlack = canvasOf(190, 220, (ctx) => at(ctx, 14, 160, 0, 1, () => phoenixWing(ctx, BLACK_FLAME)))
      art.phoenixBlack = sprite(290, (ctx) => phoenixBody(ctx, BLACK_FLAME))
    },
    magatsumi: () => {
      art.dragonfly = sprite(190, (ctx) => dragonfly(ctx, 0), 1.5)
      art.dragonfly2 = sprite(190, (ctx) => dragonfly(ctx, 0.08), 1.5)
      for (const [name, beat] of [['dragonflyRed', 0], ['dragonflyRed2', 0.08]] as const)
        art[name] = sprite(190, (ctx) => {
          dragonfly(ctx, beat)
          ctx.globalCompositeOperation = 'source-atop'
          ctx.fillStyle = 'rgba(222,54,48,.62)'
          ctx.fillRect(-95, -95, 190, 190)
        }, 1.5)
      const segments = segmentSprites()
      art.segment = segments[2]!
      art.segmentHead = segments.at(-1)!
      art.kodoku = canvasOf(640, 130, (ctx) =>
        at(ctx, 320, 65, 0, 1, () => {
          // A pit of poison seen from a low angle: dark in the middle, with a broken, wavering rim
          const rim = (r: number, wobble: number) => {
            const path = new Path2D()
            for (let i = 0; i <= 60; i++) {
              const a = (i / 60) * TAU
              const far = r * (1 + wobble * Math.sin(a * 7) + wobble * 0.6 * Math.sin(a * 12 + 1))
              path.lineTo(Math.cos(a) * far, Math.sin(a) * far * 0.17)
            }
            return path
          }
          paint(ctx, rim(300, 0.02), 'rgba(24,14,34,.72)', INK, 6)
          paint(ctx, rim(300, 0.02), undefined, accent, 2.4)
          paint(ctx, rim(212, 0.05), 'rgba(12,8,18,.6)', accent, 1.6)
          paint(ctx, rim(110, 0.08), 'rgba(6,4,10,.7)', undefined)
        }),
      )
      Object.assign(art, plants())
      art.petal = sprite(40, (ctx) => paint(ctx, new Path2D('M-15 0 C-6 -10 8 -9 15 0 C8 8 -6 9 -15 0z'), '#f3f0ea', 'rgba(60,40,50,.7)', 1.4))
      // A shadow with frayed edges, and the ink that comes out of it
      art.gloom = sprite(270, (ctx) => {
        const edge = (r: number) => blob(Array.from({ length: 26 }, (_, i) => [Math.cos((i / 26) * TAU) * r * (1 - ((i * 7) % 5) * 0.045), Math.sin((i / 26) * TAU) * r * (1 - ((i * 11) % 6) * 0.04)] as const))
        for (const [r, alpha] of [[126, 0.3], [108, 0.5], [84, 0.8]] as const) paint(ctx, edge(r), `rgba(5,4,8,${alpha})`)
        paint(ctx, edge(124), undefined, 'rgba(176,150,230,.4)', 2)
      }, 1)
      art.blot = sprite(44, (ctx) => paint(ctx, BLOT(), '#060508', 'rgba(176,150,230,.42)', 1.4))
      art.mote = sprite(40, (ctx) => paint(ctx, new Path2D('M-16 0 C-6 -9 8 -8 15 0 C8 8 -6 9 -16 0z'), accent, INK, 2))
    },
    koyoi: () => {
      art.lily = lilySprite()
      art.puff = sprite(120, drawPuff)
      art.smoke = sprite(210, (ctx) => smokePuff(ctx, 3, '#e9a9c4', '#7d4560'), 1.5)
      art.petal = sprite(40, (ctx) => paint(ctx, new Path2D('M-15 0 C-6 -10 8 -9 15 0 C8 8 -6 9 -15 0z'), '#f3f0ea', 'rgba(60,40,50,.7)', 1.4))
    },
    kumeyuri: () => {
      art.haze = sprite(210, (ctx) => smokePuff(ctx, 9, '#ecae62', '#6d3a1c'), 1.5)
      art.fan = sprite(120, (ctx) => {
        paint(ctx, new Path2D('M0 44 L-50 -14 C-28 -50 28 -50 50 -14z'), '#d5474a', INK, 3)
        paint(ctx, new Path2D('M0 44 L-28 -32 M0 44 L0 -40 M0 44 L28 -32'), undefined, INK, 1.8)
        paint(ctx, new Path2D('M-34 -10 C-16 -26 16 -26 34 -10'), undefined, '#f0c93e', 5)
      })
      art.cup = sprite(60, (ctx) => {
        paint(ctx, new Path2D('M-22 -10 C-20 12 -8 16 0 16 C8 16 20 12 22 -10z'), '#b8322f', INK, 2.6)
        paint(ctx, new Path2D('M-22 -10 C-10 -3 10 -3 22 -10 C10 -17 -10 -17 -22 -10z'), '#f1d59a', INK, 2)
      })
    },
  }
  own[blade]()
  return art
}

/** Pixels for each unit of a picture that drawArt makes. */
export const detailOf = (key: string) =>
  key.startsWith('fish') || key.startsWith('inkSlash') || key.startsWith('bolt') || key.startsWith('crow') || key.startsWith('dragonfly') || ['flood', 'smoke', 'haze', 'plume'].includes(key) ? 1.5 : ['dust', 'shade'].includes(key) ? 1 : 2

/** Digits for damage numbers, in the site's display type. */
export const drawDigits = () =>
  Array.from({ length: 10 }, (_, digit) =>
    canvasOf(26, 40, (ctx) => {
      ctx.font = "800 36px 'Sofia Sans Extra Condensed Variable', 'Arial Narrow', sans-serif"
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 6
      ctx.strokeStyle = INK
      ctx.strokeText(String(digit), 13, 21)
      ctx.fillStyle = PAPER
      ctx.fillText(String(digit), 13, 21)
    }),
  )

/* Backdrops. Two layers behind the fight, in shades of the blade's own dark ground, quiet
   enough that fighters always stand out. Each layer repeats sideways. */

export const LAYER = { w: 1024, h: 512 } as const
export interface Backdrop {
  /** Darker overhead, lighter along the horizon. */
  sky: HTMLCanvasElement
  /** The sky's one color above its middle, where only that needs to be filled in. */
  above: string
  props: HTMLCanvasElement
  ground: string
  line: string
  far: HTMLCanvasElement
  near: HTMLCanvasElement
}

/** How much of a layer there is to see, from its bottom up to its highest pixel. */
export const tallOf = (layer: HTMLCanvasElement) => {
  // Read from a copy, since Phaser reads the layer itself once more
  const copy = document.createElement('canvas')
  copy.width = layer.width
  copy.height = layer.height
  const ctx = copy.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(layer, 0, 0)
  const { data } = ctx.getImageData(0, 0, layer.width, layer.height)
  let first = 3
  while (first < data.length && !data[first]) first += 4
  return Math.max(1, layer.height - Math.floor(first / 4 / layer.width))
}

/** Draws something at x, and again wherever it would cross the edge, so the layer tiles. */
const wrap = (ctx: Ctx, x: number, draw: () => void) => {
  for (const lap of [-LAYER.w, 0, LAYER.w]) at(ctx, x + lap, LAYER.h, 0, 1, draw)
}

const scenery: ((ctx: Ctx, near: boolean, fill: string, line: string) => void)[] = [
  // Bamboo
  (ctx, near, fill, line) => {
    const rand = seeded(near ? 4 : 9)
    const count = near ? 9 : 17
    for (let i = 0; i < count; i++) {
      const x = ((i + rand() * 0.7) / count) * LAYER.w
      const thick = near ? 9 + rand() * 7 : 5 + rand() * 4
      const bow = (rand() - 0.5) * 30
      const joints = Array.from({ length: 7 }, () => 60 + rand() * 22)
      const leaves = Array.from({ length: near ? 5 : 3 }, () => [rand(), rand(), rand()] as const)
      wrap(ctx, x, () => {
        const trunk = ribbon([[0, 20], [bow * 0.3, -170], [bow * 0.7, -340], [bow, -520]], () => thick)
        paint(ctx, trunk, fill, line, 1.4)
        let y = 0
        for (const joint of joints) {
          y -= joint
          const shift = (bow * -y) / 520
          paint(ctx, new Path2D(`M${shift - thick} ${y} q${thick} 5 ${thick * 2} 0`), undefined, line, 1.8)
        }
        for (const [a, b, c] of leaves) at(ctx, bow * 0.8, -300 - a * 190, (b - 0.5) * 2.4, 0.7 + c * 0.6, () => paint(ctx, new Path2D('M0 0 C20 -10 48 -8 66 4 C44 8 18 8 0 0z M4 4 C20 6 38 18 48 32 C28 28 12 18 4 4z'), fill, line, 1.1))
      })
    }
  },
  // Rooftops
  (ctx, near, fill, line) => {
    const rand = seeded(near ? 12 : 3)
    const count = near ? 4 : 5
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.3 + rand() * 0.4) / count) * LAYER.w
      const wide = near ? 130 + rand() * 40 : 90 + rand() * 30
      const floors = near ? 1 + Math.floor(rand() * 2) : 2 + Math.floor(rand() * 3)
      wrap(ctx, x, () => {
        let y = 0
        let w = wide
        for (let f = 0; f < floors; f++) {
          const tall = near ? 74 : 56
          paint(ctx, new Path2D(`M${-w * 0.68} ${y + 12} V${y - tall} H${w * 0.68} V${y + 12}z`), fill, line, 1.4)
          paint(ctx, new Path2D(`M${-w * 0.4} ${y} V${y - tall * 0.7} M${w * 0.4} ${y} V${y - tall * 0.7} M0 ${y} V${y - tall * 0.7} M${-w * 0.55} ${y - tall * 0.7} H${w * 0.55}`), undefined, line, 1.2)
          y -= tall
          paint(ctx, new Path2D(`M${-w * 1.1} ${y - 4} C${-w * 0.8} ${y} ${-w * 0.6} ${y - 14} ${-w * 0.4} ${y - 40} H${w * 0.4} C${w * 0.6} ${y - 14} ${w * 0.8} ${y} ${w * 1.1} ${y - 4} C${w * 0.8} ${y + 14} ${-w * 0.8} ${y + 14} ${-w * 1.1} ${y - 4}z`), fill, line, 1.8)
          y -= 36
          w *= 0.76
        }
        paint(ctx, new Path2D(`M0 ${y} v-26 M-5 ${y - 12} h10`), undefined, line, 2)
      })
    }
  },
  // Peaks and cloud
  (ctx, near, fill, line) => {
    const rand = seeded(near ? 21 : 17)
    const count = near ? 3 : 4
    for (let i = 0; i < count; i++) {
      const x = ((i + rand() * 0.5) / count) * LAYER.w
      const tall = near ? 130 + rand() * 60 : 270 + rand() * 110
      const wide = tall * (near ? 1.7 : 0.9)
      wrap(ctx, x, () => {
        paint(ctx, new Path2D(`M${-wide} 10 C${-wide * 0.5} ${-tall * 0.35} ${-wide * 0.3} ${-tall * 0.9} ${-wide * 0.06} ${-tall} L${wide * 0.05} ${-tall * 0.95} C${wide * 0.25} ${-tall * 0.7} ${wide * 0.5} ${-tall * 0.4} ${wide} 10z`), fill, line, 1.8)
        const strokes = new Path2D()
        for (let s = 0; s < 9; s++) {
          const k = 0.12 + s * 0.085
          strokes.moveTo(wide * k * 0.42, -tall * (0.98 - k))
          strokes.lineTo(wide * (k * 0.42 - 0.07), -tall * (0.98 - k) + tall * 0.13)
        }
        paint(ctx, strokes, undefined, line, 1.3)
      })
    }
    if (!near) return
    for (let i = 0; i < 3; i++) wrap(ctx, 150 + i * 340, () => at(ctx, 0, -70 - rand() * 40, 0, 1.6, () => smokePuff(ctx, 30 + i, fill, line)))
  },
  // Shrine gates
  (ctx, near, fill, line) => {
    const rand = seeded(8)
    const count = near ? 2 : 4
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.4 + rand() * 0.2) / count) * LAYER.w
      const k = near ? 1.25 : 0.72
      wrap(ctx, x, () =>
        at(ctx, 0, 0, 0, k, () => {
          paint(ctx, new Path2D('M-96 10 L-84 -230 h18 L-74 10z M96 10 L84 -230 h-18 L74 10z M-104 -186 h208 v16 h-208z'), fill, line, 1.8)
          paint(ctx, new Path2D('M-138 -252 C-70 -232 70 -232 138 -252 L132 -226 C70 -212 -70 -212 -132 -226z'), fill, line, 2)
          if (near) paint(ctx, new Path2D('M-10 -214 h20 v30 h-20z'), fill, line, 1.6)
        }),
      )
      if (near)
        wrap(ctx, x + 250, () => {
          paint(ctx, new Path2D('M-9 10 V-62 h18 V10z M-30 -62 h60 l-6 -10 h-48z M-18 -72 v-30 h36 v30z M-36 -100 C-14 -108 -8 -124 0 -132 C8 -124 14 -108 36 -100z'), fill, line, 1.8)
          paint(ctx, new Path2D('M-8 -94 h16 v14 h-16z'), undefined, line, 1.6)
        })
    }
  },
  drawField,
  harbor,
  gorge,
  pines,
  ruins,
]
/** The backdrop of the flower field, which has no turn among the others. */
export const FIELD = 4

const layerOf = (scene: number, near: boolean, fill: string, line: string) => canvasOf(LAYER.w, LAYER.h, (ctx) => scenery[scene]!(ctx, near, fill, line), 1)
const skyOf = (top: string, sky: string, horizon: string) =>
  canvasOf(8, 256, (ctx) => {
    const light = ctx.createLinearGradient(0, 0, 0, 256)
    light.addColorStop(0, top)
    light.addColorStop(0.45, sky)
    light.addColorStop(0.84, horizon)
    light.addColorStop(1, sky)
    ctx.fillStyle = light
    ctx.fillRect(0, 0, 8, 256)
  }, 1)

export const drawBackdrop = (blade: Blade, scene: number, mood: Mood): Backdrop => {
  if (scene === FIELD) {
    const { sky, horizon, ground, far, near } = fieldTones(mood)
    return {
      above: sky,
      sky: skyOf(sky, sky, horizon),
      ground,
      line: ground,
      far: layerOf(scene, false, far, mixColor(far, horizon, 0.45)),
      near: layerOf(scene, true, near, mixColor(near, ground, 0.6)),
      props: canvasOf(8, 8, () => undefined, 1),
    }
  }
  const { accent } = palettes[blade]
  const hour = hours[mood]
  // The blade's own color stays in it, under that of the place and the hour
  const tone = mixColor(tones[scene]!, accent, 0.72)
  const sky = mixColor(hour.sky, mixColor(tone, '#141519', 0.16), hour.share)
  const horizon = mixColor(hour.glow, sky, hour.glows)
  const shade = (share: number) => mixColor(mixColor(tone, PAPER, 0.5), sky, share)
  return {
    above: sky,
    sky: skyOf(mixColor(sky, '#08080b', 0.8), sky, horizon),
    ground: mixColor(shade(0.1), '#08080b', 0.7),
    line: shade(0.6),
    // Further things take on more of the light behind them
    far: layerOf(scene, false, mixColor(shade(0.1), horizon, 0.45), mixColor(shade(0.2), horizon, 0.6)),
    near: layerOf(scene, true, mixColor(shade(0.09), '#08080b', 0.8), shade(0.2)),
    props: canvasOf(PROPS.w, PROPS.h, (ctx) => drawProps(ctx, scene, mixColor(shade(0.14), '#08080b', 0.75), shade(0.36))),
  }
}

/** What waits on a ledge: a gourd that heals, a scroll for the gauge, and a crest that adds strength. */
const drawGifts = (): Record<string, HTMLCanvasElement> => ({
  'gift-heal': sprite(64, (ctx) => {
    paint(ctx, new Path2D('M-5 -22 h10 v7 C14 -13 13 -2 7 1 C20 6 18 25 0 25 C-18 25 -20 6 -7 1 C-13 -2 -14 -13 -5 -15z'), '#7fc8a4', INK, 3)
    paint(ctx, new Path2D('M-9 1 q9 5 18 0 M-8 12 q-1 6 5 8'), undefined, '#e9fff4', 2.6)
    paint(ctx, new Path2D('M0 -23 q4 -7 10 -5'), undefined, INK, 3)
  }),
  'gift-gauge': sprite(64, (ctx) => {
    paint(ctx, new Path2D('M-20 -13 H20 V13 H-20z'), '#f1dfb4', INK, 3)
    for (const x of [-20, 20]) paint(ctx, new Path2D(`M${x - 5} -18 h10 v36 h-10z`), '#8b6fc4', INK, 3)
    paint(ctx, new Path2D('M-6 7 C-15 -2 0 -14 7 -5 C11 3 0 8 -1 1'), undefined, '#6a4fa3', 3)
  }),
  'gift-might': sprite(64, (ctx) => {
    paint(ctx, new Path2D('M0 -25 C15 -12 20 2 13 14 C8 24 -8 24 -13 14 C-18 5 -9 -1 -9 -10 C-3 -8 0 -15 0 -25z'), '#ec7a4f', INK, 3)
    paint(ctx, new Path2D('M1 -7 C8 1 9 8 6 14 C2 19 -5 17 -6 11 C-6 5 0 2 1 -7z'), '#ffe0a0')
  }),
})

/** The big brushed sun behind everything, in the blade's color. */
export const drawSun = (blade: Blade) => {
  const { accent } = palettes[blade]
  const sky = mixColor(accent, '#141519', 0.09)
  return canvasOf(420, 420, (ctx) => {
    ctx.beginPath()
    ctx.arc(210, 210, 190, 0, TAU)
    ctx.fillStyle = mixColor(accent, sky, 0.26)
    ctx.fill()
    ctx.clip()
    at(ctx, 0, 0, 0, 1, () => brushed(ctx, 420, 420, mixColor(accent, sky, 0.18), 60))
  }, 1.5)
}
