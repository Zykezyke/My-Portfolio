import { blazes, burntQuills, burntTo, FIRE, licks, QUILL, quill, sparkOf, type Heat } from '../../../powers/feathers'
import { clamp, sprite } from '../../../powers/kit'
import { band, dice, type Joint } from './bolts'
import { BLACK_FIRE, FIRE as SWORD_FIRE } from './coats'
import type { Effect } from './effects'
import { backOf, type Look, type Pose } from './figure'
import type { Fire, Pen } from './smears'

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

/** The wing is one piece in six parts, from the shoulder out to its tip: which way each points, in degrees above straight back, and how long and how wide it is.
    Every part brings its own stretch of the arm along, so they always fit together. */
const PARTS = [[-52, 34, 7.6], [-34, 42, 8.6], [-16, 49, 9.4], [2, 56, 9.8], [20, 62, 9.6], [38, 67, 8.8]] as const
export const WING = PARTS.length
/** The arm they grow from: straight back, and up. */
const armAt = (k: number) => [34 * k ** 1.25, 34 * Math.sin(k * 1.25)] as const
const INKY = { rim: 0xc9c3ba, fill: 0x0c0b10, shaft: 0x6d6876 } as const
const flamesOf: Record<Blaze, Fire> = { fire: SWORD_FIRE, awake: { edge: 0xd2400f, deep: 0xf0671c, mid: 0xffab33, bright: 0xfff0a0 }, black: BLACK_FIRE }

/** From one color to another. */
const between = (a: number, b: number, k: number) => {
  const mix = (shift: number) => Math.round(((a >> shift) & 255) + (((b >> shift) & 255) - ((a >> shift) & 255)) * k) << shift
  return mix(16) | mix(8) | mix(0)
}
/** One beat of the wing, `t` seconds after it began: up, hard down, and back to rest. */
const BEAT = 0.52
const beating = (t: number) => {
  const ease = (k: number) => k * k * (3 - 2 * k)
  if (t < 0.07) return 0.6 * ease(t / 0.07)
  if (t < 0.19) return 0.6 - 1.65 * ease((t - 0.07) / 0.12)
  return t < BEAT ? -1.05 * (1 - ease((t - 0.19) / (BEAT - 0.19))) : 0
}

interface Worn {
  /** How far each part has grown. */
  grown: readonly number[]
  /** Which way the beat carries it, from -1, all the way down, to 1. */
  flap: number
  /** How much of the fire is left, and how far it has spread out from the shoulder. */
  heat: number
  caught: number
  blaze: Blaze
  clock: number
}
/** The wing on one side of the body. The other one is behind it, darker, and a little further ahead. */
const drawWing = (g: Pen, { x, y, lean, face }: Back, { grown, flap, heat, caught, blaze, clock }: Worn, behind: boolean) => {
  const size = behind ? 0.8 : 0.9
  const turn = lean * face * 0.6 + flap * 0.95 + (behind ? 0.34 : 0) + Math.sin(clock * 2.1 + (behind ? 0.5 : 0)) * 0.04
  const put = (u: number, v: number, by = turn) => {
    const [cos, sin] = [Math.cos(by), Math.sin(by)]
    return [x - face * ((u * cos - v * sin) * size - (behind ? 5 : 0)), y - (u * sin + v * cos) * size] as const
  }
  const fire = flamesOf[blaze]
  const parts = PARTS.map(([angle, long, half], i) => {
    const k = grown[i]!
    // Springs out a little too far, and settles
    const reach = k === 0 ? 0 : long * (1 + 1.9 * (k - 1) ** 3 + 0.9 * (k - 1) ** 2)
    const [u, v] = armAt((i + 0.6) / WING)
    // The outer ones lag behind a beat
    const a = (angle * Math.PI) / 180 - flap * 0.1 * i
    const curl = 0.12 - flap * 0.3
    const at = (n: number) => put(u + Math.cos(a + curl * n) * reach * n, v + Math.sin(a + curl * n) * reach * n)
    const joints: Joint[] = Array.from({ length: 11 }, (_, n) => {
      const s = n / 10
      const [jx, jy] = at(s)
      return { x: jx, y: jy, w: k * half * size * Math.min(1, 0.6 + s * 1.2) * Math.min(1, ((1 - s) / 0.3) ** 0.6), lit: 0 }
    })
    const burns = heat * clamp(caught * 1.8 - i / WING)
    return { i, k, joints, at, burns, reach }
  }).filter(({ k }) => k > 0)
  const arm = (i: number): Joint[] => Array.from({ length: 5 }, (_, n) => {
    const [ax, ay] = put(...armAt((i + (n / 4) * 1.15) / WING))
    return { x: ax, y: ay, w: size * (4.6 - (i + n / 4) * 0.45), lit: 0 }
  })
  const all = (color: (burns: number) => number, more: number) => {
    // The outermost lies at the bottom, as on a real wing
    for (const { i, joints, burns } of [...parts].reverse()) {
      band(() => g, joints, ({ w }) => (w > 0.2 ? w : 0) + more, color(burns), 1)
      band(() => g, arm(i), ({ w }) => w + more, color(burns), 1)
    }
  }
  const dim = (color: number) => (behind ? between(color, 0x08080b, 0.4) : color)
  // Fire stands on it, behind the feathers, higher the more of it is left
  const tongues = (color: number, share: number) => {
    for (const { i, at, burns, reach } of parts) {
      if (burns < 0.03) continue
      for (const n of [0, 1, 2]) {
        const seed = i * 3 + n
        const [fx, fy] = at([0.45, 0.76, 0.98][n]!)
        const tall = (13 + dice(seed, 1) * 10 + reach * 0.09) * burns ** 0.7 * (0.75 + 0.25 * Math.sin(clock * 11 + seed * 1.9)) * share
        const joints: Joint[] = Array.from({ length: 6 }, (_, m) => {
          const s = m / 5
          return { x: fx - face * s * tall * 0.4 + Math.sin(s * 4 - clock * 9 + seed * 1.3) * 3 * s, y: fy + 3 - s * tall, w: 5.4 * share * Math.min(1, burns * 2) * (1 - s) ** 0.75 * Math.min(1, 0.7 + s), lit: 0 }
        })
        band(() => g, joints, ({ w }) => w, dim(color), 1)
      }
    }
  }
  if (heat > 0) {
    tongues(fire.edge, 1.18)
    tongues(blaze === 'black' ? fire.mid : fire.mid, 0.92)
    tongues(fire.bright, 0.5)
  }
  all((burns) => dim(between(INKY.rim, 0x08080b, Math.min(1, burns * 2))), 1.2)
  for (const { i, joints, burns, at } of [...parts].reverse()) {
    // Like the sword: a burning edge, and what is left of the feather between
    const lit = Math.min(1, burns * 2.2)
    const tone = (inky: number, hot: number) => dim(between(inky, hot, lit))
    band(() => g, joints, ({ w }) => (w > 0.2 ? w + 0.7 : 0), dim(between(INKY.rim, fire.edge, lit)), 1)
    band(() => g, joints, ({ w }) => w, tone(INKY.fill, blaze === 'black' ? fire.edge : fire.bright), 1)
    band(() => g, joints, ({ w }) => Math.max(0, w - 1.5 * lit), tone(INKY.fill, fire.mid), 1)
    band(() => g, joints, ({ w }) => Math.max(0, w * (0.72 + 0.1 * Math.sin(clock * 7 + i)) - 1.4 * lit), tone(INKY.fill, fire.deep), 1)
    const shaft: Joint[] = [0.1, 0.35, 0.6, 0.88].map((n, m) => {
      const [sx, sy] = at(n)
      return { x: sx, y: sy, w: [0.9, 0.8, 0.6, 0][m]!, lit: 0 }
    })
    band(() => g, shaft, ({ w }) => w, tone(INKY.shaft, fire.bright), 1)
    band(() => g, arm(i), ({ w }) => w, tone(INKY.fill, fire.mid), 1)
    band(() => g, arm(i), ({ w }) => w * 0.35, tone(INKY.shaft, fire.bright), 1)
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
  /** Seconds since the last beat began, and since the fire caught. */
  let [beat, caught] = [BEAT, 0]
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
    /** Shows the wings, `count` parts of them, and whatever has come off. `heat` is how much of the fire that burns them is left, from 1 down to 0.
        `clock` stands still for visitors who want no movement. */
    draw: (g: Pen, add: Add, dt: number, clock: number, back: Back | null, count: number, heat: number, blaze: Blaze) => {
      beat += dt
      caught = heat > 0 ? Math.min(1, caught + dt * 2.6) : 0
      grown.forEach((k, i) => (grown[i] = i < count ? Math.min(1, k + dt * 5) : 0))
      if (back && count > 0) {
        // It flares up as it catches fire
        const worn = { grown, flap: beating(beat), heat: heat * (1 + 0.7 * Math.sin(Math.PI * caught)), caught, blaze, clock }
        drawWing(g, back, worn, true)
        const parts = drawWing(g, back, worn, false)
        if (heat > 0 && dt > 0 && Math.random() < dt * (10 + 34 * heat)) {
          const { at } = parts[Math.floor(Math.random() * parts.length)]!
          const [x, y] = at(0.4 + Math.random() * 0.6)
          add({ key: blaze === 'black' && Math.random() < 0.5 ? 'emberBlack' : 'ember', x, y, life: 0.5 + Math.random() * 0.4, from: 0.2 + Math.random() * 0.22, to: 0.04, vx: -back.face * (20 + Math.random() * 50), vy: -50 - Math.random() * 60, gravity: -50, rotate: Math.random() * 6, spin: 4, fade: 0.5, depth: 12.1 })
        }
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
    /** One beat of the wings. */
    flap: () => {
      if (beat > 0.12) beat = 0
    },
    /** A charged attack takes `count` of them along, and they come off along its way. */
    shed: (x: number, y: number, dx: number, dy: number, count: number, blaze: Blaze | null, wait: number) => {
      const far = Math.hypot(dx, dy) || 1
      for (let i = 0; i < count; i++) {
        const k = (i + 0.7) / (count + 0.4)
        const side = i % 2 ? 1 : -1
        const speed = 130 + ((i * 37) % 60)
        loose.push({
          x: x + dx * k - (dy / far) * side * 12, y: y + dy * k + (dx / far) * side * 12, vx: (dx / far) * speed - (dy / far) * side * 90, vy: (dy / far) * speed + (dx / far) * side * 90 - 70,
          size: 50 + ((i * 29) % 14), turn: Math.atan2(dy, dx) + side * 0.35, age: -wait - k * 0.06, lasts: (blaze ? 1.15 : 0.85) + (i % 3) * 0.14, seed: i, blaze,
        })
      }
    },
    clear: () => {
      loose = []
      grown.fill(0)
    },
  }
}
