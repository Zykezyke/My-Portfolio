import type { GameObjects, Scene } from 'phaser'
import { at, blob, clamp, INK, lerp, paint, PAPER, ribbon, seeded, sprite, TAU, type Ctx } from '../../../powers/kit'
import { canvasOf, mixColor } from './art'

/* The empty level before The Peerless One: a quiet garden of pale flowers with a few butterflies and bees,
   where those who came before him lie. His own level goes on in the same garden, which dries up as he
   arrives. Only the red flowers around the fallen keep their color. */

/** In front of the fighters. */
const FRONT = 12.6
const TILE = { w: 1024, h: 130 } as const
/** The strip in front goes on this far down, so its foot is never in view, whatever shape the screen has. */
const FOOT = 260
/** And the one behind reaches down to it. */
const LAWN = 50
/** Left out at the top of a strip. Its picture repeats downwards too, so its first row would be drawn with some of its
    last: a thin line across the whole garden. */
const TRIM = 2
/** Few colors, all of them pale. The only strong one is kept for where somebody lies. */
const petals = ['#f1ebdd', '#f1ebdd', '#e6c6cd', '#cdc2e2'] as const
const LINE = 'rgba(24,30,34,.5)'
const green = { back: '#48654f', lawn: '#364e40', front: '#2b4035', deep: '#1a2823' } as const
const withered = { back: '#3a3843', lawn: '#2b2933', front: '#24232b', deep: '#17161c' } as const

type Bloom = 'open' | 'cup' | 'bell'
/** One flower, rooted at (x, foot). A tired one hangs its head. */
const flower = (ctx: Ctx, x: number, foot: number, tall: number, bend: number, kind: Bloom, color: string, stem: string, size: number, tired = false) => {
  const [tx, ty] = [x + bend, foot - tall]
  paint(ctx, new Path2D(`M${x} ${foot} Q${x + bend * 0.1} ${foot - tall * 0.65} ${tx} ${ty}`), undefined, stem, 2)
  if (kind === 'bell' || tired) {
    // On a stem that curls over
    const way = bend < 0 ? -1 : 1
    paint(ctx, new Path2D(`M${tx} ${ty} q${way * 3} -9 ${way * 9} -4`), undefined, stem, 1.8)
    at(ctx, tx + way * 9, ty - 4, way * -0.12, size, () => paint(ctx, new Path2D('M0 -2 C6 -1 8 6 9 13 C6 11 4 12 3 15 C1 12 -1 12 -3 15 C-4 12 -6 11 -9 13 C-8 6 -6 -1 0 -2z'), color, LINE, 1))
    return
  }
  at(ctx, tx, ty, bend * 0.015, size, () => {
    if (kind === 'open') {
      for (let i = 0; i < 5; i++) at(ctx, 0, 0, (i / 5) * TAU + 0.3, 1, () => paint(ctx, new Path2D('M0 0 C-9 -5 -8 -15 0 -16 C8 -15 9 -5 0 0z'), color, LINE, 1))
      paint(ctx, blob([[-3.4, 0], [0, -3.4], [3.4, 0], [0, 3.4]]), '#d9b868')
    } else {
      paint(ctx, new Path2D('M0 3 C-9 2 -11 -8 -8 -17 C-5 -15 -3 -14 0 -19 C3 -14 5 -15 8 -17 C11 -8 9 2 0 3z'), color, LINE, 1)
      paint(ctx, new Path2D('M0 1 C-4 -4 -4 -10 0 -15 C4 -10 4 -4 0 1z'), 'rgba(255,255,255,.3)')
    }
  })
}

/** Grass as one soft shape, without a line inside it: `high` is how far its longest blades stand out. */
const turf = (ctx: Ctx, foot: number, high: number, count: number, seed: number, fill: string | CanvasGradient, down: number) => {
  const rand = seeded(seed)
  const path = new Path2D()
  // Rises and falls, and meets itself at the edges
  const rise = (x: number) => 3 * Math.sin((x / TILE.w) * TAU * 2 + seed) + 2 * Math.sin((x / TILE.w) * TAU * 5)
  path.moveTo(-40, foot + down)
  for (let x = -40; x <= TILE.w + 40; x += 16) path.lineTo(x, foot + rise(x))
  path.lineTo(TILE.w + 40, foot + down)
  path.closePath()
  for (let i = 0; i < count; i++) {
    const x = ((i + rand() * 0.9) / count) * TILE.w
    const [tall, bend] = [high * (0.35 + 0.65 * rand()), (rand() - 0.5) * high * 0.9]
    for (const lap of [-TILE.w, 0, TILE.w]) {
      const at = x + lap
      if (at < -40 || at > TILE.w + 40) continue
      const y = foot + rise(at) + 4
      path.addPath(new Path2D(`M${at - 4} ${y} Q${at - 1} ${y - tall * 0.6} ${at + bend} ${y - tall} Q${at + 3} ${y - tall * 0.5} ${at + 4} ${y}z`))
    }
  }
  ctx.fillStyle = fill
  ctx.fill(path)
}

/** Flowers stand in drifts, with nothing but grass between them. */
const drifts = (rand: () => number, places: readonly (readonly [middle: number, wide: number, count: number])[]) =>
  places.flatMap(([middle, wide, count]) => {
    const [tone, kind] = [petals[Math.floor(rand() * petals.length)]!, (['open', 'cup', 'bell'] as const)[Math.floor(rand() * 3)]!]
    return Array.from({ length: count }, (_, i) => ({ x: middle + ((i + rand() * 0.8) / count - 0.5) * wide, tone, kind, rise: rand(), bend: (rand() - 0.5) * 16, size: 0.62 + rand() * 0.26 }))
  })

/** A strip of the garden that repeats sideways. Dried up, it has lost its color and hangs its heads. */
const blooms = (dry: boolean, near: boolean) =>
  canvasOf(TILE.w, TILE.h + (near ? FOOT : LAWN), (ctx) => {
    const rand = seeded(near ? 31 : 18)
    const tones = dry ? withered : green
    const plant = (list: ReturnType<typeof drifts>, foot: number, low: number, high: number, dim: number, stem: string) => {
      for (const { x, tone, kind, rise, bend, size } of list)
        for (const lap of [-TILE.w, 0, TILE.w]) {
          if (x + lap < -60 || x + lap > TILE.w + 60) continue
          const color = mixColor(dry ? mixColor(tone, '#5b5663', 0.25) : tone, near ? tones.deep : tones.back, dim)
          flower(ctx, x + lap, foot, (low + rise * (high - low)) * (dry ? 0.78 : 1), dry ? bend * 1.6 : bend, kind, color, stem, size, dry)
        }
    }
    if (!near) {
      turf(ctx, TILE.h - 14, 26, 90, 5, tones.back, 40)
      plant(drifts(rand, [[130, 150, 7], [420, 90, 4], [640, 170, 8], [905, 100, 5]]), TILE.h - 4, 30, 62, 0.94, mixColor(tones.back, '#141a1a', 0.72))
      turf(ctx, TILE.h - 5, 14, 110, 9, tones.lawn, 80)
      return
    }
    // Each fold of the ground is closer to the eye, and darker
    for (const [i, [foot, places]] of ([[TILE.h, [[250, 80, 3], [780, 110, 4]]], [TILE.h + 62, [[540, 120, 3]]], [TILE.h + 132, [[120, 90, 2], [860, 90, 2]]]] as const).entries()) {
      const fill = mixColor(tones.front, tones.deep, 1 - i * 0.42)
      plant(drifts(rand, places), foot + 8, 18, 32, 0.74 - i * 0.14, mixColor(fill, '#101514', 0.8))
      const shade = ctx.createLinearGradient(0, foot - 20, 0, foot + 80)
      shade.addColorStop(0, fill)
      shade.addColorStop(1, mixColor(fill, tones.deep, 0.35))
      turf(ctx, foot, 22 + i * 8, 80 - i * 14, 21 + i * 4, shade, FOOT)
    }
  }, 1.5)

/** Seen from the side with both wings up; squeezing the picture beats them. */
const flutter = (color: string) => (ctx: Ctx) => {
  for (const s of [-1, 1]) {
    ctx.save()
    ctx.scale(s, 1)
    paint(ctx, new Path2D('M1 -1 C4 -16 18 -20 22 -14 C24 -6 12 1 2 2z M1 3 C10 3 16 8 14 13 C9 17 3 11 1 5z'), color, INK, 1.2)
    paint(ctx, new Path2D('M5 -4 L17 -13 M6 -1 L18 -7 M5 5 L11 11'), undefined, 'rgba(8,8,11,.25)', 1)
    ctx.restore()
  }
  paint(ctx, new Path2D('M0 -6 V9 M0 -6 l-4 -7 M0 -6 l4 -7'), undefined, INK, 2)
}
const bee = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-1 -5 C-10 -18 2 -20 3 -6z M2 -5 C2 -18 13 -16 6 -5z'), 'rgba(235,231,223,.75)', INK, 1.1)
  paint(ctx, new Path2D('M-12 0 C-10 -8 8 -9 12 0 C8 8 -10 8 -12 0z'), '#e2b13f', INK, 1.6)
  paint(ctx, new Path2D('M-5 -5.4 V5.4 M1 -6 V6'), undefined, INK, 3)
  paint(ctx, new Path2D('M11 -2 l4 -5'), undefined, INK, 1.4)
}
/* Those who came before him. They lie as if they had fallen asleep, unhurt, and the red flowers
   that grow nowhere else in the garden stand around every one of them. */
const FALLEN = { w: 210, h: 110, foot: 98 } as const
type Point = readonly [number, number]
const SKIN = '#c3b8a8'
const HAIR = '#1b1a20'
const EDGE = 'rgba(18,20,26,.75)'
/** A sleeve or a leg: thick where it begins. */
const sleeve = (ctx: Ctx, points: readonly Point[], from: number, to: number, fill: string) => paint(ctx, ribbon(points, (k) => lerp(from, to, k)), fill, EDGE, 1.2)
const spot = (x: number, y: number, r: number, ry = r) => {
  const path = new Path2D()
  path.ellipse(x, y, r, ry, 0, 0, TAU)
  return path
}
const steel = (ctx: Ctx, x: number, y: number, turn: number, long: number) =>
  at(ctx, x, y, turn, 1, () => {
    paint(ctx, new Path2D(`M0 -1.6 Q${long * 0.6} -3 ${long} 2 Q${long * 0.6} 1 0 1.6z`), '#c4c9cc', EDGE, 0.9)
    paint(ctx, new Path2D('M-17 -2 H0 V2 H-17z'), '#2b2932', EDGE, 0.8)
    paint(ctx, spot(1, 0, 1.6, 4.6), '#a08a52', EDGE, 0.8)
  })

const sleepers: ((ctx: Ctx) => void)[] = [
  // On their back, one knee up, the hat over their face
  (ctx) => {
    const robe = '#6c7689'
    sleeve(ctx, [[8, -9], [30, -9], [58, -5]], 7, 4.5, '#4b5261')
    sleeve(ctx, [[6, -10], [24, -31], [34, -5]], 8, 5, '#565e6f')
    paint(ctx, new Path2D('M-44 -3 C-46 -13 -36 -19 -22 -18 C-8 -19 6 -19 13 -13 C16 -7 14 -1 9 0 H-38z'), robe, EDGE, 1.3)
    paint(ctx, new Path2D('M-1 -18 C3 -12 3 -5 0 0 L7 0 C10 -6 10 -12 7 -17z'), '#3c414e')
    sleeve(ctx, [[-30, -13], [-16, -20], [-4, -15]], 5.4, 4.4, '#7b8599')
    paint(ctx, spot(-1, -14.5, 3.2), SKIN, EDGE, 1)
    paint(ctx, spot(-54, -8, 8.5, 8), SKIN, EDGE, 1.2)
    at(ctx, -54, -13, -0.3, 1, () => paint(ctx, new Path2D('M-20 3 C-12 -3 -5 -11 0 -14 C6 -11 13 -3 20 3 C10 7 -10 7 -20 3z'), '#a98f5e', EDGE, 1.3))
  },
  // Face down, an arm stretched out towards a sword that stands in the ground
  (ctx) => {
    steel(ctx, -92, -42, 1.42, 46)
    sleeve(ctx, [[4, -7], [30, -9], [62, -3]], 7.5, 4, '#574a4c')
    sleeve(ctx, [[2, -5], [28, -4], [54, -1]], 7, 4, '#66575a')
    paint(ctx, new Path2D('M-38 -1 C-42 -10 -32 -16 -18 -16 C-4 -17 10 -15 12 -8 C13 -3 10 0 6 0z'), '#8a7274', EDGE, 1.3)
    paint(ctx, new Path2D('M-4 -16.5 C0 -11 0 -5 -2 0 L4 0 C7 -5 7 -11 4 -16z'), '#4c3f42')
    paint(ctx, spot(-46, -7, 8.4, 7.6), SKIN, EDGE, 1.2)
    paint(ctx, new Path2D('M-39 -2 C-36 -13 -46 -17 -53 -12 C-57 -8 -55 -3 -52 -1 C-49 -6 -44 -5 -39 -2z M-41 -13 q8 -5 13 0 q-5 5 -12 3z'), HAIR)
    sleeve(ctx, [[-32, -8], [-50, -3], [-66, -2]], 5.4, 3.8, '#9a8082')
    paint(ctx, spot(-70, -2, 3.6, 2.6), SKIN, EDGE, 1)
  },
  // Sitting against a spear, head on their chest
  (ctx) => {
    paint(ctx, new Path2D('M-21 4 L-9 -92 h3 L-17 4z'), '#6b5743', EDGE, 1)
    paint(ctx, new Path2D('M-9 -91 L-5 -108 L-3 -90z'), '#c4c9cc', EDGE, 1)
    paint(ctx, new Path2D('M-9 -84 q14 3 22 -2 q-6 9 -22 9z'), '#8c4a47', EDGE, 0.9)
    sleeve(ctx, [[-2, -7], [26, -10], [54, -4]], 8, 4.6, '#4d5a4d')
    sleeve(ctx, [[-2, -8], [18, -26], [34, -3]], 8, 5, '#59685a')
    paint(ctx, new Path2D('M-20 0 C-23 -18 -18 -38 -6 -42 C6 -40 11 -22 10 -4 L6 0z'), '#71806f', EDGE, 1.3)
    sleeve(ctx, [[-4, -34], [-4, -20], [10, -11]], 5.6, 4.4, '#7f8e7c')
    paint(ctx, spot(13, -9, 3.2), SKIN, EDGE, 1)
    paint(ctx, spot(4, -46, 8, 8.6), SKIN, EDGE, 1.2)
    paint(ctx, new Path2D('M11 -44 C11 -54 2 -58 -4 -53 C-9 -48 -7 -40 -3 -37 C-2 -43 0 -47 4 -49 C7 -48 9 -46 11 -44z M-5 -53 q-8 -6 -10 1 q3 5 9 3z'), HAIR)
  },
  // On their side, knees drawn up, a hand under the cheek
  (ctx) => {
    sleeve(ctx, [[4, -9], [28, -14], [20, -1]], 8.4, 4.6, '#5a4f66')
    sleeve(ctx, [[2, -7], [32, -8], [10, 0]], 8, 4.4, '#685c75')
    paint(ctx, new Path2D('M-36 -1 C-41 -12 -30 -21 -14 -20 C2 -21 13 -16 13 -7 C12 -2 9 0 5 0z'), '#857796', EDGE, 1.3)
    paint(ctx, new Path2D('M-3 -20.4 C1 -13 1 -6 -1 0 L5 0 C9 -7 9 -14 5 -19z'), '#d0c4a6')
    paint(ctx, spot(-45, -8, 8.4, 8), SKIN, EDGE, 1.2)
    paint(ctx, new Path2D('M-37 -10 C-38 -19 -51 -20 -54 -10 C-56 -4 -66 -4 -72 0 C-62 3 -52 2 -48 -4 C-48 -9 -43 -12 -37 -10z'), HAIR)
    sleeve(ctx, [[-26, -9], [-36, -2], [-46, -1]], 5.2, 3.8, '#9486a5')
  },
]

/** A red flower of thin petals curling back, on a bare stem. Rooted at the origin. */
const red = (ctx: Ctx, x: number, tall: number, bend: number, size: number) => {
  paint(ctx, new Path2D(`M${x} ${FALLEN.foot + 4} Q${x} ${FALLEN.foot - tall * 0.6} ${x + bend} ${FALLEN.foot - tall}`), undefined, '#39513f', 2)
  at(ctx, x + bend, FALLEN.foot - tall, bend * 0.02, size, () => {
    const strands = new Path2D()
    for (let i = 0; i < 6; i++) {
      const way = i / 2.5 - 1
      strands.addPath(new Path2D(`M0 0 C${way * 9} -14 ${way * 22} -21 ${way * 27} -15`))
    }
    paint(ctx, strands, undefined, '#a8383d', 1)
    for (let i = 0; i < 7; i++) {
      const way = i / 3 - 1
      const high = 19 - Math.abs(way) * 6
      paint(ctx, new Path2D(`M-1.6 0 C${way * 8 - 2} ${-high} ${way * 19} ${-high - 2} ${way * 20} ${-high * 0.42} C${way * 14} ${-high * 0.86} ${way * 8 + 1.5} ${-high * 0.6} 1.6 0z`), i % 2 ? '#cf4a4a' : '#b53a41')
    }
  })
}
const reds = (seed: number, count: number, low: number, high: number) =>
  canvasOf(FALLEN.w, FALLEN.h, (ctx) => {
    const rand = seeded(seed)
    for (let i = 0; i < count; i++) red(ctx, 26 + ((i + rand() * 0.7) / count) * (FALLEN.w - 52), low + rand() * (high - low), (rand() - 0.5) * 12, 0.62 + rand() * 0.24)
  })

export const drawMeadow = (): Record<string, HTMLCanvasElement> => ({
  'md-back': blooms(false, false),
  'md-front': blooms(false, true),
  'md-back-dry': blooms(true, false),
  'md-front-dry': blooms(true, true),
  'md-flutter0': sprite(56, flutter('#cdc2e2')),
  'md-flutter1': sprite(56, flutter('#e6c6cd')),
  'md-flutter2': sprite(56, flutter(PAPER)),
  'md-bee': sprite(44, bee),
  ...Object.fromEntries(sleepers.map((draw, i) => [`md-fallen${i}`, canvasOf(FALLEN.w, FALLEN.h, (ctx) => at(ctx, FALLEN.w / 2 + 8, FALLEN.foot, 0, 1, () => draw(ctx)))])),
  ...Object.fromEntries([3, 14, 27].flatMap((seed, i) => [[`md-red-behind${i}`, reds(seed, 4 + i, 30, 64)], [`md-red-before${i}`, reds(seed + 5, 2, 12, 24)]])),
})
export const meadowDetail = (key: string) => (/md-(back|front)/.test(key) ? 1.5 : 2)

interface Creature {
  image: GameObjects.Image
  kind: 'flutter' | 'bee' | 'rest'
  /** Where it belongs, and a number of its own that sets it apart from the others. */
  home: number
  high: number
  own: number
  /** Startled by the player: how far it has got away, 0 to 1. */
  away: number
}

/** The field as it is shown. `alive` puts the animals in it. */
export const createMeadow = (scene: Scene, wide: number, alive: boolean) => {
  const strip = (key: string, depth: number) => scene.add.tileSprite(0, 6, 100, TILE.h, key).setOrigin(0.5, 1).setDepth(depth).setTileScale(1 / 1.5)
  const strips = [strip('md-back', 3.4), strip('md-back-dry', 3.41).setAlpha(0), strip('md-front', FRONT), strip('md-front-dry', FRONT + 0.01).setAlpha(0)]
  for (const [i, tile] of strips.entries()) tile.setY(i < 2 ? 6 + LAWN : 34 + FOOT)
  const creatures: Creature[] = []
  // None where the player starts, and closer together the nearer he is
  const count = Math.floor((wide - 620) / 330)
  const fallen = Array.from({ length: count }, (_, i) => {
    const x = 600 + (wide - 780) * (i / Math.max(1, count - 1)) ** 0.8
    const way = i % 2 ? -1 : 1
    const put = (key: string, depth: number, y: number) => scene.add.image(x, y, key).setOrigin(0.5, FALLEN.foot / FALLEN.h).setDepth(depth).setScale((way * 1.2) / 2, 1.2 / 2)
    return { x, body: put(`md-fallen${i % sleepers.length}`, 5.5, 5), flowers: [put(`md-red-behind${i % 3}`, 5.4, -1), put(`md-red-before${i % 3}`, 5.6, 9)] }
  })
  const add = (kind: Creature['kind'], count: number) => {
    for (let i = 0; i < count; i++) {
      const own = ((i * 37 + kind.length * 11) % 101) / 101
      const key = kind === 'flutter' ? `md-flutter${i % 3}` : `md-${kind}`
      const image = scene.add.image(0, 0, key).setDepth(i % 2 ? 12.2 : 8)
      creatures.push({ image, kind, home: ((i + 0.3 + own * 0.5) / count) * wide, high: 50 + own * 130, own, away: 0 })
    }
  }
  if (alive) {
    add('flutter', 8)
    add('bee', 5)
    // One has settled on each of the fallen
    for (const [i, { x }] of fallen.entries()) creatures.push({ image: scene.add.image(0, 0, `md-flutter${(i * 2) % 3}`).setDepth(5.7), kind: 'rest', home: x + (i % 2 ? 18 : -18), high: 27, own: ((i * 37) % 11) / 11, away: 0 })
  }
  return {
    /** `dry` is how far the flowers have withered, 0 to 1. */
    update: (clock: number, dt: number, view: { x: number; w: number }, playerX: number, dry: number, still: boolean) => {
      for (const [i, tile] of strips.entries()) {
        // The strip in front passes a little faster than the ground
        const speed = i < 2 ? 1 : 1.12
        tile.setPosition(view.x, tile.y).setSize(view.w + 8, TILE.h + (i < 2 ? LAWN : FOOT) - TRIM).setTilePosition((view.x * speed - view.w / 2) * 1.5, TRIM * 1.5)
        tile.setAlpha(i % 2 ? dry : 1 - dry).setVisible(i % 2 ? dry > 0 : dry < 1)
      }
      const time = still ? 0 : clock
      for (const { body } of fallen) body.setTint(dry > 0.5 ? 0x9a92a4 : 0xffffff)
      for (const c of creatures) {
        const t = time + c.own * 40
        const near = Math.abs(c.home - playerX) < 130
        c.away = clamp(c.away + (near ? dt * 1.4 : -dt * 0.12))
        const seen = Math.abs(c.home - view.x) < view.w / 2 + 420
        c.image.setVisible(seen)
        if (!seen) continue
        if (c.kind === 'rest') {
          // Opens and closes its wings, slowly, until someone comes too close
          const beat = still ? 0.8 : lerp(0.5 + 0.4 * Math.sin(t * 1.4), 0.25 + 0.75 * Math.abs(Math.sin(t * 13)), Math.min(1, c.away * 4))
          c.image.setPosition(c.home + Math.sin(c.away * 7 + c.own * 6) * 46 * c.away, -c.high - c.away * 120).setScale(0.36 * beat, 0.36).setRotation(0.35 * (1 - c.away))
        } else if (c.kind === 'flutter') {
          const x = c.home + Math.sin(t * 0.7) * 70 + Math.sin(t * 1.9) * 24 + (c.own - 0.5) * 500 * c.away
          const y = -c.high - Math.sin(t * 2.3) * 22 - c.away * 210
          const beat = still ? 1 : 0.25 + 0.75 * Math.abs(Math.sin(t * lerp(9, 17, c.away)))
          c.image.setPosition(x, y).setScale(0.4 * beat * (0.8 + c.own * 0.5), 0.4 * (0.8 + c.own * 0.5)).setRotation(Math.sin(t * 1.3) * 0.4)
        } else {
          // From flower to flower: a while at one, then a quick line to the next
          const leg = Math.floor(t / 1.6)
          const spot = (n: number) => c.home + (((n * 61 + c.own * 97) % 100) / 100 - 0.5) * 240
          const k = clamp(((t / 1.6) % 1) * 3 - 1.6)
          const x = lerp(spot(leg), spot(leg + 1), k * k * (3 - 2 * k))
          c.image.setPosition(x + Math.sin(t * 17) * 2, -34 - c.own * 44 - Math.sin(k * Math.PI) * 34 + Math.sin(t * 23) * 1.6).setScale(0.26).setFlipX(spot(leg + 1) < spot(leg))
        }
      }
    },
    destroy: () => {
      for (const tile of strips) tile.destroy()
      for (const image of [...fallen.flatMap(({ body, flowers }) => [body, ...flowers]), ...creatures.map((c) => c.image)]) image.destroy()
    },
  }
}
export type Meadow = ReturnType<typeof createMeadow>
