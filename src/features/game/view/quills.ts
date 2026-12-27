import { blazes, burntQuills, burntTo, FIRE, licks, QUILL, quill, sparkOf, type Heat } from '../../../powers/feathers'
import { clamp, sprite } from '../../../powers/kit'
import { band, dice, type Joint } from './bolts'
import type { Effect } from './effects'
import { backOf, type Look, type Pose } from './figure'
import type { Pen } from './smears'

/* Emberwing's wings: the six parts that grow on its back, how they burn, and the feathers a charged attack takes off them.
   They sit on the back and lean with it, in a fight and on the start page alike. */

type Add = (e: Effect) => void

/** What burns the feathers, if anything: plain fire, that of the awakened phoenix, or black fire. */
export type Blaze = 'fire' | 'awake' | 'black'
const heats: Record<Blaze, Heat> = {
  fire: FIRE,
  awake: ['#b5300f', '#f2782c', '#ffc35c', '#fff1c4'],
  // Black, with embers along its edge so it stands out against the dark
  black: ['#3a120e', '#e2602c', '#15101a', '#b8361c'],
}
const glows: Record<Blaze, Heat> = { ...heats, black: ['#15101a', '#15101a', '#a02c16', '#f2703a'] }
/** Pictures of a feather burning down, and of the flames on it. */
const STAGES = 12
const MOMENTS = 6
/** The box the flames are drawn in, and how far below its middle they stand. */
const LICK = { size: 72, low: 24 } as const

/** Everything this file draws with, one pixel to a unit: `detailOf` in art.ts has to know. */
export const drawQuills = () => {
  const art: Record<string, HTMLCanvasElement> = {}
  art.quill = quill(undefined, undefined, 1)
  for (const blaze of ['fire', 'awake', 'black'] as const) {
    burntQuills(quill(), STAGES, glows[blaze], 1).forEach((canvas, i) => (art[`quill-${blaze}${i}`] = canvas))
    for (let i = 0; i < MOMENTS; i++) art[`lick-${blaze}${i}`] = sprite(LICK.size, (ctx) => licks(ctx, 0, LICK.low - 4, 1, 0, 1, 1, i * 0.29, i, heats[blaze]), 1)
  }
  return art
}

/** Where the back is on the screen, and how far it leans over. */
export interface Back {
  x: number
  y: number
  lean: number
  face: number
}
/** `wide` is negative for someone who looks left. */
export const onBack = (look: Look, pose: Pose, x: number, y: number, [wide, tall]: readonly [number, number] = [1, 1]): Back => {
  const back = backOf(look, pose)
  const face = wide < 0 ? -1 : 1
  return { x: x + back.x * wide, y: y + back.y * tall, lean: back.lean * face, face }
}

/** The wing is one piece in six parts, from the shoulder out to its tip: how long and how wide each is. */
const PARTS = [[34, 7.6], [42, 8.6], [49, 9.4], [56, 9.8], [62, 9.6], [67, 8.8]] as const
export const WING = PARTS.length
/** The two bones of the arm they grow from. */
const BONES = [25, 23] as const
const INKY = { rim: 0xc9c3ba, fill: 0x0c0b10, shaft: 0x6d6876 } as const
const toNumbers = (heat: Heat) => heat.map((color) => parseInt(color.slice(1), 16)) as [number, number, number, number]
const fires: Record<Blaze, [number, number, number, number]> = { fire: toNumbers(heats.fire), awake: toNumbers(heats.awake), black: toNumbers(heats.black) }

/** From one color to another. */
const between = (a: number, b: number, k: number) => {
  const mix = (shift: number) => Math.round(((a >> shift) & 255) + (((b >> shift) & 255) - ((a >> shift) & 255)) * k) << shift
  return mix(16) | mix(8) | mix(0)
}

/** How a wing is held, in degrees above straight back: its upper and lower arm, then its innermost and its outermost feather.
    Then how long the feathers look, and how far the other wing reaches back: below 0 it opens to the front. How far the arms are stretched. And how close together the feathers grow at the wrist, up to 1. */
type Hold = readonly [upper: number, lower: number, inner: number, outer: number, reach: number, other: number, bones: number, bunch: number]
const HOLDS = {
  rest: [64, 30, -46, 38, 1, 0.5, 1, 0],
  /** Swept back while running. */
  run: [46, 6, -44, 12, 1, 0.75, 1, 0],
  /** Spread out to catch the air on the way down. */
  glide: [66, 40, -14, 62, 1.06, -0.45, 1.05, 0],
  up: [90, 74, 18, 94, 1.05, -0.6, 1.1, 0],
  down: [-14, -44, -26, -86, 1.05, 0.35, 1.1, 0],
  /** On the way back up from a beat, the elbow leads and the feathers trail below it. */
  tuck: [62, -24, -58, -80, 0.84, 0.6, 0.95, 0],
  /** Folded up for a charged attack, both on the back: up to a sharp peak behind the head, and from there all feathers straight down and back. */
  fold: [62, 56, -65, -59, 1.42, 0.66, 1.25, 1],
  /** Wide open, one to each side. */
  wide: [76, 52, -4, 80, 1.08, -0.75, 1.12, 0],
  /** What a slash does to them: thrown up and back as the body turns into it, or raked down behind it. */
  whip: [80, 60, 4, 78, 1.05, 0.2, 1.08, 0],
  rake: [22, -14, -56, -36, 1.05, 0.85, 1.05, 0],
  /** Held in front of whoever blocks. */
  guard: [78, 4, -56, -74, 1, -0.95, 1.25, 0.3],
  crumple: [34, -44, -84, -104, 0.9, 0.35, 0.9, 0.2],
  /** Straight up behind someone who comes down sword first. */
  dive: [84, 74, 52, 86, 1.05, 0.4, 1.05, 0.2],
} as const satisfies Record<string, Hold>
const toward = (a: Hold, b: Hold, k: number) => a.map((v, i) => v + (b[i]! - v) * k) as unknown as Hold
const ease = (k: number) => clamp(k) ** 2 * (3 - 2 * clamp(k))
/** What the wings do along with the rest of the body: how they are held, and by when, in seconds. After the last of these they go back to rest. */
const MOVES = {
  beat: { keys: [['up', 0.08], ['down', 0.21], ['down', 0.27], ['tuck', 0.39]], lasts: 0.57 },
  /** The three slashes of a combo, the last of them the heavy one. */
  cut: { keys: [['whip', 0.05], ['rake', 0.17], ['rake', 0.22]], lasts: 0.5 },
  back: { keys: [['rake', 0.05], ['whip', 0.16], ['whip', 0.23]], lasts: 0.52 },
  heavy: { keys: [['wide', 0.08], ['wide', 0.12], ['down', 0.24], ['down', 0.32]], lasts: 0.66 },
  /** A technique, and a special. */
  spread: { keys: [['tuck', 0.06], ['wide', 0.18], ['wide', 0.44]], lasts: 0.8 },
  rise: { keys: [['tuck', 0.1], ['up', 0.26], ['wide', 0.5], ['wide', 0.6], ['down', 0.76]], lasts: 1.05 },
  parry: { keys: [['guard', 0.04], ['wide', 0.18], ['wide', 0.32]], lasts: 0.65 },
  flinch: { keys: [['crumple', 0.06], ['crumple', 0.16]], lasts: 0.5 },
  settle: { keys: [['whip', 0.09], ['whip', 0.12]], lasts: 0.4 },
} as const satisfies Record<string, { keys: readonly (readonly [keyof typeof HOLDS, number])[]; lasts: number }>
export type WingMove = keyof typeof MOVES
/** What they are held like for as long as the body does something. */
export type WingMood = 'guard' | 'dive' | 'rake' | null
/** Letting go of a charge throws them open. They stay like that for a moment, and then the feathers leave, from the tip in. */
const OPENS = { leaves: 0.75, every: 0.06 } as const

/** Follows where it should be like something with weight: `k` is how quick it is, `soft` how little it swings past. */
interface Swing {
  at: number
  v: number
}
const pull = (one: Swing, to: number, k: number, soft: number, dt: number) => {
  one.v += ((to - one.at) * k * k - 2 * soft * k * one.v) * dt
  one.at += one.v * dt
}

interface Worn {
  /** How far each part has grown. */
  grown: readonly number[]
  /** Upper arm, lower arm, reach, the other wing, how far the arms are stretched, and how close together the feathers are. */
  arm: readonly number[]
  /** Which way each feather points at its root, and at its tip. */
  roots: readonly number[]
  tips: readonly number[]
  /** How much of the fire is left, and how far it has spread. */
  heat: number
  caught: number
  blaze: Blaze
  clock: number
  /** Which way the air pushes the flames. */
  wind: readonly [number, number]
}
/** The wing on one side of the body. The other one is behind it, and darker. */
const drawWing = (g: Pen, { x, y, lean, face }: Back, { grown, arm: [upper, lower, stretched, other, bones, bunch], roots, tips, heat, caught, blaze, clock, wind }: Worn, behind: boolean) => {
  const size = behind ? 0.82 : 0.9
  const wide = behind ? other! : 1
  const rad = Math.PI / 180
  // Folded, they hang straight down however far the back leans
  const turn = lean * face * 0.5 * (1 - clamp(bunch!)) + Math.sin(clock * 2.1 + (behind ? 0.5 : 0)) * 0.035
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  const put = (u: number, v: number) => [x - face * ((u * cos - v * sin) * size * wide - (behind ? 6 : 0)), y - (u * sin + v * cos) * size] as const
  // A bend at the elbow, not a corner
  const elbow = [Math.cos(upper! * rad) * BONES[0] * bones!, Math.sin(upper! * rad) * BONES[0] * bones!] as const
  const wrist = [elbow[0] + Math.cos(lower! * rad) * BONES[1] * bones!, elbow[1] + Math.sin(lower! * rad) * BONES[1] * bones!] as const
  const armAt = (k: number) => {
    const [a, b] = [2 * k * (1 - k) * 1.25, k * k]
    return [elbow[0] * a + wrist[0] * b, elbow[1] * a + wrist[1] * b] as const
  }
  const fire = fires[blaze]
  const dim = (color: number) => (behind ? between(color, 0x08080b, 0.4) : color)
  const parts = PARTS.map(([long, half], i) => {
    const k = grown[i]!
    // Springs out a little too far, and settles
    const reach = k === 0 ? 0 : long * stretched! * (1 + 1.9 * (k - 1) ** 3 + 0.9 * (k - 1) ** 2)
    const [u, v] = armAt((i + 0.6) / WING + (0.8 + 0.035 * i - (i + 0.6) / WING) * clamp(bunch!))
    const [root, bend] = [roots[i]! * rad, clamp((tips[i]! - roots[i]!) * rad, -1.3, 1.3)]
    const spots = [[u, v]]
    for (let n = 1; n <= 10; n++) {
      const a = root + bend * ((n - 0.5) / 10) ** 1.4
      spots.push([spots[n - 1]![0]! + (Math.cos(a) * reach) / 10, spots[n - 1]![1]! + (Math.sin(a) * reach) / 10])
    }
    const at = (s: number) => {
      const n = Math.min(9, Math.floor(s * 10))
      const [a, b] = [spots[n]!, spots[n + 1]!]
      return put(a[0]! + (b[0]! - a[0]!) * (s * 10 - n), a[1]! + (b[1]! - a[1]!) * (s * 10 - n))
    }
    const wideAt = (s: number) => k * half * size * Math.min(1, 0.6 + s * 1.2) * Math.min(1, ((1 - s) / 0.3) ** 0.6)
    const burns = heat * clamp(caught * 1.8 - i / WING)
    // The fire eats it from the tip, and as it dies down, the feather is whole again
    const edge = burns < 0.02 ? 1 : clamp(1 - burns * (0.3 + 0.035 * i + 0.1 * dice(i, 3)) - Math.sin(clock * 3 + i * 2.3) * 0.02 * Math.min(1, burns), 0.3, 1)
    const upTo = (end: number): Joint[] => Array.from({ length: 11 }, (_, n) => {
      const s = (n / 10) * end
      const [jx, jy] = at(s)
      return { x: jx, y: jy, w: wideAt(s), lit: 0 }
    })
    return { i, k, at, upTo, wideAt, burns, edge, reach }
  }).filter(({ k }) => k > 0)
  const arm = (i: number): Joint[] => Array.from({ length: 5 }, (_, n) => {
    const [ax, ay] = put(...armAt((i + (n / 4) * 1.15) / WING))
    return { x: ax, y: ay, w: size * (4.6 - (i + n / 4) * 0.45), lit: 0 }
  })
  const fill = (joints: Joint[], wider: (w: number) => number, color: number) => band(() => g, joints, ({ w }) => wider(w), dim(color), 1)
  // The outermost lies at the bottom, as on a real wing
  const order = [...parts].reverse()
  for (const { i, edge, upTo } of order) {
    fill(upTo(edge), (w) => (w > 0.2 ? w + 1.9 : 1.2), 0x08080b)
    fill(arm(i), (w) => w + 1.9, 0x08080b)
  }
  for (const { i, at, upTo, wideAt, burns, edge, reach } of order) {
    const lit = Math.min(1, burns * 3)
    fill(upTo(edge), (w) => (w > 0.2 ? w + 0.8 : 0), INKY.rim)
    if (burns >= 0.02) {
      // The burning edge, from its bright end to where it only smolders
      const deep = Math.min(0.2, (1 - edge) * 0.9)
      for (const [n, color] of [fire[3], fire[2], fire[1], fire[0]].entries()) fill(upTo(edge - deep * [0, 0.2, 0.45, 0.68][n]!), (w) => (w > 0.2 ? w + 0.8 : 0), color)
      fill(upTo(edge - deep), (w) => (w > 0.2 ? w + 0.8 : 0), INKY.rim)
      fill(upTo(edge - deep), (w) => w, INKY.fill)
    } else fill(upTo(1), (w) => w, INKY.fill)
    const shaft = [0.1, 0.35, 0.6, 0.88].map((n, m) => {
      const [sx, sy] = at(n * Math.max(0.3, edge - (burns >= 0.02 ? 0.16 : 0)))
      return { x: sx, y: sy, w: [0.9, 0.8, 0.6, 0][m]!, lit: 0 }
    })
    fill(shaft, (w) => w, INKY.shaft)
    fill(arm(i), (w) => w + 0.8, between(INKY.rim, fire[1], lit * 0.8))
    fill(arm(i), (w) => w, INKY.fill)
    if (burns < 0.02) continue
    // Flames stand on that edge: they leave it the way the feather points, and then rise
    const [ex, ey] = at(edge)
    const [bx, by] = at(edge - 0.08)
    const long = Math.hypot(ex - bx, ey - by) || 1
    const [dx, dy] = [(ex - bx) / long, (ey - by) / long]
    const half = Math.max(3.4 * size, wideAt(edge))
    const strong = Math.min(1.25, burns) ** 0.55
    for (const layer of [0, 1, 2])
      for (const side of [-1, 1, 0]) {
        const seed = i * 3 + side + (behind ? 7 : 0)
        const flicker = 0.8 + 0.2 * Math.sin(clock * 9 + seed * 1.9)
        const tall = (side ? 0.62 : 1) * (15 + reach * 0.27) * strong * flicker * (1 - layer * 0.25) * size
        const thick = half * 0.92 * (1 - layer * 0.25) * Math.min(1, 0.45 + strong * 0.6)
        const [sx, sy] = [ex - dy * side * half * 0.52 - dx * 2.5, ey + dx * side * half * 0.52 - dy * 2.5]
        const joints: Joint[] = Array.from({ length: 9 }, (_, m) => {
          const s = m / 8
          const along = (s - s * s * 0.5) * 0.95
          const sway = Math.sin(s * 4.4 - clock * 8 + seed * 1.3) * thick * 0.6 * s
          return {
            x: sx + dx * tall * along + sway + wind[0] * s * s * 0.8, y: sy + dy * tall * along - tall * (0.3 * s + 0.45 * s * s) + wind[1] * s * s * 0.5,
            w: thick * Math.sin(Math.min(1, s * 2 + 0.5) * Math.PI * 0.5) * (1 - s) ** 0.8, lit: 0,
          }
        })
        fill(joints, (w) => w, fire[layer + 1]!)
      }
    // Sparks drift up from it, round and small
    if (clock > 0)
      for (const n of [0, 2]) {
        const spark = sparkOf(n, clock, i + (behind ? 5 : 0))
        const r = spark.r * 0.7 * strong * Math.min(1, spark.left * 2)
        const [cx, cy] = [ex + spark.x * 0.6 + wind[0] * (1 - spark.left), ey + spark.y * 0.55]
        g.fillStyle(dim(fire[1 + ((i + n) % 3)]!), spark.left)
        for (let a = 0; a < 6; a++) g.fillTriangle(cx, cy, cx + Math.cos((a * Math.PI) / 3) * r, cy + Math.sin((a * Math.PI) / 3) * r, cx + Math.cos(((a + 1) * Math.PI) / 3) * r, cy + Math.sin(((a + 1) * Math.PI) / 3) * r)
      }
  }
  return parts
}

interface Loose {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  turn: number
  age: number
  lasts: number
  seed: number
  blaze: Blaze | null
}

export const createQuills = () => {
  const grown = PARTS.map(() => 0)
  /** Seconds since the last move began, and how far the fire has spread. */
  let [since, caught] = [Infinity, 0]
  let move: WingMove = 'beat'
  const moving = () => since < MOVES[move].lasts
  /** What holds the wings, and every feather's root and tip. The tips follow the roots, so a beat runs through them. */
  const arm: Swing[] = [0, 1, 4, 5, 6, 7].map((n) => ({ at: HOLDS.rest[n]!, v: 0 }))
  const rootAt = ([, , inner, outer]: Hold, i: number) => inner + ((outer - inner) * i) / (WING - 1)
  const roots: Swing[] = PARTS.map((_, i) => ({ at: rootAt(HOLDS.rest, i), v: 0 }))
  const tips: Swing[] = PARTS.map((_, i) => ({ at: rootAt(HOLDS.rest, i), v: 0 }))
  /** Where the back was, and how fast it moves. */
  let was: readonly [number, number] | null = null
  let speed: readonly [number, number] = [0, 0]
  /** The feathers that a charged attack has just used up: they leave the wing once it has opened. */
  let leaving: { t: number; count: number; way: readonly [number, number]; blaze: Blaze | null } | null = null

  /** How the wings should be held right now. */
  const held = (clock: number, face: number, fold: number, mood: WingMood): Hold => {
    const [vx, vy] = speed
    const running = clamp(Math.abs(vx) / 420)
    const stride = Math.sin(clock * 15) * 8 * running
    // Breathing, and now and then they are shaken out
    const calm = 1 - running
    const breath = Math.sin(clock * 1.9) * 5 * calm
    const shake = clock % 5.3 < 0.5 ? Math.sin(clock * 38) * 7 * Math.sin(((clock % 5.3) / 0.5) * Math.PI) * calm : 0
    let to = toward(HOLDS.rest, HOLDS.run, vx * face > 0 ? running : running * 0.4)
    // They catch the air on the way down, and beat a little to hold it
    to = toward(to, HOLDS.glide, clamp((vy - 40) / 260))
    to = toward(to, HOLDS.run, clamp((-vy - 60) / 500))
    const flutter = clamp((vy - 90) / 260) * Math.sin(clock * 11) * 16
    to = [to[0] + stride + breath + flutter * 0.6, to[1] + stride + breath * 1.3 + flutter, to[2] - stride - breath * 0.5 + shake + flutter, to[3] + stride + breath * 1.6 + shake + flutter * 1.3, to[4], to[5], to[6], to[7]]
    if (mood) to = toward(to, HOLDS[mood], 0.85)
    if (leaving && leaving.t < 0) return HOLDS.fold
    // Open, they sink a little under their own weight until the feathers leave
    if (leaving) to = toward(HOLDS.wide, HOLDS.glide, ease(leaving.t / OPENS.leaves) * 0.7)
    if (moving()) {
      const { lasts } = MOVES[move]
      const keys: readonly (readonly [keyof typeof HOLDS, number])[] = MOVES[move].keys
      const next = keys.findIndex(([, by]) => since < by)
      const [end, ended] = keys.at(-1)!
      if (next < 0) to = toward(HOLDS[end], to, ease((since - ended) / (lasts - ended)))
      else {
        const [name, by] = keys[next]!
        const from = next ? keys[next - 1]! : null
        to = toward(from ? HOLDS[from[0]] : to, HOLDS[name], ease((since - (from?.[1] ?? 0)) / (by - (from?.[1] ?? 0))))
      }
    }
    // Drawn tighter and tighter, and trembling a little once it can't go any further
    const drawn = fold > 0 ? ease(0.12 + fold * 1.25) : 0
    const tremble = fold >= 0.95 ? Math.sin(clock * 40) * 1.2 : 0
    to = toward(to, HOLDS.fold, drawn)
    return tremble ? [to[0] + tremble, to[1] + tremble, to[2], to[3] - tremble, to[4], to[5], to[6], to[7]] : to
  }
  let loose: Loose[] = []

  /** One feather, whole or on fire, with `burnt` from 0 to 1. */
  const one = (add: Add, { x, y, size, turn, squash = 1, alpha = 1, burnt, blaze, seed, clock, depth, sparks }: { x: number; y: number; size: number; turn: number; squash?: number; alpha?: number; burnt: number; blaze: Blaze | null; seed: number; clock: number; depth: number; sparks: boolean }) => {
    const unit = size / QUILL
    if (!blaze || burnt <= 0) {
      add({ key: 'quill', x, y, life: 0, from: unit, tall: squash, alpha, fade: 1, rotate: turn, depth })
      return
    }
    add({ key: `quill-${blaze}${Math.min(STAGES - 1, Math.floor(burnt * STAGES))}`, x, y, life: 0, from: unit, tall: squash, alpha: alpha * clamp((1 - burnt) * 8), fade: 1, rotate: turn, depth })
    const strength = blazes(burnt) * alpha
    const at = burntTo(burnt) * unit
    const [ex, ey] = [x + Math.cos(turn) * at, y + Math.sin(turn) * at]
    const hot = blaze === 'fire' ? 1 : 1.3
    add({ key: `lick-${blaze}${(Math.floor(clock * 14) + seed) % MOMENTS}`, x: ex, y: ey + 4 * unit, life: 0, from: unit * hot * strength, fade: 1, originY: 0.5 + LICK.low / LICK.size, depth: depth + 0.01 })
    if (!sparks) return
    for (let i = 0; i < 2; i++) {
      const spark = sparkOf(i * 2, clock, seed)
      add({ key: 'ember', x: ex + spark.x * unit, y: ey + spark.y * unit, life: 0, from: 0.09 * spark.r * unit * 2, alpha: spark.left * strength, fade: 1, depth: depth + 0.02 })
    }
  }

  return {
    /** Shows the wings, `count` parts of them, and whatever has come off. `heat` is how much of the fire that burns them is left, from 1 down to 0,
        `fold` how far a charged attack has been gathered, and `mood` what else the body is holding still for. `clock` stands still for visitors who want no movement but that of the fighters. */
    draw: (g: Pen, add: Add, dt: number, clock: number, back: Back | null, count: number, heat: number, blaze: Blaze, fold = 0, mood: WingMood = null) => {
      since += dt
      caught = heat > 0 ? Math.min(1, caught + dt * 2.6) : 0
      if (back && dt > 0) {
        const [dx, dy] = was ? [back.x - was[0], back.y - was[1]] : [0, 0]
        // Whoever turns up somewhere else hasn't moved there
        const moved = Math.hypot(dx, dy) < 90 ? 1 : 0
        const k = 1 - Math.exp(-dt * 16)
        speed = [speed[0] + ((moved * dx) / dt - speed[0]) * k, speed[1] + ((moved * dy) / dt - speed[1]) * k]
        was = [back.x, back.y]
      }
      if (leaving) {
        leaving.t += dt
        const { t, count: had, way, blaze: own } = leaving
        const gone = t < OPENS.leaves ? 0 : Math.floor((t - OPENS.leaves) / OPENS.every) + 1
        for (let i = had - 1; i >= 0; i--) {
          if (had - i > gone || grown[i] === 0) continue
          grown[i] = 0
          if (!back) continue
          const a = ((roots[i]!.at + tips[i]!.at) / 2) * (Math.PI / 180)
          const out = [-back.face * Math.cos(a), -Math.sin(a)] as const
          const far = 30 + PARTS[i]![0] * 0.5
          loose.push({
            x: back.x + out[0] * far, y: back.y + out[1] * far, vx: out[0] * 200 - way[0] * (120 + i * 35), vy: out[1] * 170 - way[1] * 120 - 40,
            size: 50 + ((i * 29) % 14), turn: Math.atan2(out[1], out[0]), age: 0, lasts: (own ? 1.15 : 0.85) + (i % 3) * 0.14, seed: i, blaze: own,
          })
        }
        if (gone >= had) leaving = null
      }
      const shown = leaving ? leaving.count : count
      grown.forEach((k, i) => (grown[i] = i < shown ? (leaving ? k : Math.min(1, k + dt * 5)) : 0))
      if (back && grown[0]! > 0) {
        const to = held(clock, back.face, fold, mood)
        const steps = Math.max(1, Math.ceil(dt * 160))
        for (let n = 0; n < steps; n++) {
          const step = Math.min(dt, 0.1) / steps
          for (const [j, one] of arm.entries()) pull(one, to[[0, 1, 4, 5, 6, 7][j]!]!, 34, 0.85, step)
          // The outer ones are longer, and come after
          for (const [i, one] of roots.entries()) {
            pull(one, rootAt(to, i), 34 - i * 1.6, 0.72, step)
            pull(tips[i]!, one.at, 21 - i, 0.62, step)
          }
        }
        const worn = {
          grown, arm: arm.map(({ at }) => at), roots: roots.map(({ at }) => at), tips: tips.map(({ at }) => at), blaze, clock, caught,
          // It flares up as it catches fire
          heat: heat * (1 + 0.8 * Math.sin(Math.PI * caught)), wind: [clamp(-speed[0] * 0.035, -20, 20), clamp(-speed[1] * 0.03, -10, 16)] as const,
        }
        drawWing(g, back, worn, true)
        drawWing(g, back, worn, false)
      }
      loose = loose.filter((one) => (one.age += dt) < one.lasts)
      for (const { x, y, vx, vy, size, turn, age, lasts, seed, blaze: own } of loose) {
        if (age < 0) continue
        const k = age / lasts
        const slows = (1 - Math.exp(-4.5 * age)) / 4.5
        one(add, {
          x: x + vx * slows + Math.sin(age * 4 + seed) * 7, y: y + vy * slows + 46 * age * age, size, turn: turn + Math.sin(age * 5 + seed * 2) * 0.6, squash: 0.5 + 0.5 * Math.abs(Math.cos(age * 4.5 + seed)),
          alpha: own ? 1 : clamp((1 - k) * 2.5), burnt: own ? 0.12 + 0.88 * k : 0, blaze: own, seed, clock, depth: 12.7, sparks: true,
        })
      }
    },
    /** Has them go along with something the body does. Landing is the least of it, and a beat cuts off anything but another beat. */
    act: (next: WingMove) => {
      if (leaving && leaving.t < 0.2) return
      if (moving() && (next === 'settle' || (since < 0.12 && (next !== 'beat' || move === 'beat')))) return
      move = next
      since = 0
    },
    /** A charged attack lets go in the direction of `way`: the wings fly open, and the `count` feathers it uses up come off them. */
    shed: (way: readonly [number, number], count: number, blaze: Blaze | null, wait: number) => {
      leaving = { t: -wait, count, way, blaze }
      since = Infinity
    },
    clear: () => {
      loose = []
      leaving = was = null
      speed = [0, 0]
      grown.fill(0)
    },
  }
}
