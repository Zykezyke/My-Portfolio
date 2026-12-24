import { at, fuse, INK, lerp, paint, PAPER, place, ribbon, type Ctx } from '../../../powers/kit'

/* Every fighter is one jointed figure in ink, dressed differently. It faces right, stands on
   the origin and is about 90 tall. Angles are in degrees from straight down, forward positive. */

type Pair = readonly [number, number]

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
  /** Where loose cloth trails: 0 hangs, 1 streams back. */
  wind: number
  /** Whole body turned, for falling over. */
  turn?: number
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
  steel: string
  metal: string
  /** How wide the body is drawn. */
  bulk: number
  scarf?: string
  carries?: Carried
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

const drawWeapon = (ctx: Ctx, look: Look, hand: Point, angle: number) => {
  // Along +x from the hand
  at(ctx, hand[0], hand[1], (90 - angle) * rad, 1, () => {
    const { steel, metal } = look
    const wood = '#6d4a2c'
    switch (look.weapon) {
      case 'katana':
      case 'twin':
      case 'short': {
        const long = look.weapon === 'short' ? 40 : look.weapon === 'twin' ? 52 : 68
        paint(ctx, new Path2D(`M6 -2.6 C${long * 0.5} -5 ${long * 0.85} -5 ${long} -9 C${long * 0.92} -1 ${long * 0.5} 2.4 6 2.6z`), steel, INK, 1.4)
        paint(ctx, new Path2D(`M10 0.6 C${long * 0.5} -1.2 ${long * 0.8} -2 ${long * 0.95} -6`), undefined, 'rgba(255,255,255,.75)', 1)
        paint(ctx, new Path2D('M-15 -2.4 H5 V2.4 H-15z'), INK, 'rgba(235,231,223,.35)', 0.8)
        paint(ctx, new Path2D('M4 -6 h3.4 v12 h-3.4z'), metal, INK, 1)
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

const drawHead = (ctx: Ctx, look: Look, head: Point, wind: number, lean: number) => {
  const [x, y] = head
  at(ctx, x, y, lean * 0.35 * rad, 1, () => {
    const face = disc([0.5, 0], 8.6, 9.6)
    const line = INK
    const trail = lerp(4, 20, wind)
    const dark = look.under
    switch (look.headgear) {
      case 'tied':
      case 'long': {
        const long = look.headgear === 'long'
        const tail = long
          ? new Path2D(`M-3 -8 C-16 -8 ${-14 - trail} 6 ${-12 - trail * 1.5} 34 C-10 26 -4 16 -2 4z`)
          : new Path2D(`M-6 -8 C${-12 - trail * 0.4} -16 ${-12 - trail} -8 ${-14 - trail} 2 C${-10 - trail * 0.5} -2 -9 0 -6 -2z`)
        fuse(ctx, [tail], INK, 'rgba(235,231,223,.5)', 0.7)
        paint(ctx, face, look.skin, line, 1.4)
        fuse(ctx, [new Path2D('M8 -4 C9 -13 1 -15 -4 -12 C-12 -10 -11 2 -7 7 C-7 1 -4 -2 -1 -3 L1 -7 L3 -3 L5 -7z')], INK, 'rgba(235,231,223,.5)', 0.7)
        break
      }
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
        paint(ctx, new Path2D(`M-4 -10 C-16 -8 ${-12 - trail} 4 ${-14 - trail} 20 C-10 14 -6 10 -4 4z`), INK, 'rgba(235,231,223,.5)', 1)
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

const parts = (look: Look, pose: Pose) => {
  const b = look.bulk
  const hip: Point = [pose.shift, -pose.hip]
  const chest = from(hip, 180 - pose.lean, 31)
  const head = from(chest, 180 - pose.lean * 0.8, 15 + b * 2)
  const leg = ([thigh, shin]: Pair, side: number) => {
    const root: Point = [hip[0] + side * 3 * b, hip[1]]
    const knee = from(root, thigh, 22)
    const foot = from(knee, shin, 22)
    // Wide pleated trousers, narrow at the ankle
    return { cloth: limb(root, knee, from(knee, shin, 17), 8 * b, 9.5 * b, 7.5 * b), foot: place(new Path2D('M-4 -5 h7 q7 1 8 5 h-15z'), foot[0], foot[1], 0, 1) }
  }
  const arm = ([upper, fore]: Pair, side: number) => {
    const root: Point = [chest[0] + side * 4 * b, chest[1] + 5]
    const elbow = from(root, upper, 15 + b)
    const hand = from(elbow, fore, 15 + b)
    return { sleeve: limb(root, elbow, from(elbow, fore, 9), 6.5 * b, 7 * b, 8.5 * b), hand }
  }
  const back = from(hip, 180 - pose.lean, 14)
  const body = ribbon([[hip[0], hip[1] + 5], hip, back, chest, from(chest, 180 - pose.lean, 6)], (k) => b * (k < 0.5 ? lerp(10.5, 9.5, k * 2) : lerp(9.5, 8, k * 2 - 1) + (k > 0.7 && k < 0.95 ? 3 : 0)))
  const w = pose.wind
  const skirt = new Path2D(
    `M${hip[0] + 9 * b} ${hip[1] - 6} C${hip[0] + 12 * b - w * 6} ${hip[1] + 8} ${hip[0] + 9 * b - w * 12} ${hip[1] + 18} ${hip[0] + 6 * b - w * 16} ${hip[1] + 24 - w * 4} L${hip[0] - 12 * b - w * 24} ${hip[1] + 25 - w * 12} C${hip[0] - 13 * b - w * 8} ${hip[1] + 12} ${hip[0] - 11 * b} ${hip[1] + 4} ${hip[0] - 9 * b} ${hip[1] - 6}z`,
  )
  return { hip, chest, head, front: leg(pose.front, 1), rear: leg(pose.back, -1), sword: arm(pose.arm, 1), off: arm(pose.off, -1), body, skirt }
}

export const drawFigure = (ctx: Ctx, look: Look, pose: Pose) => {
  ctx.save()
  if (pose.turn) {
    ctx.translate(0, -8)
    ctx.rotate(pose.turn * rad)
    ctx.translate(0, 8)
  }
  ctx.lineJoin = ctx.lineCap = 'round'
  const { hip, chest, head, front, rear, sword, off, body, skirt } = parts(look, pose)
  const wind = pose.wind

  // A thin pale halo round the whole silhouette, like the koi have, so dark clothes read on dark ground
  ctx.strokeStyle = 'rgba(235,231,223,.5)'
  ctx.lineWidth = 5.4
  for (const path of [rear.cloth, front.cloth, rear.foot, front.foot, off.sleeve, body, skirt, sword.sleeve, disc(head, 9)]) ctx.stroke(path)

  if (look.weapon === 'twin') drawWeapon(ctx, look, off.hand, pose.blade - 60)
  fuse(ctx, [off.sleeve], look.under, INK, 1.4)
  paint(ctx, disc(off.hand, 3.6), look.skin, INK, 1.2)
  paint(ctx, rear.foot, INK)
  fuse(ctx, [rear.cloth], look.under, INK, 1.4)
  paint(ctx, front.foot, INK)
  fuse(ctx, [front.cloth], look.under, INK, 1.4)
  fuse(ctx, [body, skirt], look.robe, INK, 1.5)
  ctx.save()
  ctx.clip(body)
  hatch(ctx, chest[0] - 13 * look.bulk, chest[1], 8, 8 * look.bulk)
  ctx.restore()
  // Sash and collar
  const [sx, sy] = from(hip, 180 - pose.lean, 5)
  at(ctx, sx, sy, pose.lean * rad, 1, () => {
    paint(ctx, new Path2D(`M${-10.5 * look.bulk} -4 H${10.5 * look.bulk} V3.5 H${-10.5 * look.bulk}z`), look.trim, INK, 1.2)
  })
  at(ctx, chest[0], chest[1], pose.lean * rad, 1, () => paint(ctx, new Path2D(`M${-3 * look.bulk} -7 L${6 * look.bulk} 12 M${6 * look.bulk} -6 L${2 * look.bulk} 4`), undefined, look.trim, 2.4))
  drawHead(ctx, look, head, wind, pose.lean)
  if (look.scarf) {
    const neck = from(chest, 180 - pose.lean, 6)
    const drop = lerp(26, 2, wind)
    const reach = lerp(14, 46, wind)
    const tail = (dy: number, k: number) =>
      ribbon([neck, [neck[0] - reach * 0.4 * k, neck[1] + drop * 0.2 + dy], [neck[0] - reach * 0.75 * k, neck[1] + drop * 0.8 + dy * 1.6], [neck[0] - reach * k, neck[1] + drop + dy * 0.6]], (t) => 4.4 * (1 - t * 0.55))
    fuse(ctx, [tail(3, 1), tail(-3, 0.8), ribbon([[neck[0] - 8, neck[1] + 1], neck, [neck[0] + 8, neck[1] + 1]], () => 4)], look.scarf, INK, 1.2)
  }
  if (look.carries) drawCarried(ctx, look, off.hand)
  drawWeapon(ctx, look, sword.hand, pose.blade)
  fuse(ctx, [sword.sleeve], look.robe, INK, 1.4)
  paint(ctx, disc(sword.hand, 3.8), look.skin, INK, 1.2)
  ctx.restore()
}

const mix = (a: Pair, b: Pair, k: number): Pair => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]
export const blend = (a: Pose, b: Pose, k: number): Pose => ({
  hip: lerp(a.hip, b.hip, k),
  shift: lerp(a.shift, b.shift, k),
  lean: lerp(a.lean, b.lean, k),
  front: mix(a.front, b.front, k),
  back: mix(a.back, b.back, k),
  arm: mix(a.arm, b.arm, k),
  off: mix(a.off, b.off, k),
  blade: lerp(a.blade, b.blade, k),
  wind: lerp(a.wind, b.wind, k),
  turn: lerp(a.turn ?? 0, b.turn ?? 0, k),
})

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
