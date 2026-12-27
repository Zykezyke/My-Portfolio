import type { Blade } from '../../../content/sections'
import { at, fuse, INK, lerp, paint, PAPER, place, ribbon, type Ctx } from '../../../powers/kit'
import { drawPlain, drawSheath, drawSword, outlineOf, swordLength } from './swords'

/* Every fighter is one jointed figure in ink, dressed differently. It faces right, stands on
   the origin and is about 90 tall. Angles are in degrees from straight down, forward positive. */

export type Pair = readonly [number, number]

export interface Pose {
  /** Hip height, how far it is shifted forward, and how far the back leans forward. */
  hip: number
  shift: number
  lean: number
  /** Thigh and shin of the front and back leg. */
  front: Pair
  back: Pair
  /** Upper arm and forearm of the sword arm and the other one. */
  arm: Pair
  off: Pair
  /** Direction of the weapon. */
  blade: number
  /** Where loose cloth trails when nothing moves it: 0 hangs, 1 streams back. */
  wind: number
  /** Whole body turned about its feet, for falling over. */
  turn: number
  /** Turned about its own axis: 180 faces the other way. Swings made while it changes sweep round the body. */
  spin: number
  /** Turned over in the air about the hips, forward positive. */
  flip: number
  /** 0 stands on whichever foot is lower, however the legs bend. 1 floats where `hip` puts it. */
  air: number
  /** Height of that foot above the ground. */
  lift: number
  /** How far the other hand has taken hold of the weapon too, 0 to 1. */
  both: number
  /** The head's own nod, down positive. */
  nod: number
  /** Putting the player's blade away, 0 to 1: up to a fifth the point finds the mouth of the scabbard, and from there it slides in. */
  sheath: number
  /** Which way the scabbard at the hip points, and how far it has been taken out of the belt along with the blade in it, 0 to 1. */
  saya: number
  out: number
}

export type Headgear = 'tied' | 'straw' | 'hood' | 'helm' | 'mask' | 'monk' | 'horns' | 'long'
export type Weapon = 'katana' | 'short' | 'bow' | 'spear' | 'mallet' | 'staff' | 'twin' | 'bell' | 'fan' | 'gate' | 'flag' | 'rings' | 'thread' | 'sticks' | 'none'
/** What the other hand holds. */
export type Carried = 'shield' | 'spirit' | 'drum'

export interface Look {
  robe: string
  /** Trousers and the shaded side. */
  under: string
  trim: string
  skin: string
  headgear: Headgear
  weapon: Weapon
  /** One of the six swords, drawn in place of a plain weapon. */
  sword?: Blade
  /** How far ink has taken over the blade, 0 to 3. */
  ink?: number
  /** Whose scabbard hangs at the hip while the sword is elsewhere, and the color of the cord tied around it. */
  scabbard?: Blade
  cord?: string
  steel: string
  metal: string
  /** How wide the body is drawn. */
  bulk: number
  scarf?: string
  carries?: Carried
  /** Length of the robe's loose panels. */
  hem?: number
  /** Dressed for show: the color a fine robe is lined with. Its light round the silhouette has the same color. */
  lining?: string
}

const rad = Math.PI / 180
type Point = readonly [number, number]
const from = ([x, y]: Point, angle: number, length: number): Point => [x + Math.sin(angle * rad) * length, y + Math.cos(angle * rad) * length]

const limb = (a: Point, b: Point, c: Point, w0: number, w1: number, w2: number) =>
  ribbon([a, [lerp(a[0], b[0], 0.5), lerp(a[1], b[1], 0.5)], b, [lerp(b[0], c[0], 0.5), lerp(b[1], c[1], 0.5)], c], (k) => (k < 0.5 ? lerp(w0, w1, k * 2) : lerp(w1, w2, k * 2 - 1)))

const disc = ([x, y]: Point, r: number, ry = r) => {
  const path = new Path2D()
  path.ellipse(x, y, r, ry, 0, 0, Math.PI * 2)
  return path
}

/** How far each weapon reaches from the hand. */
const lengths: Record<Weapon, number> = { katana: 68, twin: 52, short: 40, spear: 122, bow: 12, mallet: 82, staff: 88, bell: 46, fan: 50, gate: 86, flag: 124, rings: 94, thread: 94, sticks: 52, none: 6 }

const lengthOf = ({ sword, weapon }: Look) => (sword ? swordLength(sword) : lengths[weapon])

/** `size` is how much of its length shows, for one that points partly towards the viewer. */
const drawWeapon = (ctx: Ctx, look: Look, hand: Point, angle: number, size: number, shows = Infinity) => {
  // Along +x from the hand
  at(ctx, hand[0], hand[1], (90 - angle) * rad, 1, () => {
    ctx.scale(size, 1)
    if (look.sword) {
      // What is in the scabbard can't be seen
      if (shows < Infinity) {
        ctx.beginPath()
        ctx.rect(-60, -40, 60 + shows, 80)
        ctx.clip()
      }
      drawSword(ctx, look.sword, look.ink)
      return
    }
    const { steel, metal } = look
    const wood = '#6d4a2c'
    switch (look.weapon) {
      case 'katana':
      case 'twin':
      case 'short': {
        const long = look.weapon === 'short' ? 40 : look.weapon === 'twin' ? 52 : 68
        drawPlain(ctx, long, steel, metal)
        break
      }
      case 'spear':
        paint(ctx, new Path2D('M-46 -1.6 H92 V1.6 H-46z'), wood, INK, 1.2)
        paint(ctx, new Path2D('M90 -3 L122 0 L90 4 L96 0z'), steel, INK, 1.2)
        paint(ctx, new Path2D('M82 2 q-3 12 -10 14 q6 -8 4 -14z'), look.trim, INK, 0.8)
        break
      case 'bow':
        paint(ctx, new Path2D('M4 -40 C18 -26 18 26 4 40'), undefined, INK, 6)
        paint(ctx, new Path2D('M4 -40 C18 -26 18 26 4 40'), undefined, wood, 3.4)
        paint(ctx, new Path2D('M4 -40 L-3 0 L4 40'), undefined, PAPER, 0.9)
        break
      case 'mallet':
        paint(ctx, new Path2D('M-20 -3 H62 V3 H-20z'), wood, INK, 1.4)
        paint(ctx, new Path2D('M54 -25 h28 q5 25 0 50 h-28 q-4 -25 0 -50z'), '#4c4a52', INK, 2)
        paint(ctx, new Path2D('M59 -22 v44 M77 -22 v44'), undefined, metal, 2.6)
        break
      case 'staff':
        paint(ctx, new Path2D('M-50 -2 H78 V2 H-50z'), wood, INK, 1.2)
        // A paper lantern on a short cord
        at(ctx, 78, 0, (angle - 90) * rad, 1, () => {
          paint(ctx, new Path2D('M0 0 V8'), undefined, INK, 1.6)
          paint(ctx, new Path2D('M-11 9 h22 q8 15 0 30 h-22 q-8 -15 0 -30z'), '#e9b45c', INK, 1.8)
          paint(ctx, new Path2D('M-14 17 h28 M-15 24 h30 M-14 31 h28'), undefined, 'rgba(90,40,10,.6)', 1)
        })
        break
      case 'bell':
        at(ctx, 12, 0, (angle - 90) * rad, 1, () => {
          paint(ctx, new Path2D('M-26 46 C-27 10 -16 -8 0 -8 C16 -8 27 10 26 46 C10 52 -10 52 -26 46z'), '#77643c', INK, 2.4)
          paint(ctx, new Path2D('M-24 34 C-8 39 8 39 24 34 M-21 12 C-8 16 8 16 21 12 M0 14 V36'), undefined, '#c9a95e', 2)
        })
        break
      case 'fan':
        paint(ctx, new Path2D('M0 0 L44 -28 C56 -10 56 10 44 28z'), look.trim, INK, 1.8)
        paint(ctx, new Path2D('M0 0 L48 -14 M0 0 L52 0 M0 0 L48 14'), undefined, INK, 1.1)
        break
      case 'gate':
        paint(ctx, new Path2D('M-14 -4 H40 V4 H-14z'), wood, INK, 1.6)
        paint(ctx, new Path2D('M34 -34 h52 v68 h-52z'), '#4b3a31', INK, 2.4)
        paint(ctx, new Path2D('M34 -14 h52 M34 14 h52 M60 -34 v68'), undefined, metal, 3)
        break
      case 'flag':
        paint(ctx, new Path2D('M-40 -2 H112 V2 H-40z'), wood, INK, 1.4)
        paint(ctx, new Path2D('M110 -4 L124 0 L110 4z'), metal, INK, 1.2)
        // The cloth hangs from the top of the pole, whichever way that points
        paint(ctx, new Path2D('M108 2 C104 20 110 34 104 52 L92 46 L80 54 L68 46 L52 52 C58 34 50 20 54 2z'), look.trim, INK, 2)
        paint(ctx, new Path2D('M81 10 L94 27 L81 44 L68 27z M81 21 L86 27 L81 34 L76 27z'), undefined, INK, 3)
        break
      case 'rings':
        paint(ctx, new Path2D('M-48 -2 H64 V2 H-48z'), wood, INK, 1.2)
        paint(ctx, new Path2D('M62 0 C64 -20 92 -20 94 0 C92 20 64 20 62 0z'), undefined, INK, 6)
        paint(ctx, new Path2D('M62 0 C64 -20 92 -20 94 0 C92 20 64 20 62 0z'), undefined, metal, 3)
        for (const [x, y] of [[72, -17], [84, -17], [72, 17], [84, 17]] as const) paint(ctx, disc([x, y], 5), undefined, metal, 2)
        break
      case 'thread':
        paint(ctx, new Path2D('M-8 -5 H10 V5 H-8z'), wood, INK, 1.4)
        paint(ctx, new Path2D('M10 0 C26 -18 34 14 52 -4 C62 -14 70 0 80 -6'), undefined, INK, 4)
        paint(ctx, new Path2D('M10 0 C26 -18 34 14 52 -4 C62 -14 70 0 80 -6'), undefined, look.trim, 2)
        paint(ctx, new Path2D('M78 -10 L94 -8 L82 0z'), steel, INK, 1.2)
        break
      case 'sticks':
        paint(ctx, new Path2D('M-8 -3 H44 V3 H-8z'), '#c9ab78', INK, 1.4)
        paint(ctx, disc([46, 0], 6), '#c9ab78', INK, 1.4)
        break
      case 'none':
    }
  })
}

const drawCarried = (ctx: Ctx, look: Look, [x, y]: Point) => {
  switch (look.carries) {
    case 'shield':
      // Tall enough to hide behind, and as wide as a door
      at(ctx, x + 14, y + 6, 0, 1, () => {
        paint(ctx, new Path2D('M-9 -42 C2 -46 12 -44 17 -38 C21 -12 21 14 15 38 C8 43 -2 43 -9 39 C-5 12 -5 -16 -9 -42z'), '#6d5a45', INK, 2.4)
        paint(ctx, new Path2D('M-7 -24 C2 -27 12 -26 18 -21 M-6 18 C2 21 11 21 17 16'), undefined, look.metal, 3.4)
        paint(ctx, disc([6, -2], 7, 9), look.metal, INK, 1.8)
        paint(ctx, new Path2D('M-3 -38 C1 -16 1 14 -3 36'), undefined, 'rgba(8,8,11,.45)', 1.2)
      })
      break
    case 'spirit':
      at(ctx, x + 3, y - 15, 0, 1, () => {
        paint(ctx, new Path2D('M0 12 C-13 9 -13 -8 -2 -18 C-2 -10 5 -12 5 -21 C15 -10 14 9 0 12z'), '#bfe0dc', INK, 1.8)
        paint(ctx, new Path2D('M0 8 C-6 5 -5 -2 1 -6 C6 0 6 6 0 8z'), PAPER)
      })
      break
    case 'drum':
      at(ctx, x + 10, y + 8, 0.12, 1, () => {
        paint(ctx, new Path2D('M-20 -14 C-8 -20 12 -20 22 -14 V16 C12 22 -8 22 -20 16z'), '#8d2f36', INK, 2.2)
        paint(ctx, disc([1, -14], 21, 6), '#e6dcc6', INK, 2)
        paint(ctx, new Path2D('M-19 -6 L-10 14 L0 -4 L10 14 L21 -6'), undefined, look.metal, 1.8)
      })
  }
}

const drawHead = (ctx: Ctx, look: Look, [x, y]: Point, tilt: number, wide: number) => {
  at(ctx, x, y, tilt * rad, 1, () => {
    ctx.scale(wide, 1)
    const face = disc([0.5, 0], 8.6, 9.6)
    const line = INK
    const dark = look.under
    switch (look.headgear) {
      case 'long':
        // Eyes lowered, as if none of this concerned him
        paint(ctx, face, look.skin, line, 1.4)
        paint(ctx, new Path2D('M3.6 0.6 q2 1.5 4.6 0.3'), undefined, INK, 1.3)
        paint(ctx, new Path2D('M4.4 5.4 h2.4'), undefined, 'rgba(60,34,38,.7)', 0.9)
        fuse(ctx, [new Path2D('M9 -4 C10 -14 1 -16 -5 -12.5 C-12.5 -9 -11.5 3 -8 9 C-7 14 -5 17 -3.4 19 C-4 12 -3.4 5 -1.6 0 C0 -5 4 -7.5 9 -4z'), new Path2D('M4 -12 C9 -10 10.6 -4 9.4 3 C8.4 -2 6.6 -5.6 2.6 -8z')], INK, 'rgba(201,184,240,.5)', 0.6)
        paint(ctx, new Path2D('M-9.6 -9 q-3 3 -2 7'), undefined, look.metal, 2.2)
        break
      case 'tied':
        paint(ctx, face, look.skin, line, 1.4)
        fuse(ctx, [new Path2D('M8 -4 C9 -13 1 -15 -4 -12 C-12 -10 -11 2 -7 7 C-7 1 -4 -2 -1 -3 L1 -7 L3 -3 L5 -7z')], INK, 'rgba(235,231,223,.5)', 0.7)
        break
      case 'straw':
        paint(ctx, face, look.skin, line, 1.4)
        paint(ctx, new Path2D('M-21 1 C-14 -6 -5 -15 1 -18 C8 -14 16 -5 23 1 C10 5 -8 5 -21 1z'), '#b99a5c', line, 1.8)
        paint(ctx, new Path2D('M1 -17 L-10 1 M1 -17 L-1 3 M1 -17 L10 2'), undefined, 'rgba(40,24,8,.55)', 1)
        break
      case 'hood':
        paint(ctx, new Path2D('M9 -7 C4 -16 -10 -14 -12 -2 C-13 6 -12 11 -8 14 C0 14 6 12 8 9 C3 5 3 -2 9 -7z'), look.robe, line, 1.6)
        paint(ctx, new Path2D('M8 -6 C3 -2 3 5 8 8 C10 4 10 -2 8 -6z'), INK)
        paint(ctx, new Path2D('M6 0 l4 -1'), undefined, PAPER, 1.6)
        break
      case 'helm':
        paint(ctx, face, dark, line, 1.4)
        paint(ctx, new Path2D('M-14 5 C-16 -10 -7 -17 1 -17 C10 -17 14 -8 13 -2 L16 1 L-6 0 L-10 9z'), '#55525d', line, 1.8)
        paint(ctx, new Path2D('M2 -16 C0 -26 8 -31 14 -30 C9 -26 9 -20 8 -15z'), look.metal, line, 1.4)
        paint(ctx, new Path2D('M4 3 h6'), undefined, PAPER, 1.8)
        break
      case 'mask':
        paint(ctx, face, PAPER, line, 1.8)
        paint(ctx, new Path2D('M2 -3 q3 -3 6 0 M1 4 q4 4 7 0'), undefined, INK, 1.5)
        paint(ctx, new Path2D('M-9 -6 C-4 -14 6 -14 9 -7 C4 -10 -3 -10 -9 -6z'), look.trim, line, 1.2)
        break
      case 'monk':
        paint(ctx, new Path2D('M-13 14 C-15 -14 -10 -21 0 -21 C10 -21 15 -14 13 14 C4 18 -5 18 -13 14z'), '#a98a55', line, 1.8)
        paint(ctx, new Path2D('M-13 -6 h26 M-14 2 h28 M-13 9 h27'), undefined, 'rgba(40,24,8,.55)', 1.1)
        paint(ctx, new Path2D('M2 -3 h9 M2 1 h9'), undefined, INK, 1.6)
        break
      case 'horns':
        paint(ctx, disc([0, 0], 11, 12), dark, line, 1.8)
        paint(ctx, new Path2D('M-8 -8 C-16 -18 -12 -28 -6 -32 C-9 -22 -4 -14 0 -11z M4 -11 C6 -20 14 -26 21 -26 C14 -20 12 -12 9 -7z'), look.metal, line, 1.6)
        paint(ctx, new Path2D('M2 -2 l7 2 M3 6 l6 -1'), undefined, PAPER, 1.8)
    }
  })
}

/** Rows of short strokes for shade, on whatever was just clipped to. */
const hatch = (ctx: Ctx, x: number, y: number, count: number, length: number) => {
  ctx.beginPath()
  for (let i = 0; i < count; i++) {
    ctx.moveTo(x - i * 1.4, y + i * 5)
    ctx.lineTo(x + length - i * 1.4, y + i * 5 + length * 0.8)
  }
  ctx.strokeStyle = 'rgba(8,8,11,.42)'
  ctx.lineWidth = 1.1
  ctx.stroke()
}

/** Turns `[x, y]` about the point (cx, cy). */
const turned = ([x, y]: Point, cx: number, cy: number, angle: number): Point => {
  const [c, s] = [Math.cos(angle * rad), Math.sin(angle * rad)]
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]
}

/** Bends an arm so its hand reaches `to`, or as near as it gets. */
const reachFor = (root: Point, to: Point, upper: number, fore: number): { elbow: Point; hand: Point } => {
  const [dx, dy] = [to[0] - root[0], to[1] - root[1]]
  const far = Math.min(Math.hypot(dx, dy) || 1, (upper + fore) * 0.99)
  const angle = Math.atan2(dx, dy) / rad
  const open = Math.acos(Math.min(1, Math.max(-1, (upper * upper + far * far - fore * fore) / (2 * upper * far)))) / rad
  // Elbows point down and back
  const elbow = from(root, angle - open, upper)
  return { elbow, hand: from(root, angle, far) }
}

/** How far above the ground the point of a weapon with something at its end comes to rest. */
const heads: Partial<Record<Weapon, number>> = { mallet: 24, gate: 32, bell: 40, flag: 8, staff: 34, rings: 18, bow: 40 }

/** How far along `sheath` the point has found the scabbard, and how far the hand is from its mouth once the blade is home. */
const FINDS = 0.2
const MOUTH = 8

/** Points a little away, or goes in, rather than hang below the ground. */
const short = (hand: Point, tip: Point): Point => {
  if (tip[1] <= 3) return tip
  const k = Math.max(0.35, (3 - hand[1]) / (tip[1] - hand[1]))
  return [lerp(hand[0], tip[0], k), lerp(hand[1], tip[1], k)]
}
/** Lies on the ground, on the side it came down. */
const rested = (hand: Point, tip: Point, long: number, above: number): Point => {
  if (tip[1] <= -above) return tip
  const down = Math.min(long, -above - hand[1])
  return [hand[0] + (tip[0] < hand[0] - 4 ? -1 : 1) * Math.sqrt(Math.max(0, long * long - down * down)), hand[1] + down]
}

/** Where every joint is, worked out from the pose alone. */
export const skeleton = (look: Look, pose: Pose) => {
  const b = look.bulk
  const [turnX, turnZ] = [Math.cos(pose.spin * rad), Math.sin(pose.spin * rad)]
  const legs = ([thigh, shin]: Pair, side: number, hip: Point) => {
    const root: Point = [hip[0] + side * 3 * b * turnX, hip[1]]
    // Stepping round rather than turning on the spot like a sheet of paper
    const wide = lerp(1, turnX, 0.8)
    const bend = (p: Point, angle: number, long: number): Point => [p[0] + Math.sin(angle * rad) * long * wide, p[1] + Math.cos(angle * rad) * long]
    const knee = bend(root, thigh, 22)
    return { root, knee, ankle: bend(knee, shin, 17), foot: bend(knee, shin, 22), shin }
  }
  // Stands on the lower foot, or kneels
  const loose: Point = [pose.shift, 0]
  const low = Math.max(...[legs(pose.front, 1, loose), legs(pose.back, -1, loose)].flatMap(({ knee, foot }) => [foot[1], knee[1] + 7 * b]))
  const hip: Point = [pose.shift, lerp(-low, -pose.hip, pose.air) - pose.lift]
  const upright = 180 - pose.lean * turnX
  const chest = from(hip, upright, 31)
  const neck = from(chest, upright, 6)
  const head = from(chest, 180 - (pose.lean * 0.8 + pose.nod * 0.5) * turnX, 15 + b * 2)
  /** Round the body's axis: what swings sideways comes nearer, and lower, or goes away. */
  const round = ([x, y]: Point): Point => [chest[0] + (x - chest[0]) * turnX, y + (x - chest[0]) * turnZ * 0.46]
  const [upper, fore] = [15 + b, 15 + b]
  const flat = (side: number): Point => [chest[0] + side * 4 * b, chest[1] + 5]
  const armOf = ([a, f]: Pair, side: number) => {
    const root = flat(side)
    const elbow = from(root, a, upper)
    return { root, elbow, hand: from(elbow, f, fore) }
  }
  let sword = armOf(pose.arm, 1)
  const long = lengthOf(look)
  const grounded = pose.air < 0.5
  const heavy = heads[look.weapon]
  let tip = from(sword.hand, pose.blade, long)
  if (grounded && heavy !== undefined) tip = rested(sword.hand, tip, long, heavy)
  else if (grounded) tip = short(sword.hand, tip)
  let off = armOf(pose.off, -1)
  if (pose.both > 0) {
    const grip = from(sword.hand, pose.blade, -9)
    off = { root: off.root, ...reachFor(off.root, [lerp(off.hand[0], grip[0], pose.both), lerp(off.hand[1], grip[1], pose.both)], upper, fore) }
  }
  let saya: { mouth: Point; end: Point; shows: number } | null = null
  const cased = look.sword ?? look.scabbard
  if (cased) {
    const long = swordLength(cased)
    // In the belt, and level enough to clear the ground
    // The hand on the scabbard draws it back to meet the point, and brings it forward again as the blade goes home
    const drawn = pose.sheath > 0 ? Math.min(1, pose.sheath / FINDS) * Math.min(1, (1 - pose.sheath) / (1 - FINDS)) : 0
    let mouth: Point = [hip[0] + 7 - 13 * drawn, hip[1] - 6]
    let points = pose.saya - pose.lean * 0.3
    if (grounded) points = Math.min(points, -Math.acos(Math.min(1, Math.max(0, (-5 - mouth[1]) / long))) / rad)
    let shows = Infinity
    if (pose.sheath > 0) {
      const found = Math.min(1, pose.sheath / FINDS)
      const held = found * found * (3 - 2 * found) * (1 - pose.out)
      const outside = 1 - Math.max(0, (pose.sheath - FINDS) / (1 - FINDS))
      // The hand goes along the line of the scabbard, as far out as the arm allows, and the blade always points at the mouth
      const grip = from(mouth, points + 180, MOUTH + outside * long)
      const guided = reachFor(sword.root, grip, upper, fore)
      const [gx, gy] = [mouth[0] - guided.hand[0], mouth[1] - guided.hand[1]]
      const apart = Math.hypot(gx, gy)
      const inwards = apart > MOUTH + 3 ? Math.atan2(gx, gy) / rad : points
      const [free, blade] = [sword.hand, pose.blade]
      const hand: Point = [lerp(free[0], guided.hand[0], held), lerp(free[1], guided.hand[1], held)]
      sword = { root: sword.root, ...reachFor(sword.root, hand, upper, fore) }
      const turn = ((((inwards - blade) % 360) + 540) % 360) - 180
      const angle = blade + turn * held
      // It comes round towards the viewer, so what will be inside is already out of sight
      const seen = lerp(long, Math.min(long, apart), held)
      tip = from(sword.hand, angle, pose.out > 0 ? long : seen)
      if (held === 1) {
        tip = from(sword.hand, angle, long)
        shows = apart
      }
      if (pose.out > 0) {
        // The two of them are one thing now
        const along = from(sword.hand, angle, MOUTH)
        mouth = [lerp(mouth[0], along[0], pose.sheath), lerp(mouth[1], along[1], pose.sheath)]
        points = angle
        shows = MOUTH
      }
      if (held > 0) {
        const at = from(mouth, points, 5)
        off = { root: off.root, ...reachFor(off.root, [lerp(off.hand[0], at[0], held), lerp(off.hand[1], at[1], held)], upper, fore) }
      }
    }
    saya = { mouth: round(mouth), end: round(from(mouth, points, long)), shows }
  }
  const map = ({ root, elbow, hand }: typeof off) => ({ root: round(root), elbow: round(elbow), hand: round(hand) })
  return { hip, chest, neck, head, front: legs(pose.front, 1, hip), rear: legs(pose.back, -1, hip), sword: map(sword), off: map(off), tip: round(tip), saya, near: (tip[0] - chest[0]) * turnZ, turnX }
}
type Skeleton = ReturnType<typeof skeleton>

/** The same point once the whole figure has been turned over. */
export const overturned = (point: Point, pose: Pose, { hip }: Skeleton): Point => {
  const over = pose.flip ? turned(point, hip[0], hip[1] - 10, pose.flip) : point
  return pose.turn ? turned(over, 0, -8, pose.turn) : over
}

/** Where wings grow, between the shoulder blades, and how far the body leans over from there. For someone who looks right. */
export const backOf = (look: Look, pose: Pose) => {
  const joints = skeleton(look, pose)
  const { hip, chest } = joints
  // Behind the spine, on the side the back is turned to
  const behind = 5 * look.bulk * joints.turnX
  const long = Math.hypot(chest[0] - hip[0], chest[1] - hip[1]) || 1
  const [ux, uy] = [(chest[0] - hip[0]) / long, (chest[1] - hip[1]) / long]
  const [x, y] = overturned([chest[0] - ux * 4 + uy * behind, chest[1] - uy * 4 - ux * behind], pose, joints)
  const [bx, by] = overturned(hip, pose, joints)
  const [ax, ay] = overturned(chest, pose, joints)
  return { x, y, lean: Math.atan2(ax - bx, by - ay) }
}

/** The sword hand and the point of the weapon, and whether that is on the viewer's side. For the trail of a swing. */
export const edgeOf = (look: Look, pose: Pose, other = false) => {
  const joints = skeleton(look, pose)
  const hand = other ? joints.off.hand : joints.sword.hand
  const tip = other ? short(hand, from(hand, pose.blade - 60, lengthOf(look))) : joints.tip
  return { hand: overturned(hand, pose, joints), tip: overturned(tip, pose, joints), near: joints.near >= -6 }
}

/** The player's drawn sword as it is held: a point on it, from the guard at 0 to its point at 1 and so far towards its edge, with half its width there. Nothing while it is put away. */
export const bladeOf = (look: Look, pose: Pose) => {
  const joints = skeleton(look, pose)
  const { hand } = joints.sword
  const [dx, dy] = [joints.tip[0] - hand[0], joints.tip[1] - hand[1]]
  const outline = outlineOf(look.sword!, look.ink)
  const size = Math.max(0.3, Math.hypot(dx, dy) / lengthOf(look))
  const [ux, uy] = [dx / (Math.hypot(dx, dy) || 1), dy / (Math.hypot(dx, dy) || 1)]
  // What is in the scabbard can't be seen
  const shows = joints.saya?.shows ?? Infinity
  if (shows < outline(0.12).x) return null
  return (k: number, off = 0) => {
    const { x, y, half } = outline(k)
    const [along, side] = [Math.min(x, shows) * size, y + off]
    const [px, py] = overturned([hand[0] + ux * along - uy * side, hand[1] + uy * along + ux * side], pose, joints)
    return { x: px, y: py, half }
  }
}

/** What each weapon adds around its point, and behind the hand. */
const around: Partial<Record<Weapon, readonly [tip: number, butt: number]>> = { spear: [18, 50], bow: [46, 46], mallet: [34, 26], staff: [46, 54], bell: [52, 20], fan: [34, 8], gate: [44, 20], flag: [62, 46], rings: [30, 52], thread: [30, 12] }

/** A box that holds the whole figure: left, top, right and bottom. */
export const boundsOf = (look: Look, pose: Pose, cloth: Cloth): readonly [number, number, number, number] => {
  const joints = skeleton(look, pose)
  const [tip, butt] = around[look.weapon] ?? [12, 22]
  const box: [number, number, number, number] = [0, 0, 0, 0]
  const add = (point: Point, room: number) => {
    const [x, y] = overturned(point, pose, joints)
    box[0] = Math.min(box[0], x - room)
    box[1] = Math.min(box[1], y - room)
    box[2] = Math.max(box[2], x + room)
    box[3] = Math.max(box[3], y + room)
  }
  for (const point of [joints.hip, joints.chest, joints.front.knee, joints.front.foot, joints.rear.knee, joints.rear.foot, joints.sword.elbow, joints.off.elbow]) add(point, 15 * look.bulk)
  add(joints.head, look.headgear === 'horns' ? 36 : look.headgear === 'straw' ? 26 : 34)
  add(joints.sword.hand, butt)
  add(joints.off.hand, look.weapon === 'twin' ? 70 : look.carries ? 52 : 12)
  add(joints.tip, tip)
  if (joints.saya) add(joints.saya.end, 6)
  for (const { points } of all(cloth)) for (const point of points) add(point, 9)
  return box
}

/* Loose things: hair, scarf ends and the robe's panels. Each is a chain that hangs from a joint. */

interface Chain {
  points: Point[]
  /** Length of one link. */
  link: number
}
export interface Cloth {
  hair: Chain | null
  scarf: Chain[]
  front: Chain
  back: Chain
}
const hairs: Partial<Record<Headgear, readonly [count: number, link: number]>> = { tied: [4, 6.5], long: [8, 7.6], mask: [5, 6.5] }

const chain = (count: number, link: number): Chain => ({ points: Array.from({ length: count + 1 }, (): Point => [0, 0]), link })

/** Where each chain hangs from, which way it hangs when nothing moves it, and how firmly it keeps to that. */
const hangs = (look: Look, pose: Pose, joints: Skeleton) => {
  const b = look.bulk
  const { hip, head, neck, turnX } = joints
  const blown = -lerp(6, 74, pose.wind)
  const thighs = [pose.front[0], pose.back[0]].map((angle) => angle * turnX)
  const lean = pose.lean * turnX
  return {
    hair: { at: [head[0] - 7 * (turnX < 0 ? -1 : 1) * Math.max(0.4, Math.abs(turnX)), head[1] - 5] as Point, rest: blown * 0.9 - 8, firm: 0.05 },
    scarf: { at: [neck[0] - 5 * turnX, neck[1] + 1] as Point, rest: blown, firm: 0.05 },
    // The panels lie over the thighs, so they never fall behind them
    front: { at: [hip[0] + 7.5 * b, hip[1] - 4] as Point, rest: Math.max(lean * 0.2, Math.max(...thighs) * 0.62) + blown * 0.12, firm: 0.3 },
    back: { at: [hip[0] - 8 * b, hip[1] - 4] as Point, rest: Math.min(-6, Math.min(...thighs) * 0.62) + blown * 0.4, firm: 0.13 },
  }
}

/** Cloth at rest for a pose, for pictures that stand still. */
const settle = (look: Look, pose: Pose, joints: Skeleton): Cloth => {
  const hem = look.hem ?? 24
  const [count, link] = hairs[look.headgear] ?? [0, 0]
  const cloth: Cloth = { hair: count ? chain(count, link) : null, scarf: look.scarf ? [chain(6, 7.5), chain(5, 7)] : [], front: chain(3, (hem - 2) / 3), back: chain(3, hem / 3) }
  const where = hangs(look, pose, joints)
  const lay = ({ points, link: long }: Chain, { at: root, rest }: { at: Point; rest: number }, bend: number) => {
    points[0] = root
    for (let i = 1; i < points.length; i++) points[i] = from(points[i - 1]!, rest * (1 - bend * i * 0.1), long)
  }
  if (cloth.hair) lay(cloth.hair, where.hair, 1)
  cloth.scarf.forEach((one, i) => lay(one, { ...where.scarf, rest: where.scarf.rest - i * 13 }, 1))
  lay(cloth.front, where.front, 0.4)
  lay(cloth.back, where.back, 0.4)
  return cloth
}

const STEP = 1 / 60
/**
 * Loose cloth that swings behind whatever the body does. `air` is how the air streams past, in units a
 * second in the figure's own directions: forwards and down positive.
 */
export const createCloth = (look: Look) => {
  let cloth: Cloth | null = null
  let speeds = new Map<Chain, [number, number][]>()
  let clock = 0
  let owed = 0
  return {
    /** Keeps everything where it is on screen while the figure turns to face the other way. */
    mirror: () => {
      if (!cloth) return
      for (const one of all(cloth)) one.points = one.points.map(([x, y]): Point => [-x, y])
      for (const list of speeds.values()) for (const speed of list) speed[0] = -speed[0]
    },
    step: (pose: Pose, dt: number, air: Pair): Cloth => {
      const joints = skeleton(look, pose)
      if (!cloth) {
        cloth = settle(look, pose, joints)
        speeds = new Map(all(cloth).map((one) => [one, one.points.map((): [number, number] => [0, 0])]))
      }
      owed = Math.min(owed + dt, 0.1)
      const where = hangs(look, pose, joints)
      const over = -(pose.flip + pose.turn) * rad
      const [c, s] = [Math.cos(over), Math.sin(over)]
      while (owed >= STEP) {
        owed -= STEP
        clock += STEP
        // The body may be upside down, but down stays down
        const gust = air[0] - 22 - 16 * Math.sin(clock * 1.9) - 9 * Math.sin(clock * 4.7)
        const wind: Pair = [gust * c - air[1] * s, gust * s + air[1] * c]
        const swing = (one: Chain, { at: root, rest, firm }: { at: Point; rest: number; firm: number }, heavy: number) => {
          const list = speeds.get(one)!
          const { points, link } = one
          points[0] = root
          for (let i = 1; i < points.length; i++) {
            const speed = list[i]!
            const was = points[i]!
            const loose = 0.6 + 0.4 * (i / (points.length - 1))
            speed[0] += ((wind[0] - speed[0]) * 7 * loose - s * heavy) * STEP
            speed[1] += ((wind[1] - speed[1]) * 7 * loose + c * heavy) * STEP
            let [x, y]: Point = [was[0] + speed[0] * STEP, was[1] + speed[1] * STEP]
            const [px, py] = points[i - 1]!
            const [rx, ry] = from([px, py], rest, link)
            x += (rx - x) * firm
            y += (ry - y) * firm
            // Behind the back rather than across the face
            if (firm < 0.1 && x > root[0]) x -= (x - root[0]) * 0.55
            const far = Math.hypot(x - px, y - py) || 1
            const now: Point = [px + ((x - px) / far) * link, py + ((y - py) / far) * link]
            points[i] = now
            speed[0] = Math.min(900, Math.max(-900, (now[0] - was[0]) / STEP))
            speed[1] = Math.min(900, Math.max(-900, (now[1] - was[1]) / STEP))
          }
        }
        if (cloth.hair) swing(cloth.hair, where.hair, 620)
        cloth.scarf.forEach((one, i) => swing(one, where.scarf, 420 + i * 160))
        swing(cloth.front, where.front, 900)
        swing(cloth.back, where.back, 760)
      }
      // Between two steps they still hang from the body
      const follow = (one: Chain, { at: root }: { at: Point }) => {
        const [dx, dy] = [root[0] - one.points[0]![0], root[1] - one.points[0]![1]]
        if (dx || dy) one.points = one.points.map(([x, y], i): Point => [x + dx * (1 - i / one.points.length), y + dy * (1 - i / one.points.length)])
      }
      if (cloth.hair) follow(cloth.hair, where.hair)
      for (const one of cloth.scarf) follow(one, where.scarf)
      follow(cloth.front, where.front)
      follow(cloth.back, where.back)
      return cloth
    },
  }
}
const all = ({ hair, scarf, front, back }: Cloth) => [...(hair ? [hair] : []), ...scarf, front, back]

const parts = (look: Look, pose: Pose, joints: Skeleton, { front: near, back: behind }: Cloth) => {
  const b = look.bulk
  const { hip, chest } = joints
  const upright = 180 - pose.lean * joints.turnX
  const leg = ({ root, knee, ankle, foot, shin }: Skeleton['front']) => {
    // On its toes as it leaves the ground, flat once it stands
    const above = Math.min(1, Math.max(0, pose.air > 0.5 ? 1 : -foot[1] / 9))
    const point = Math.min(64, Math.max(-20, -shin - 6)) * above
    // Wide pleated trousers, narrow at the ankle
    return { cloth: limb(root, knee, ankle, 8 * b, 9.5 * b, 7.5 * b), foot: place(new Path2D('M-4 -5 h7 q7 1 8 5 h-15z'), foot[0], foot[1], point * rad, joints.turnX < -0.25 ? -1 : 1, 1) }
  }
  const arm = ({ root, elbow, hand }: Skeleton['sword']) => {
    const cuff: Point = [lerp(elbow[0], hand[0], 0.56), lerp(elbow[1], hand[1], 0.56)]
    return { sleeve: limb(root, elbow, cuff, 6.5 * b, 7 * b, 8.5 * b), hand }
  }
  const side = lerp(0.8, 1, Math.abs(joints.turnX))
  const body = ribbon([[hip[0], hip[1] + 5], hip, from(hip, upright, 14), chest, joints.neck], (k) => side * b * (k < 0.5 ? lerp(10.5, 9.5, k * 2) : lerp(9.5, 8, k * 2 - 1) + (k > 0.7 && k < 0.95 ? 3 : 0)))
  const [f, r] = [near.points, behind.points]
  const mid = (p: Point, q: Point): Point => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
  const skirt = new Path2D()
  skirt.moveTo(hip[0] + 9 * b, hip[1] - 6)
  skirt.quadraticCurveTo(...f[1]!, ...mid(f[1]!, f[2]!))
  skirt.quadraticCurveTo(...f[2]!, ...f[3]!)
  // The hem sags between the two panels
  const low = mid(f[3]!, r[3]!)
  skirt.quadraticCurveTo(low[0], low[1] + 4, ...r[3]!)
  skirt.quadraticCurveTo(...r[2]!, ...mid(r[2]!, r[1]!))
  skirt.quadraticCurveTo(...r[1]!, hip[0] - 9 * b, hip[1] - 6)
  skirt.closePath()
  return { front: leg(joints.front), rear: leg(joints.rear), sword: arm(joints.sword), off: arm(joints.off), body, skirt }
}

export const drawFigure = (ctx: Ctx, look: Look, pose: Pose, moving?: Cloth) => {
  const joints = skeleton(look, pose)
  const cloth = moving ?? settle(look, pose, joints)
  const { hip, chest, head, neck, turnX } = joints
  const { front, rear, sword, off, body, skirt } = parts(look, pose, joints, cloth)
  const lean = pose.lean * turnX
  ctx.save()
  if (pose.turn) {
    ctx.translate(0, -8)
    ctx.rotate(pose.turn * rad)
    ctx.translate(0, 8)
  }
  if (pose.flip) {
    ctx.translate(hip[0], hip[1] - 10)
    ctx.rotate(pose.flip * rad)
    ctx.translate(-hip[0], 10 - hip[1])
  }
  ctx.lineJoin = ctx.lineCap = 'round'

  // A thin pale halo round the whole silhouette, like the koi have, so dark clothes read on dark ground
  ctx.strokeStyle = look.lining ? 'rgba(201,184,240,.62)' : 'rgba(235,231,223,.5)'
  ctx.lineWidth = look.lining ? 3.6 : 5.4
  for (const path of [rear.cloth, front.cloth, rear.foot, front.foot, off.sleeve, body, skirt, sword.sleeve, disc(head, 9)]) ctx.stroke(path)

  const away = turnX < -0.1
  const { saya } = joints
  const scabbard = () => {
    const cased = look.sword ?? look.scabbard
    if (!saya || !cased) return
    const [dx, dy] = [saya.end[0] - saya.mouth[0], saya.end[1] - saya.mouth[1]]
    at(ctx, saya.mouth[0], saya.mouth[1], Math.atan2(dy, dx), 1, () => {
      ctx.scale(Math.max(0.3, Math.hypot(dx, dy) / swordLength(cased)), 1)
      drawSheath(ctx, cased, look.cord)
    })
  }
  const weapon = () => {
    // Over the blade that goes into it, under one that is out
    if (pose.sheath === 0) scabbard()
    const [dx, dy] = [joints.tip[0] - sword.hand[0], joints.tip[1] - sword.hand[1]]
    drawWeapon(ctx, look, sword.hand, Math.atan2(dx, dy) / rad, Math.max(0.3, Math.hypot(dx, dy) / lengthOf(look)), saya?.shows)
    if (pose.sheath > 0) scabbard()
    fuse(ctx, [sword.sleeve], look.robe, INK, 1.4)
    drawCuff(ctx, look, joints.sword)
    paint(ctx, disc(sword.hand, 3.8), look.skin, INK, 1.2)
  }
  const spare = () => {
    if (look.weapon === 'twin') {
      const [dx, dy] = short(off.hand, from(off.hand, pose.blade - 60, lengthOf(look))).map((v, i) => v - off.hand[i]!) as [number, number]
      drawWeapon(ctx, look, off.hand, pose.blade - 60, pose.air < 0.5 ? Math.hypot(dx, dy) / lengthOf(look) : 1)
    }
    fuse(ctx, [off.sleeve], look.under, INK, 1.4)
    drawCuff(ctx, look, joints.off)
    paint(ctx, disc(off.hand, 3.6), look.skin, INK, 1.2)
  }
  // Whichever arm is further away goes behind the body
  if (away) weapon()
  else spare()
  paint(ctx, rear.foot, INK)
  fuse(ctx, [rear.cloth], look.under, INK, 1.4)
  paint(ctx, front.foot, INK)
  fuse(ctx, [front.cloth], look.under, INK, 1.4)
  if (cloth.hair && !away) drawHair(ctx, look, cloth.hair)
  fuse(ctx, [body, skirt], look.robe, INK, 1.5)
  ctx.save()
  ctx.clip(body)
  hatch(ctx, chest[0] - 13 * look.bulk, chest[1], 8, 8 * look.bulk)
  ctx.restore()
  // A fold down the middle of the loose panels
  const [f, r] = [cloth.front.points, cloth.back.points]
  const fold = new Path2D()
  fold.moveTo(hip[0] - 1, hip[1] + 3)
  fold.quadraticCurveTo(lerp(r[2]![0], f[2]![0], 0.46), lerp(r[2]![1], f[2]![1], 0.46), lerp(r[3]![0], f[3]![0], 0.42), lerp(r[3]![1], f[3]![1], 0.42))
  paint(ctx, fold, undefined, 'rgba(8,8,11,.55)', 1.2)
  if (look.lining) drawHem(ctx, look, skirt, [r[3]!, f[3]!])
  // Sash and collar
  const [sx, sy] = from(hip, 180 - lean, 5)
  at(ctx, sx, sy, lean * rad, 1, () => {
    paint(ctx, new Path2D(`M${-10.5 * look.bulk} -4 H${10.5 * look.bulk} V3.5 H${-10.5 * look.bulk}z`), look.trim, INK, 1.2)
    // A cord over it, with its ends hanging down
    if (look.lining) paint(ctx, new Path2D(`M${-10 * look.bulk} -0.4 H${10 * look.bulk} M${5 * look.bulk} 0 q3 9 1 17 M${5 * look.bulk} 0 q-2 8 -3 13`), undefined, look.metal, 1.5)
  })
  if (!away) at(ctx, chest[0], chest[1], lean * rad, 1, () => paint(ctx, new Path2D(`M${-3 * look.bulk} -7 L${6 * look.bulk} 12 M${6 * look.bulk} -6 L${2 * look.bulk} 4`), undefined, look.trim, 2.4))
  // Never thinner than a head is
  drawHead(ctx, look, head, (pose.lean * 0.35 + pose.nod) * turnX, (away ? -1 : 1) * Math.max(0.72, Math.abs(turnX)))
  if (cloth.hair && away) drawHair(ctx, look, cloth.hair)
  if (look.scarf) {
    const tails = cloth.scarf.map(({ points }, i) => ribbon(points, (k) => (4.6 - i) * (1 - k * 0.5)))
    fuse(ctx, [...tails, ribbon([[neck[0] - 8, neck[1] + 1], neck, [neck[0] + 8, neck[1] + 1]], () => 4)], look.scarf, INK, 1.2)
  }
  if (look.carries) drawCarried(ctx, look, [off.hand[0], pose.air < 0.5 && look.carries === 'shield' ? Math.min(off.hand[1], -47) : off.hand[1]])
  if (away) spare()
  else weapon()
  // The second hand on the hilt
  if (pose.both > 0.6 && !away) paint(ctx, disc(off.hand, 3.6), look.skin, INK, 1.2)
  ctx.restore()
}

/** The lining shows along the hem, under a scatter of petals. */
const drawHem = (ctx: Ctx, look: Look, skirt: Path2D, [back, front]: readonly [Point, Point]) => {
  const on = (k: number, up: number): Point => [lerp(back[0], front[0], k), lerp(back[1], front[1], k) + 2 - up]
  const along = (up: number) => new Path2D(`M${on(-0.3, up).join(' ')} Q${on(0.5, up - 3).join(' ')} ${on(1.3, up).join(' ')}`)
  ctx.save()
  ctx.clip(skirt)
  paint(ctx, along(0), undefined, look.lining, 6)
  paint(ctx, along(5), undefined, look.metal, 1)
  for (const [k, up, turn] of [[0.12, 12, 0.4], [0.4, 10, 2.2], [0.72, 13, 1.1], [0.9, 23, 2.7], [0.24, 24, 1.8]] as const) at(ctx, ...on(k, up), turn, 1, () => paint(ctx, new Path2D('M-3 0 C-1.4 -2.4 2 -2 3.2 0 C2 1.7 -1.4 1.9 -3 0z'), look.lining))
  ctx.restore()
}
const drawCuff = (ctx: Ctx, look: Look, { elbow, hand }: { elbow: Point; hand: Point }) => {
  if (!look.lining) return
  const on = (k: number): Point => [lerp(elbow[0], hand[0], k), lerp(elbow[1], hand[1], k)]
  const [[ax, ay], [bx, by]] = [on(0.74), on(0.9)]
  const long = Math.hypot(bx - ax, by - ay) || 1
  const [nx, ny] = [(-(by - ay) / long) * 6, ((bx - ax) / long) * 6]
  paint(ctx, new Path2D(`M${bx + nx} ${by + ny} L${bx - nx} ${by - ny}`), undefined, look.lining, 2.6)
}

const drawHair = (ctx: Ctx, look: Look, { points }: Chain) => {
  const thick = look.headgear === 'long' ? 5.8 : look.headgear === 'mask' ? 4.4 : 3.8
  // Full in the middle, and ending in a point
  fuse(ctx, [ribbon(points, (k) => Math.max(0.5, thick * Math.sin(0.55 + k * 2.55)))], INK, 'rgba(235,231,223,.5)', 0.7)
}

const pairs = ['front', 'back', 'arm', 'off'] as const
const numbers = ['hip', 'shift', 'lean', 'blade', 'wind', 'turn', 'spin', 'flip', 'air', 'lift', 'both', 'nod', 'sheath', 'saya', 'out'] as const
/** Every number of two poses put together, one by one. */
export const combine = (a: Pose, b: Pose, how: (a: number, b: number, angle: boolean, key: keyof Pose) => number): Pose => {
  const pose = {} as { -readonly [K in keyof Pose]: Pose[K] }
  for (const key of pairs) pose[key] = [how(a[key][0], b[key][0], true, key), how(a[key][1], b[key][1], true, key)]
  for (const key of numbers) pose[key] = how(a[key], b[key], key === 'blade' || key === 'saya' || key === 'spin' || key === 'flip', key)
  return pose
}
export const blend = (a: Pose, b: Pose, k: number): Pose => (k <= 0 ? a : k === 1 ? b : combine(a, b, (x, y) => lerp(x, y, k)))

/* Things that stand on the field and have to be broken. Like the fighters they rest on the origin. */

const post = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-14 0 L-9 -8 H9 L14 0z M-4 -8 V-58 H4 V-8z'), '#5d5146', INK, 2)
  paint(ctx, new Path2D('M-20 -58 h40 l-5 7 h-30z M-24 -92 C-10 -96 -6 -104 0 -108 C6 -104 10 -96 24 -92z'), '#6d5f52', INK, 2)
  paint(ctx, new Path2D('M-15 -91 h30 l3 33 h-36z'), '#e9b45c', INK, 2.2)
  paint(ctx, new Path2D('M0 -91 V-58 M-16 -75 h32'), undefined, 'rgba(70,30,5,.7)', 1.8)
}
const gong = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-34 0 L-30 -92 h7 L-25 0z M34 0 L30 -92 h-7 L25 0z M-42 -96 C-14 -90 14 -90 42 -96 L40 -86 C14 -81 -14 -81 -40 -86z'), '#5d4334', INK, 2)
  paint(ctx, new Path2D('M-12 -86 V-68 M12 -86 V-68'), undefined, PAPER, 1.6)
  paint(ctx, disc([0, -46], 25), '#a98237', INK, 2.6)
  paint(ctx, disc([0, -46], 17), undefined, 'rgba(60,36,8,.7)', 1.8)
  paint(ctx, disc([0, -46], 7), '#e0bd6a', INK, 1.4)
}
const pillar = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-22 0 L-19 -80 L-10 -96 L4 -92 L17 -98 L21 -76 L19 -40 L24 0z'), '#6f6a72', INK, 2.6)
  paint(ctx, new Path2D('M-20 -62 C-6 -56 8 -56 20 -62 L20 -52 C8 -46 -6 -46 -20 -52z'), '#d8d0bf', INK, 1.6)
  // Paper charms on the rope
  paint(ctx, new Path2D('M-12 -50 l6 6 l-6 6 l6 7 M4 -48 l6 6 l-6 6 l6 7'), undefined, PAPER, 3)
  paint(ctx, new Path2D('M-10 -30 L-4 -12 M8 -34 L4 -20 L10 -6 M-8 -88 L-4 -72'), undefined, 'rgba(8,8,11,.6)', 1.8)
}
const thorn = (ctx: Ctx) => {
  const stems = [ribbon([[-14, 0], [-22, -30], [-6, -58], [-16, -92]], (k) => 9 * (1 - k * 0.75)), ribbon([[12, 0], [24, -26], [6, -54], [20, -84]], (k) => 8 * (1 - k * 0.75)), ribbon([[0, 0], [-6, -34], [10, -66], [0, -112]], (k) => 10 * (1 - k * 0.8))]
  ctx.strokeStyle = 'rgba(176,150,230,.75)'
  ctx.lineWidth = 5
  for (const stem of stems) ctx.stroke(stem)
  fuse(ctx, [...stems, new Path2D('M-20 -28 l-14 -8 l10 14z M-10 -58 l-16 -4 l14 12z M20 -30 l16 -8 l-12 16z M12 -58 l16 -2 l-13 11z M2 -74 l15 -10 l-8 17z M-3 -40 l-14 -12 l12 19z')], INK, 'rgba(235,231,223,.55)', 1)
  for (const [x, y, r] of [[-17, -92, 8], [20, -84, 7], [0, -112, 9]] as const) {
    paint(ctx, disc([x, y], r), '#b096e6', INK, 1.8)
    paint(ctx, disc([x, y], r * 0.4), '#e6cc66')
  }
}
export const things = { post, gong, pillar, thorn }
