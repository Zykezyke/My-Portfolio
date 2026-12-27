import type { Blade } from '../../../content/sections'
import { clamp } from '../../../powers/kit'
import { band, BLUE, course, DARK, dice, spark, type Joint } from './bolts'
import type { Effect } from './effects'
import { bladeOf, type Look, type Pose } from './figure'
import type { Fire, Pen, Smear, Vein } from './smears'

/* What a sword can be covered in, and how it looks: in a fight and on the start page alike. Nothing here
   depends on what it is drawn with. */

type Add = (e: Effect) => void

/** Tint for the black lily: dark, but still readable against the background. */
export const BLACK = 0x6f5587
/** Tobimune's fire, and the black one with embers along its edge. */
export const FIRE: Fire = { edge: 0xb52a10, deep: 0xc9341a, mid: 0xf47a22, bright: 0xffd640 }
export const BLACK_FIRE: Fire = { edge: 0xe2602c, deep: 0x4a1a16, mid: 0x15101a, bright: 0xb8361c }
/** Enten's three inks: black, red and white. */
const INKS = [0x0a090d, 0xd63a31, 0xfbf6ec] as const
/** A point on the blade, from its guard at 0 to its tip at 1, and so far to its side. */
export type BladePoint = (k: number, off?: number) => { x: number; y: number; half: number; on: readonly [number, number] }
/** Magatsumi's strokes with each evolution. */
export const STROKES = [
  { color: 0xa98ee0, core: 0xf3ecff, rim: 0x08080b },
  { color: 0x6f55ad, core: 0xcfbdf6, rim: 0x08080b },
  { color: 0x34254f, core: 0x9c82d8, rim: 0xb9a5ea },
  { color: 0x060508, core: 0x3f3060, rim: 0xd9ccf8 },
] as const

/** What comes off each blade as it swings. */
export const sheds: Record<Blade, { key: string; size: number; life: number; gravity: number; spin: number; tinted?: boolean }> = {
  enten: { key: 'ink', size: 0.42, life: 0.45, gravity: 620, spin: 3 },
  kuregumo: { key: 'drop', size: 0.8, life: 0.4, gravity: 700, spin: 0 },
  tobimune: { key: 'feather', size: 0.62, life: 0.75, gravity: 120, spin: 4 },
  magatsumi: { key: 'drop', size: 0.75, life: 0.55, gravity: 160, spin: 5, tinted: true },
  koyoi: { key: 'petal', size: 0.7, life: 0.75, gravity: 190, spin: 6 },
  kumeyuri: { key: 'dust', size: 0.13, life: 0.55, gravity: -60, spin: 1, tinted: true },
}

/** What a sword is imbued with: the colors its trails take on, what runs along them, what covers the steel, and what comes off it. */
export interface Dress {
  coat?: Partial<Pick<Smear, 'color' | 'core' | 'made' | 'rim' | 'third' | 'fire'>>
  veins: readonly Vein[]
  ink?: readonly [number, number, number]
  /** Keeps the ink tight around the steel. */
  close?: boolean
  sheds?: { key: string; size: number; tints: readonly number[] }
}
const lily = (core: number, tints: readonly number[]): Dress => ({ coat: { color: 0x2c1f3a, core }, veins: [], sheds: { key: 'petal', size: 0.75, tints } })
const cup = (color: number, light: number, dark: number): Dress => ({ veins: [{ kind: 'ink', color, core: 0x3a1d0a }], ink: [color, light, dark] })
export const dresses = {
  plain: { veins: [] },
  storm: { veins: [{ kind: 'bolt', color: BLUE.body, core: BLUE.core, rim: BLUE.rim }, { kind: 'bolt', color: 0x8fd0fb, core: BLUE.core, rim: BLUE.rim }] },
  darkStorm: { coat: { color: 0x2a2140, core: 0xcdb8ff }, veins: [{ kind: 'bolt', color: DARK.body, core: DARK.core, rim: DARK.rim }] },
  fire: { coat: { fire: FIRE }, veins: [] },
  blackFire: { coat: { fire: BLACK_FIRE }, veins: [] },
  // Wet ink all over the sword, and trails of it: three colors side by side, or only black
  threeInks: { coat: { made: 'brush', color: INKS[0], core: INKS[1], rim: INKS[2], third: INKS[2] }, veins: [], ink: INKS, close: true },
  blackInk: { coat: { made: 'brush', color: INKS[0], core: 0x8b8792, rim: 0xc9c4bd }, veins: [], ink: [INKS[0], 0x3a3740, 0x8b8792], close: true },
  blackLily: lily(0xb79cd6, [BLACK]),
  // One pair of colors, also when both of its awakenings run at once: black with a golden edge
  lilyAndGrove: lily(0xf0c93e, [BLACK, 0xf0c93e]),
  grove: { coat: { color: 0xe0a52c, core: 0xfff3c4 }, veins: [], sheds: { key: 'petal', size: 0.7, tints: [0xf0c93e, 0xffe9a8] } },
  sake: cup(0xf6b65a, 0xfff0c8, 0x3a1d0a),
  venom: cup(0xb58cff, 0xe9dcff, 0x2a1240),
} satisfies Record<string, Dress> as Record<'plain' | 'storm' | 'darkStorm' | 'fire' | 'blackFire' | 'threeInks' | 'blackInk' | 'blackLily' | 'lilyAndGrove' | 'grove' | 'sake' | 'venom', Dress>

/** Where things on a sword are, following its outline exactly, for whoever stands at a point. Nothing while it is put away. */
export const onBlade = (look: Look, pose: Pose, x: number, y: number, [wide, tall]: readonly [number, number] = [1, 1]): BladePoint | null => {
  const point = bladeOf(look, pose)
  if (!point) return null
  const put = (k: number, off: number) => {
    const { x: px, y: py, half } = point(k, off)
    return { x: x + px * wide, y: y + py * tall, half }
  }
  return (k, off = 0) => {
    const [a, b] = [put(k - 0.02, 0), put(k + 0.02, 0)]
    const long = Math.hypot(b.x - a.x, b.y - a.y) || 1
    return { ...put(k, off), on: [(b.x - a.x) / long, (b.y - a.y) / long] }
  }
}

/** The sword's own outline, so much wider all around, up to and past its point. */
const lined = (at: BladePoint, more: (k: number) => number, from = 0.03, to = 1): Joint[] => {
  const joints: Joint[] = Array.from({ length: 21 }, (_, i) => {
    const k = from + ((to - from) * i) / 20
    const { x, y, half } = at(k)
    return { x, y, w: Math.max(0, half + more(k)), lit: 0 }
  })
  if (to === 1) joints.push({ ...at(1 + Math.max(0, more(1)) * 0.03), w: 0, lit: 0 })
  return joints
}

/** Two strands that wind around the blade up to its point, seen only where they pass in front of it. */
const wind = (g: Pen, at: BladePoint, rims: readonly [number, number], colors: readonly [number, number], time: number, wide = 5.5) => {
  for (const n of [0, 1] as const) {
    const joints: Joint[] = Array.from({ length: 19 }, (_, i) => {
      const k = i / 18
      const a = k * 9 - time * 8 + n * Math.PI
      // Only in front of the blade, and thinner towards its edges
      return { ...at(0.1 + k * 0.8, Math.sin(a) * wide * (1 - k * 0.47)), w: Math.max(0, Math.cos(a) + 0.35) * 0.8 * Math.min(1, (1 - k) * 4), lit: 0 }
    })
    band(() => g, joints, ({ w }) => (w > 0.1 ? w + 0.7 : 0), rims[n], 1)
    band(() => g, joints, ({ w }) => w, colors[n], 1)
  }
}

/** A sword that has taken in more ink than it can hold: black, swollen, and with a pale edge that trembles just before the cut. */
export const coatSword = (g: Pen, at: BladePoint, k: number, time: number, tense: boolean) => {
  const swell = (n: number) => 1 + 5.2 * k * Math.sin(Math.PI * clamp(n * 0.92 + 0.06, 0, 1)) ** 0.7 + Math.sin(n * 19 - time * 16) * 0.7 * k + Math.sin(n * 37 + time * 23) * 0.5 * k
  band(() => g, lined(at, (n) => swell(n) + 2.4 + (tense ? 1 + Math.sin(time * 60) * 0.8 : 0)), ({ w }) => w, 0xd9ccf8, 1)
  band(() => g, lined(at, swell), ({ w }) => w, 0x060508, 1)
  for (const side of [-1, 1]) {
    const joints: Joint[] = Array.from({ length: 12 }, (_, i) => {
      const n = i / 11
      return { ...at(0.12 + n * 0.8, side * (1.4 + Math.sin(n * 11 - time * 18) * 1.3)), w: Math.sin(Math.PI * n) * 0.9 * k, lit: 0 }
    })
    band(() => g, joints, ({ w }) => w, side > 0 ? 0x3f3060 : 0xffffff, 1)
  }
}

/** The small black goldfish that keeps to the sword: up one side of it, around the point and back down the other, now before it and now behind. */
export const swim = (add: Add, at: BladePoint, time: number) => {
  const place = (t: number) => {
    const a = t * 2.6
    return at(0.55 + 0.47 * Math.sin(a), 10 * Math.cos(a) + 1.5 * Math.sin(t * 7))
  }
  const [now, next] = [place(time), place(time + 0.04)]
  const turn = Math.atan2(next.y - now.y, next.x - now.x)
  add({ key: ['smallKoi', 'smallKoi2', 'smallKoi', 'smallKoi3'][Math.floor(time * 11) % 4]!, x: now.x, y: now.y, life: 0, from: 0.62, fade: 1, rotate: turn + Math.sin(time * 9) * 0.12, depth: Math.cos(time * 2.6) > -0.2 ? 12.7 : 9.8 })
}

/** A sword that burns: hot all through, redder at the guard, with fire creeping along both of its edges and wisps winding around it. */
const burnSword = (g: Pen, at: BladePoint, fire: Fire, time: number) => {
  const black = fire === BLACK_FIRE
  const creep = (k: number) => Math.sin(k * 23 - time * 9) * 0.35 + Math.sin(k * 41 - time * 14) * 0.25
  const coat = (color: number, more: number, from?: number, to?: number) => band(() => g, lined(at, (k) => more + creep(k) * Math.min(1, Math.max(0, more)), from, to), ({ w }) => w, color, 1)
  coat(0x08080b, 3.3)
  coat(fire.edge, 2.4)
  coat(black ? fire.edge : fire.bright, 1.6, 0.05)
  // The steel between the two burning edges
  coat(fire.deep, 0.2)
  coat(fire.mid, -0.4, 0.4)
  wind(g, at, [fire.edge, fire.edge], black ? [fire.edge, fire.edge] : [fire.bright, fire.bright], time, 7.5)
}

/** Petals that wind up around the blade, close to the steel, now before it and now behind. */
const leaf = (add: Add, at: BladePoint, tints: readonly number[], time: number) => {
  for (let i = 0; i < 5; i++) {
    const k = (i / 5 + time * 0.32) % 1
    const a = k * 13 + i
    const { x, y, on } = at(0.08 + k * 0.92, Math.sin(a) * 4)
    add({ key: 'petal', x, y, life: 0, from: 0.3 * Math.min(1, k * 6, (1 - k) * 6), fade: 1, rotate: Math.atan2(on[1], on[0]) + Math.cos(a) * 0.7, tint: tints[i % tints.length], depth: Math.cos(a) > 0 ? 12.15 : 9.8 })
  }
}

/** A sword covered in wet ink: a black coat with a ragged edge, two more colors flowing through it towards the point, and drops that gather under it. `close` keeps it all tight around the steel. */
const inkSword = (g: Pen, at: BladePoint, [body, second, third]: readonly [number, number, number], time: number, close: boolean) => {
  const [thick, loose] = close ? [0.9, 0.35] : [2.1, 1]
  const coat = (more: number) => lined(at, (k) => thick + (Math.sin(k * 15 - time * 5) * 0.7 + Math.sin(k * 31 + time * 3) * 0.5) * loose + more)
  // Drops hang from its lower side and grow long before they fall
  const drops = Array.from({ length: 5 }, (_, i) => {
    const turn = time * (0.7 + dice(i, 1) * 0.5) + dice(i, 2)
    const k = turn % 1
    return { ...at(0.2 + ((i + dice(Math.floor(turn), i)) / 5) * 0.72), long: (close ? 6 : 15) * k ** 1.6 + 3, color: [body, second, third][i % 3]! }
  })
  const hang = (x: number, y: number, long: number, color: number, more: number) => {
    const joints: Joint[] = [0, 0.45, 0.72, 0.88, 1].map((k, i) => ({ x, y: y + (long + more) * k, w: [3.2, 1.3, 2.1, 1.9, 0.2][i]! * (close ? 0.6 : 1) + more, lit: 0 }))
    band(() => g, joints, ({ w }) => w, color, 1)
  }
  const edge = third
  for (const { x, y, long } of drops) hang(x, y, long, edge, close ? 0.8 : 1.1)
  band(() => g, coat(close ? 0.9 : 1.2), ({ w }) => w, edge, 1)
  for (const { x, y, long, color } of drops) hang(x, y, long, color === third ? body : color, 0)
  band(() => g, coat(0), ({ w }) => w, body, 1)
  for (let i = 0; i < 5; i++) {
    const k = (i / 5 + time * 0.45) % 1
    const long = 0.2 + dice(i, 7) * 0.12
    const joints: Joint[] = Array.from({ length: 8 }, (_, n) => {
      const s = n / 7
      const place = 0.06 + k * 0.98 + (s - 0.5) * long
      return { ...at(clamp(place, 0.04, 1), (i % 2 ? 1.3 : -1.3) + Math.sin(place * 14 - time * 5) * 0.8), w: 2.3 * Math.sin(Math.PI * s ** 0.7) * Math.min(1, k * 6, (1 - k) * 6), lit: 0 }
    })
    band(() => g, joints, ({ w }) => w, i % 2 ? third : second, 1)
  }
  if (close) wind(g, at, [body, body], [third, second], time * 0.6)
}

/** Thin sparks that jump over parts of the blade, another way every few frames, and now and then one that leaps off it. */
const crackle = (g: Pen, at: BladePoint, veins: readonly Vein[], time: number) => {
  for (const [n, { kind, color, core, rim = 0x08080b }] of veins.entries()) {
    if (kind !== 'bolt') continue
    const beat = Math.floor(time * 15) + n * 31
    const thick = color === DARK.body ? 2 : 1.5
    const from = 0.1 + dice(beat, 1) * 0.4
    const to = Math.min(1.08, from + 0.35 + dice(beat, 2) * 0.4)
    const lines = [course((k, off) => at(from + (to - from) * k, off), beat, 3, 7, thick)]
    if (dice(beat, 4) > 0.55) {
      const [foot, way] = [at(from + (to - from) * dice(beat, 5)), dice(beat, 6) > 0.5 ? 1 : -1]
      lines.push(course((k, off) => ({ x: foot.x - foot.on[1] * way * k * 17 + foot.on[0] * (k * 9 + off), y: foot.y + foot.on[0] * way * k * 17 + foot.on[1] * (k * 9 + off) }), beat + 9, 1, 5, thick * 0.7))
    }
    spark(() => g, lines, { rim, body: color, core }, 0.8)
  }
}

/** Covers a sword in what it is imbued with. */
export const wear = (g: Pen, add: Add, at: BladePoint, { coat, veins, ink, close = false, sheds: own }: Dress, time: number) => {
  if (ink) inkSword(g, at, ink, time, close)
  if (coat?.fire) burnSword(g, at, coat.fire, time)
  // Petals come off a sword that has taken on their colors
  if (own && coat) {
    band(() => g, lined(at, () => 2), ({ w }) => w, 0x08080b, 1)
    band(() => g, lined(at, () => 1.1), ({ w }) => w, coat.core!, 1)
    band(() => g, lined(at, () => 0), ({ w }) => w, coat.color!, 1)
    wind(g, at, [0x08080b, 0x08080b], [coat.core!, own.tints.at(-1)!], time)
    leaf(add, at, own.tints, time)
  }
  crackle(g, at, veins, time)
}

/** Seconds from one bit that comes off such a sword to the next. */
export const shedsEvery = ({ coat, ink, sheds: own }: Dress) => (own ? 0.07 : coat?.fire ? 0.04 : ink ? 0.09 : 0.12)
/** One of them. `vx` is how fast whoever holds the sword moves. */
export const drip = (add: Add, at: BladePoint, { coat, veins, ink, sheds: own }: Dress, face: number, vx: number) => {
  const from = at(0.2 + Math.random() * 0.8)
  const vein = veins[Math.floor(Math.random() * veins.length)]
  if (own) add({ key: own.key, x: from.x, y: from.y, life: 0.7, from: 0.5, to: 0.15, vx: -face * 30 + (Math.random() - 0.5) * 60, vy: -20 + Math.random() * 40, gravity: 60, rotate: Math.random() * 6, spin: (Math.random() - 0.5) * 8, tint: own.tints[Math.floor(Math.random() * own.tints.length)], fade: 0.5, depth: 12.1 })
  else if (coat?.fire) {
    // Embers come off both of its edges and rise, each on its own way
    const [side, small] = [Math.random() < 0.5 ? 1 : -1, Math.random()]
    const edge = at(0.08 + Math.random() * 0.92, side * 3)
    add({ key: coat.fire === BLACK_FIRE && small > 0.5 ? 'emberBlack' : 'ember', x: edge.x, y: edge.y, life: 0.45 + Math.random() * 0.45, from: 0.2 + small * 0.2, to: 0.04, vx: -edge.on[1] * side * 40 - vx * 8 + (Math.random() - 0.5) * 50, vy: edge.on[0] * side * 25 - 45 - Math.random() * 45, gravity: -60, rotate: Math.random() * 6, spin: (Math.random() - 0.5) * 8, fade: 0.5, depth: 12.1 })
  } else if (vein?.kind === 'ink') add({ key: 'streak', x: from.x, y: from.y, life: 0.5, from: 0.13, to: 0.05, tall: 2, rotate: Math.PI / 2, vx: vx * 12, gravity: 620, tint: vein.color, fade: 0.5, depth: 12.1 })
  else if (ink) add({ key: ink === INKS ? ['blot', 'blotRed', 'blotWhite'][Math.floor(Math.random() * 3)]! : 'blot', x: from.x, y: from.y + 3, life: 0.55, from: 0.2 + Math.random() * 0.1, to: 0.08, wide: 0.75, tall: 1.4, vx: vx * 12, gravity: 720, fade: 0.7, depth: 12.1 })
}
