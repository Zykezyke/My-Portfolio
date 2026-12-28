import type { Blade } from '../../../content/sections'
import { clamp, lerp, type Ctx } from '../../../powers/kit'
import { kits } from '../rules/blades'
import type { Slot } from '../rules/realms'
import { COMPANY } from '../sim/combat'
import { BED, bedReach } from '../sim/abilities'
import { DRAW, finalSlashes, slashes } from '../sim/player'
import { ECLOSION } from '../rules/pool'
import { detailOf, drawArt, drawSheet, FRAME, mixColor, toNumber, type Sheet } from './art'
import { ascendedFlourish, hanging, severing } from './ascended'
import { bedSpot, LILIES } from './bed'
import { createBody } from './body'
import { band, BLUE, createBolts } from './bolts'
import { chargeOf, FLURRY } from '../rules/charge'
import { castTrack } from './casts'
import { gathering, letGo, stabbing, stabs } from './charge'
import { BLACK, coatSword, dresses, drip, onBlade, sheds, shedsEvery, STROKES, wear, type BladePoint, type Dress } from './coats'
import type { Effect } from './effects'
import { blend, drawFigure, type Pose } from './figure'
import { palettes, playerLook } from './looks'
import { flourish, sweepOf } from './moves'
import { ready, readyBreath, stand } from './poses'
import { createQuills, onBack, type WingMove } from './quills'
import { drawPeerless, peerlessDetail } from './peerless'
import { bow, createSmears, sample, spike, type Pen } from './smears'
import { drawWings } from './stagecraft'
import { copyStrips } from './strips'
import { ringOf, SEGMENTS } from './garden'
import { along } from './tracks'

/* The start page's fighter goes through what the chosen blade can do, one technique after another, with the
   game's own pictures, gestures and imbued swords, and last of all with the sword covered in its power. Nothing here depends on the game itself: it is a plain canvas. */

const TICK = 1 / 60
/** Seconds each technique is shown for once it takes effect. */
const lengths: Record<Blade, readonly [number, number, number]> = {
  enten: [1, 2.1, 2.6],
  kuregumo: [1.3, 2.4, 2.4],
  tobimune: [1.8, 2.3, 2.4],
  magatsumi: [2, 2.1, 3.1],
  koyoi: [2.6, 2.3, 2.7],
  kumeyuri: [2, 2.3, 2.9],
}
/** Seconds of gathering strength before the charged attack. */
const GATHERS = 1.3
/** Seconds of rest between two acts. */
const REST = 0.9
/** Seconds of the last act, in which the sword is covered in what it can be imbued with, and before its end that this blinks. */
const DRESSED = 2.9
const BLINKS = 0.6
/** In front of the fighter, or behind. */
const FRONT = 12

/** One moment of a technique. Forwards is to the right, and up is negative, whichever way the fighter faces. */
interface Beat {
  /** Seconds since it took effect, and since the last picture. */
  u: number
  dt: number
  /** Whether this many seconds have just gone by. */
  at: (seconds: number) => boolean
  /** Whether a decorative bit that comes `often` times a second is due. */
  now: (often: number) => boolean
  add: (e: Effect) => void
  /** Lightning, from one point to another. */
  bolt: ReturnType<typeof createBolts>['add']
  /** Draws lines behind the fighter, for this picture only. */
  behind: Pen
  /** Shows a copy of the fighter: where, how many seconds into its slashes, and how clearly. */
  copy: (x: number, since: number, alpha: number) => void
  /** Moves the fighter from where they stand, or hides them. */
  stand: (x: number, seen?: boolean) => void
}
type Technique = (b: Beat) => void

const beats = (u: number) => Math.floor(u * 12) % 2 === 0
const stray = (i: number, n: number) => ((i * n) % 97) / 97
/** Fades something that lasts in at the start and out at the end. */
const through = (u: number, lasts: number, edge = 0.25) => clamp(Math.min(u, lasts - u) / edge)

/** Thrown out from one point on every side. */
const scatter = ({ add }: Beat, key: string, count: number, x: number, y: number, speed: number, size: number, life = 0.7, gravity = 300, tint?: number) => {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + stray(i, 31)
    const v = speed * (0.5 + stray(i, 53) * 0.6)
    add({ key, x, y, life: life * (0.7 + stray(i, 17) * 0.4), from: size * (0.7 + stray(i, 41) * 0.5), to: size * 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, gravity, rotate: a, spin: (stray(i, 23) - 0.5) * 10, tint })
  }
}
/** Round the fighter, passing in front and behind. */
const around = ({ u, add }: Beat, keys: readonly string[], count: number, far: number, size: number, turns: number, alpha: number, facing = false) => {
  for (let i = 0; i < count; i++) {
    const a = u * turns + (i / count) * Math.PI * 2
    add({ key: keys[i % keys.length]!, x: Math.cos(a) * far, y: -48 + Math.sin(a) * far * 0.32, life: 0, from: size, alpha, fade: 1, rotate: facing ? Math.atan2(Math.cos(a) * 0.32, -Math.sin(a)) : a, depth: Math.sin(a) > 0 ? FRONT : 6 })
  }
}

const techniques: Record<Blade, readonly [Technique, Technique, Technique]> = {
  enten: [
    // A slash of wet ink, which runs dry behind it and drips
    (b) => {
      if (b.at(0)) b.add({ key: 'halo', x: 34, y: -46, life: 0.3, from: 0.1, to: 0.42, wide: 0.5, fade: 0.2 })
      if (b.u >= 0.95) return
      const x = 24 + b.u * 330
      b.add({ key: beats(b.u) ? 'inkSlash' : 'inkSlash2', x, y: -48, life: 0, from: 0.7, alpha: through(b.u, 0.95, 0.12), fade: 1, depth: FRONT + 1 })
      if (b.now(34)) {
        const i = Math.floor(b.u * 60)
        b.add({ key: 'blot', x: x - 46, y: -48 + (stray(i, 37) - 0.5) * 84, life: 0.5, from: 0.2 + stray(i, 53) * 0.16, to: 0.05, wide: 0.75, tall: 1.5, vx: 50, vy: 10, gravity: 460, fade: 0.6, depth: FRONT })
      }
    },
    // Swallows whatever comes, then throws it back
    (b) => {
      for (const [i, from] of [0.1, 0.45, 0.8].entries()) if (b.at(from)) b.add({ key: 'arrow', x: 190, y: -74 + i * 22, life: 0.32, from: 0.9, vx: -440, fade: 1, flip: true })
      if (b.u < 1.35) {
        const gulp = [0.42, 0.77, 1.12].some((t) => b.u > t && b.u < t + 0.12) ? 0.16 : 0
        b.add({ key: 'fishRed', x: 42 + Math.cos(b.u * 5) * 9, y: -50 + Math.sin(b.u * 5) * 16, life: 0, from: 0.66 + gulp, alpha: clamp(b.u / 0.15), fade: 1, rotate: Math.sin(b.u * 5) * 0.35, depth: FRONT })
      }
      for (const t of [0.42, 0.77, 1.12]) if (b.at(t)) b.add({ key: 'halo', x: 46, y: -50, life: 0.3, from: 0.1, to: 0.34, tint: 0xff8f80, fade: 0.3 })
      if (b.at(1.35)) {
        b.add({ key: 'fishRed', x: 50, y: -50, life: 0.7, from: 1.25, vx: 420, fade: 0.7 })
        b.add({ key: 'ring', x: 40, y: -50, life: 0.4, from: 0.95, to: 0.15, tint: 0xff6a50, fade: 0.6 })
        b.add({ key: 'ring', x: 40, y: -50, life: 0.5, delay: 0.08, from: 0.2, to: 1, tint: 0xff8f80, fade: 0.2 })
        for (let i = 0; i < 9; i++) {
          const a = -Math.PI / 2 + (i / 8 - 0.5) * 2.6
          b.add({ key: 'drop', x: 40, y: -50, life: 0.5, from: 0.7, to: 0.3, vx: Math.cos(a) * 260, vy: Math.sin(a) * 300, gravity: 900, tint: 0xff6a50, fade: 0.5 })
        }
        for (let i = 0; i < 5; i++) b.add({ key: 'streak', x: 60, y: -80 + i * 15, life: 0.4, from: 0.7, to: 1.3, vx: 380 + stray(i, 29) * 160, fade: 0.3 })
      }
    },
    // Three inks run over the sword, and goldfish come with them
    (b) => {
      if (!b.at(0)) return
      b.add({ key: 'ring', x: 0, y: -46, life: 0.6, from: 0.2, to: 1.1, fade: 0.2 })
      for (const [i, key] of ['blot', 'blotRed', 'blotWhite'].entries()) scatter(b, key, 7, 0, -46, 240 + i * 40, 0.5, 0.8)
    },
  ],
  kuregumo: [
    // Struck from the sky, and what is left of it crawls away over the ground
    (b) => {
      for (const [i, [t, x]] of ([[0, 66], [0.18, 122], [0.38, -78], [0.56, 92]] as const).entries())
        if (b.at(t)) {
          b.bolt([x + (stray(i, 61) - 0.5) * 150, -430], [x, 4], { width: 6.5, life: 0.36, bursts: 58 })
          for (const way of [-1, 1]) b.bolt([x + way * 8, 2], [x + way * (56 + stray(i, 29) * 40), -6 - stray(i, 43) * 26], { width: 2, life: 0.28 })
          b.add({ key: 'ring', x, y: 4, life: 0.32, from: 0.08, to: 0.42, tall: 0.22, fade: 0.2, tint: BLUE.body, depth: 9 })
          b.add({ key: 'dust', x, y: -8, life: 0.7, from: 0.08, to: 0.3, vy: -20, alpha: 0.5, fade: 0.1, depth: 7 })
        }
    },
    // Ice runs along the ground, both ways, and stands for a moment
    (b) => {
      for (let i = 0; i < 9; i++) {
        const t = i * 0.07
        if (b.u < t || b.u > 2.2) continue
        const [grown, gone] = [1 - (1 - clamp((b.u - t) / 0.16)) ** 3, clamp((2.2 - b.u) / 0.3)]
        const x = (i % 2 ? -1 : 1) * (34 + Math.floor(i / 2) * 27)
        b.add({ key: 'spike', x, y: 5, life: 0, from: 0.55 + stray(i, 37) * 0.3, tall: grown * gone, alpha: gone, fade: 1, originY: 0.9, rotate: (x > 0 ? 1 : -1) * 0.12, depth: i % 3 ? 7 : FRONT })
        if (b.at(t)) scatter(b, 'drop', 3, x, -10, 150, 0.6, 0.5, 500)
      }
      if (b.at(2.05)) for (let i = 0; i < 9; i++) scatter(b, 'shard', 2, (i % 2 ? -1 : 1) * (34 + Math.floor(i / 2) * 27), -22, 190, 0.7, 0.6, 700)
    },
    // Rain, a whirl at the feet, and then the wave
    (b) => {
      const alpha = through(b.u, 2.4)
      if (alpha > 0) b.add({ key: 'pool', x: 0, y: 5, life: 0, from: 0.4 + 0.02 * Math.sin(b.u * 6), alpha, fade: 1, depth: 4 })
      if (b.u < 2.2)
        for (let i = 0; i < 16; i++) {
          const fall = (b.u * (1.5 + stray(i, 13)) + stray(i, 61)) % 1
          b.add({ key: 'streak', x: -130 + stray(i, 83) * 270 - fall * 24, y: -175 + fall * 175, life: 0, from: 0.34, tall: 0.4, alpha: 0.6 * alpha, fade: 1, rotate: 1.72, depth: i % 2 ? 6 : FRONT })
        }
      if (b.at(0.25)) b.add({ key: 'flood', x: -110, y: -32, life: 1.1, from: 0.95, vx: 300, fade: 0.75, depth: 6 })
      if (b.u > 0.25 && b.u < 1.2 && b.now(26)) b.add({ key: 'drop', x: -90 + (b.u - 0.25) * 300, y: -70 - stray(Math.floor(b.u * 50), 47) * 30, life: 0.6, from: 1, to: 0.4, vx: 120, vy: -90, gravity: 600, rotate: b.u * 7 })
    },
  ],
  tobimune: [
    // Gone in a burst of feathers, and back behind the cut
    (b) => {
      const away = b.u < 0.24 || (b.u > 1.2 && b.u < 1.4)
      b.stand(b.u < 0.24 || b.u > 1.4 ? 0 : 76, !away)
      for (const [t, x] of [[0, 0], [0.24, 76], [1.2, 76], [1.4, 0]] as const)
        if (b.at(t)) {
          scatter(b, 'feather', t === 0 ? 14 : 9, x, -46, 240, 0.85, 1, 180)
          b.add({ key: 'dust', x, y: -40, life: 0.4, from: 0.1, to: 0.42, alpha: 0.6, fade: 0.1, depth: 7 })
        }
      if (b.at(0.03)) for (let i = 0; i < 4; i++) b.add({ key: i % 2 ? 'crow' : 'crow2', x: 8, y: -56, life: 0.9, from: 0.42, to: 0.28, vx: (i - 1.5) * 90, vy: -120 - stray(i, 41) * 80, flip: i < 2, fade: 0.4 })
      if (b.at(0.24)) for (const s of [-1, 1]) b.add({ key: 'streak', x: 82, y: -48, life: 0.34, from: 2, to: 2.7, rotate: s * 0.5, fade: 0.3, depth: FRONT + 1 })
    },
    // The owl looks down
    (b) => {
      const alpha = through(b.u, 2.3)
      const open = clamp(b.u / 0.22)
      const blink = b.u > 1.35 && b.u < 1.5 ? 0.15 : 1
      if (alpha > 0) for (const s of [-1, 1]) b.add({ key: 'eye', x: 12 + s * 58, y: -140, life: 0, from: 0.56, tall: open * blink, alpha, fade: 1, flip: s < 0, depth: 3 })
      if (b.at(0.1)) b.add({ key: 'halo', x: 12, y: -110, life: 0.7, from: 0.2, to: 1.1, tint: 0xecc44a, alpha: 0.7, fade: 0.2, depth: 3 })
      if (b.u < 1.9 && b.now(9)) b.add({ key: 'feather', x: -110 + stray(Math.floor(b.u * 30), 59) * 230, y: -160, life: 1.3, from: 0.7, to: 0.5, vx: -18, vy: 70, gravity: 40, rotate: b.u * 5, spin: 2, fade: 0.6, depth: b.u % 0.2 > 0.1 ? 5 : FRONT })
    },
    // Fire runs over the wings as it is called, and on over the sword
    (b) => {
      if (b.at(0)) {
        for (let i = 0; i < 12; i++) {
          const side = (i / 11 - 0.5) * 2
          b.add({ key: i % 2 ? 'flame' : 'flame2', x: side * 50, y: -20, life: 0.45 + (i % 3) * 0.1, from: 0.6, to: 0.1, vx: side * 170, vy: -150 + Math.abs(side) * 80, gravity: 160, flip: i % 3 === 0, fade: 0.4 })
        }
        b.add({ key: 'ring', x: 0, y: -50, life: 0.5, from: 0.2, to: 1, fade: 0.2 })
      }
    },
  ],
  magatsumi: [
    // One small dragonfly, then two, then three great ones: what it grows into
    (b) => {
      const waves = [[0, 1, 0.34], [0.62, 2, 0.6], [1.3, 3, 0.92]] as const
      for (const [from, count, size] of waves) {
        if (b.at(from)) {
          b.add({ key: 'mark', x: 78, y: -56, life: 0.2, from: size * 2, to: 0.3, rotate: 0.4 })
          b.add({ key: 'ring', x: 74, y: -56, life: 0.35, from: 0.08, to: size * 0.6, wide: 0.4, fade: 0.2 })
        }
        for (let i = 0; i < count; i++) {
          const since = b.u - from - i * 0.08
          if (since < 0 || since > 0.55) continue
          const [x, y] = [50 + since * 600, -56 + [0, -26, 24][i]!]
          b.add({ key: beats(b.u * 2) ? 'dragonfly' : 'dragonfly2', x, y, life: 0, from: size, alpha: through(since, 0.55, 0.06), fade: 1, depth: FRONT + 1 })
          b.add({ key: 'streak', x: x - 50, y, life: 0.16, from: size * 1.5, to: 0.3, wide: 1.7, fade: 0.1 })
          if (count === 3) b.add({ key: 'slash2', x: x + 26, y, life: 0, from: 0.36, alpha: through(since, 0.55, 0.06), fade: 1, depth: FRONT })
        }
      }
    },
    // At its best the centipede closes in around the player, folds into one point, and bursts
    (b) => {
      const closed = 0.95
      if (b.at(0)) scatter(b, 'rock', 8, 0, -6, 240, 0.24, 0.7, 800)
      if (b.u < closed)
        for (let i = SEGMENTS - 1; i >= 0; i--) {
          const { x, y, rotate, near, size } = ringOf(b.u / closed, i, 270)
          b.add({ key: i ? 'segment' : 'segmentHead', x: x * 0.52, y: -52 + (y + 52) * 0.62, life: 0, from: size * 0.72, alpha: clamp(b.u / 0.1), fade: 1, rotate, depth: near ? FRONT : 6 })
        }
      if (b.at(closed)) {
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2
          b.add({ key: 'segment', x: Math.cos(a) * 26, y: -48 + Math.sin(a) * 14, life: 0.55, from: 1.1, to: 0.6, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, rotate: a, fade: 0.4 })
        }
        for (const [i, size] of [0.7, 1, 1.25].entries()) b.add({ key: 'ring', x: 0, y: -46, life: 0.45 + i * 0.08, delay: i * 0.05, from: 0.15, to: 1.4 * size, fade: 0.25, tint: i === 1 ? 0xffffff : undefined })
        // One round cut: crescents side by side that open into a whole circle
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2
          b.add({ key: 'slash2', x: Math.cos(a) * 34, y: -48 + Math.sin(a) * 34, life: 0.34, from: 0.35, to: 0.8, wide: 0.55, vx: Math.cos(a) * 360, vy: Math.sin(a) * 360, rotate: a, fade: 0.35 })
        }
      }
    },
    // The garden: flowers first, then the dark under them, then what reaches out of it
    (b) => {
      const lasts = 3.1
      const alpha = through(b.u, lasts)
      if (alpha > 0) {
        const dark = clamp((b.u - 0.8) / 0.5)
        if (dark > 0) b.add({ key: 'kodoku', x: 0, y: 7, life: 0, from: 0.46 * dark * (1 + 0.02 * Math.sin(b.u * 5)), tall: 1.25, alpha: alpha * dark, fade: 1, depth: 3 })
        const names = ['sprout', 'iris', 'fern', 'bud', 'briar', 'spiderlily', 'iris'] as const
        for (let i = 0; i < 15; i++) {
          const off = (i / 14 - 0.5) * 2
          const since = b.u - Math.abs(off) * (Math.abs(off) > 0.5 ? 1.1 : 0.4)
          if (since < 0) continue
          const grown = Math.min(1, since / 0.35)
          const up = 1 + 2.4 * (grown - 1) ** 3 + 1.4 * (grown - 1) ** 2
          b.add({ key: names[(i * 5) % 7]!, x: off * 142, y: 3, life: 0, from: 0.42 + stray(i, 41) * 0.3, tall: Math.max(0.02, up * Math.min(1, alpha * 1.5)), alpha, fade: 1, originY: 0.97, rotate: Math.sin(b.u * 2.2 + i) * 0.07 + off * 0.12, depth: i % 3 ? 5 : FRONT })
        }
        for (let i = 0; i < 6; i++) {
          // Life drawn out of the ground, into the fighter
          const k = (b.u * 0.9 + i / 6) % 1
          const x = Math.cos(i * 2.4) * 125 * (1 - k)
          b.add({ key: 'mote', x, y: lerp(4, -62, k ** 1.6), life: 0, from: 0.75 - k * 0.45, alpha: alpha * dark * Math.sin(k * Math.PI), fade: 1, rotate: Math.atan2(-66, -x), depth: i % 2 ? FRONT : 6 })
        }
      }
      for (const [i, x] of [-104, 64, 112, -52].entries()) if (b.at(1.5 + i * 0.22)) b.add({ key: 'tendril', x, y: 6, life: 0.8, from: 0.5, to: 0.86, originY: 0.98, flip: i % 2 === 0, rotate: x * 0.002, fade: 0.55, depth: i % 2 ? FRONT : 5 })
      if (b.at(0.02)) b.add({ key: 'ring', x: 0, y: 4, life: 0.7, from: 0.2, to: 1.3, tall: 0.2, fade: 0.2, depth: 4 })
      if (b.at(2.1)) b.add({ key: 'halo', x: 0, y: -50, life: 0.5, from: 0.7, to: 0.1, tint: 0x9be0bd, fade: 0.6 })
    },
  ],
  koyoi: [
    // Lilies open one after another ahead, every other one up on a long stalk, and burst
    (b) => {
      const [reach, ahead, bursts] = [bedReach(1) * 0.62, 78, 2]
      const gone = clamp((bursts + 0.25 - b.u) / 0.25)
      const swell = b.u > bursts - 0.22 ? 1 + Math.sin(b.u * 40) * 0.1 : 1
      for (let i = 0; i < LILIES; i++) {
        const { off, high, size } = bedSpot(i, reach)
        const from = (Math.abs(off) / reach) * BED.creeps * TICK
        const open = clamp((b.u - from) / 0.2)
        const grown = 1 - (1 - open) ** 3 + Math.sin(open * Math.PI) * 0.25
        if (open === 0 || gone === 0) continue
        const sway = Math.sin(b.u * 2.4 + i * 1.7)
        const [root, x, y] = [ahead + off * 0.93, ahead + off + sway * 3, -high * 0.82 * grown]
        // The stalk bends with its flower
        const tall = i % 2 === 1
        for (const [wide, color] of tall ? ([[4.4, 0x08080b], [2, 0x9dbb8f]] as const) : ([[3, 0x5c7a52]] as const))
          strokeOf(b.behind, Array.from({ length: 7 }, (_, n) => {
            const k = n / 6
            return [root + (x - root) * k * k + Math.sin(k * Math.PI) * (off / reach) * 12, y * k] as const
          }), wide, color, gone * 0.85)
        b.add({ key: 'lily', x, y, life: 0, from: size * 0.8 * grown * swell, tall: 0.72, alpha: gone * 0.9, fade: 1, rotate: sway * 0.12 + (off / reach) * 0.5, tint: i % 4 === 2 ? 0xf6c3d6 : undefined, depth: tall || i % 3 ? 7 : FRONT })
        if (b.at(from + 0.05)) b.add({ key: 'petal', x, y, life: 0.7, from: 0.8, to: 0.3, vx: Math.sign(off) * 90, vy: -170, gravity: 420, spin: 6, rotate: i })
      }
      for (const [i, [x, y]] of ([[ahead - 62, -46], [ahead + 66, -70], [ahead + 6, -118]] as const).entries())
        if (b.at(bursts + i * 0.07)) {
          for (let n = 0; n < 6; n++) {
            const a = (n / 6) * Math.PI * 2 + 0.3
            b.add({ key: 'lily', x: x + Math.cos(a) * 14, y: y + Math.sin(a) * 18, life: 0.42, from: 0.16, to: 0.34, vx: Math.cos(a) * 170, vy: Math.sin(a) * 130, spin: n % 2 ? 2 : -2, rotate: a, fade: 0.35 })
          }
          b.add({ key: 'halo', x, y, life: 0.34, from: 0.15, to: (COMPANY.reach / 125) * 0.7, tint: 0xf6c3d6, fade: 0.2 })
          scatter(b, 'petal', 8, x, y, 380, 0.95, 0.8, 240)
        }
    },
    // A breath, and the pollen blooms
    (b) => {
      if (b.u < 0.4 && b.now(30)) b.add({ key: 'puff', x: 26, y: -58, life: 0.4, from: 0.08, to: 0.22, vx: 190, vy: (stray(Math.floor(b.u * 70), 31) - 0.5) * 50, fade: 0.4 })
      if (b.at(0.32)) {
        b.add({ key: 'puff', x: 96, y: -62, life: 0.75, from: 0.3, to: 1.5, spin: 0.7, fade: 0.5 })
        b.add({ key: 'ring', x: 96, y: -62, life: 0.6, from: 0.1, to: 0.8, fade: 0.2 })
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2
          b.add({ key: 'puff', x: 96, y: -62, life: 1 + stray(i, 19) * 0.4, from: 0.28, to: 0.08, vx: Math.cos(a) * 150, vy: Math.sin(a) * 110, gravity: 90, delay: 0.12, spin: 3, fade: 0.5 })
        }
      }
      // Breathed in again
      const alpha = through(b.u - 0.9, 1.3)
      if (b.u > 0.9 && alpha > 0) {
        around(b, ['puff'], 5, 42, 0.17, 2.6, alpha)
        b.add({ key: 'ring', x: 0, y: -46, life: 0, from: 0.5 + 0.03 * Math.sin(b.u * 6), alpha: 0.7 * alpha, fade: 1, rotate: b.u * 2, depth: 5 })
      }
    },
    // The great lily, overhead
    (b) => {
      const lasts = 2.7
      const alpha = through(b.u, lasts, 0.3)
      const open = 1 - (1 - clamp(b.u / 0.45)) ** 3
      const throb = [0.7, 1.2, 1.7].some((t) => b.u > t && b.u < t + 0.12) ? 1.08 : 1
      if (alpha > 0) {
        b.add({ key: 'lily', x: 0, y: -112, life: 0, from: 1.02 * open * throb, alpha, fade: 1, rotate: Math.sin(b.u * 0.9) * 0.08, depth: 3 })
        around(b, ['petal'], 6, 92, 0.95, 1.7, alpha)
        // Small ones open along the ground, from its stem outwards, and strike together with it
        for (let i = -5; i <= 5; i++) {
          const grown = clamp((b.u - 0.2 - Math.abs(i) * 0.07) / 0.2)
          if (grown > 0) b.add({ key: 'lily', x: i * 34 + Math.sin(b.u * 2 + i * 1.7) * 3, y: 2 - (9 + ((i * 23 + 121) % 11)) * grown, life: 0, from: (0.15 + ((i * 13 + 70) % 7) * 0.012) * grown * (throb > 1 ? 1.35 : 1), tall: 0.72, alpha: 0.75 * alpha, fade: 1, rotate: Math.sin(b.u * 2 + i) * 0.1, depth: i % 2 ? 7 : FRONT })
        }
      }
      for (const [i, t] of [0.7, 1.2, 1.7].entries())
        if (b.at(t)) {
          for (const s of [-1, 1]) b.add({ key: 'streak', x: s * (78 + i * 8), y: -40, life: 0.26, from: 1.7, to: 2.2, rotate: s * (0.9 - i * 0.3), fade: 0.3 })
          scatter(b, 'petal', 7, 0, -110, 230, 0.8, 0.9, 300)
        }
    },
  ],
  kumeyuri: [
    (b) => {
      if (b.at(0)) b.add({ key: 'fan', x: 30, y: -50, life: 0.45, from: 0.45, to: 0.7, rotate: 0.9, spin: 3, vx: 60, fade: 0.4 })
      if (b.u < 0.9 && b.now(15)) {
        const i = Math.floor(b.u * 15)
        b.add({ key: 'haze', x: 34 + stray(i, 23) * 26, y: -34 - stray(i, 43) * 40, life: 1.3, from: 0.12, to: 0.5, vx: 90 + stray(i, 67) * 70, vy: -12, spin: 0.6, alpha: 0.85, fade: 0.3, depth: i % 3 ? FRONT : 6 })
      }
      if (b.u < 1.3 && b.now(8)) b.add({ key: 'cup', x: 40 + stray(Math.floor(b.u * 30), 37) * 80, y: -24, life: 0.8, from: 0.4, vy: -170, vx: 30, gravity: 420, spin: 5, fade: 0.6 })
    },
    // Fans wheel round the dancer
    (b) => {
      const alpha = through(b.u, 2.3)
      if (alpha > 0) around(b, ['fan'], 4, 72, 0.42, 3, alpha)
      for (const t of [0, 0.7, 1.4]) if (b.at(t)) b.add({ key: 'ring', x: 0, y: 2, life: 0.7, from: 1.1, to: 0.15, tall: 0.24, fade: 0.6, depth: 4 })
      if (b.u < 2 && b.now(10)) b.add({ key: 'haze', x: (stray(Math.floor(b.u * 40), 53) - 0.5) * 160, y: -6, life: 0.9, from: 0.06, to: 0.2, vy: -40, alpha: 0.6, fade: 0.2, depth: 6 })
    },
    // One last round for everybody, and copies who join in
    (b) => {
      for (const [i, x] of [-96, 104].entries()) {
        const since = b.u - 0.8 - i * 0.12
        if (since > 0 && since < 1.75) b.copy(x, since, through(since, 1.75, 0.3))
        for (const t of [0, 1.75]) if (b.at(0.8 + i * 0.12 + t)) b.add({ key: 'haze', x, y: -44, life: 0.5, from: 0.2, to: 0.55, alpha: 0.6, fade: 0.2 })
      }
      if (b.u < 0.9 && b.now(16)) {
        const i = Math.floor(b.u * 16)
        b.add({ key: i % 3 ? 'cup' : 'fan', x: -120 + stray(i, 61) * 250, y: -190, life: 0.75, from: i % 3 ? 0.6 : 0.4, vy: 180, gravity: 260, spin: 5 - (i % 9), rotate: i, fade: 0.85, depth: i % 2 ? 6 : FRONT })
      }
      if (b.at(0.7)) {
        for (let i = 0; i < 9; i++) b.add({ key: 'haze', x: (i - 4) * 14, y: -18, life: 1.2, from: 0.15, to: 0.62, vx: (i - 4) * 52, vy: -26 - stray(i, 31) * 40, spin: 0.5, alpha: 0.85, fade: 0.25, depth: i % 2 ? 7 : FRONT })
        b.add({ key: 'ring', x: 0, y: -30, life: 0.6, from: 0.2, to: 1.3, fade: 0.2 })
      }
    },
  ],
}

/** What each sword is covered in once its power is on it, and what goes on around the fighter meanwhile. `u` never starts over here. */
const powers: Record<Blade, { dress: Dress; around: Technique }> = {
  enten: { dress: dresses.threeInks, around: (b) => around(b, beats(b.u) ? ['fishMixed', 'fishMixed2'] : ['fishMixed2', 'fishMixed'], 2, 66, 0.46, 3.6, 1, true) },
  kuregumo: {
    dress: dresses.storm,
    around: (b) => {
      b.add({ key: 'ring', x: 0, y: 0, life: 0, from: 0.42, tall: 0.26, fade: 1, depth: 5.5 })
      if (!b.now(13)) return
      const a = Math.random() * Math.PI * 2
      const to = a + 0.7 + Math.random() * 0.9
      b.bolt([Math.cos(a) * 34, -48 + Math.sin(a) * 44], [Math.cos(to) * 40, -48 + Math.sin(to) * 50], { width: 1.3, life: 0.12 })
    },
  },
  tobimune: {
    dress: dresses.fire,
    around: (b) => {
      if (b.now(9)) b.add({ key: Math.random() < 0.5 ? 'flame' : 'flame2', x: (Math.random() - 0.5) * 210, y: -6, life: 0.5, from: 0.22, to: 0.06, vy: -50, alpha: 0.8, flip: Math.random() < 0.5, depth: 6 })
    },
  },
  // Its final form: black all through, over a wide shadow that ink rises out of
  magatsumi: {
    dress: dresses.plain,
    around: (b) => {
      const breath = Math.sin(b.u * 1.9)
      for (const [i, size] of [1.12, 0.8, 0.5].entries()) b.add({ key: 'gloom', x: 0, y: 3, life: 0, from: size * (1 + breath * 0.035 * (i % 2 ? -1 : 1)), tall: 0.2, alpha: 0.5 + i * 0.2, fade: 1, flip: i === 1, depth: 3 })
      if (!b.now(18)) return
      const [off, size] = [(Math.random() + Math.random() - 1) * 116, 0.22 + Math.random() * 0.42]
      b.add({ key: 'blot', x: off, y: 0, life: 0.8 + Math.random() * 0.7, from: size, to: size * 0.2, tall: 1.25, vx: -off * 0.25, vy: -46 - Math.random() * 78, gravity: -20, spin: (Math.random() - 0.5) * 2, fade: 0.45, depth: Math.random() < 0.35 ? FRONT : 6 })
    },
  },
  koyoi: { dress: dresses.blackLily, around: (b) => b.add({ key: 'lily', x: 0, y: 2, life: 0, from: 0.62, tall: 0.3, fade: 1, depth: 5.5, tint: BLACK }) },
  kumeyuri: { dress: dresses.sake, around: (b) => around(b, ['cup', 'fan'], 4, 64, 0.5, 2, 1) },
}

/** Seconds into the flourish at which each of its slashes begins, and for the final form's. */
const startsOf = ([one, two]: readonly { next: number }[]) => [0, one!.next * TICK, (one!.next + two!.next) * TICK]
const starts = { plain: startsOf(slashes), grown: startsOf(finalSlashes) }

/** A line through points, as wide all along. */
const strokeOf = (g: Pen, points: readonly (readonly [number, number])[], width: number, color: number, alpha: number) =>
  band(() => g, points.map(([x, y]) => ({ x, y, w: width / 2, lit: 0 })), ({ w }) => w, color, alpha)

/** The game's trails are drawn in triangles. Those of one color become one shape here, so no seams show. */
const createPen = () => {
  let shapes: { color: string; path: Path2D }[] = []
  let color = ''
  return {
    clear: () => {
      shapes = []
      color = ''
      return undefined as never
    },
    fillStyle: (value: number, alpha = 1) => {
      const next = `rgba(${value >> 16},${(value >> 8) & 255},${value & 255},${alpha})`
      if (next !== color) shapes.push({ color: (color = next), path: new Path2D() })
      return undefined as never
    },
    fillTriangle: (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => {
      const { path } = shapes.at(-1)!
      path.moveTo(ax, ay)
      path.lineTo(bx, by)
      path.lineTo(cx, cy)
      path.closePath()
      return undefined as never
    },
    draw: (ctx: Ctx) => {
      for (const { color: fill, path } of shapes) {
        ctx.fillStyle = fill
        ctx.fill(path)
      }
    },
  }
}

/** What Emberwing's wings do in each act, and when, in seconds. */
const wingMoves: Record<Slot | 'charge' | 'slashes', readonly (readonly [at: number, move: WingMove])[]> = {
  slashes: [[0.05, 'cut'], [0.4, 'back'], [0.75, 'heavy']],
  0: [[0.12, 'beat'], [0.36, 'beat'], [1.32, 'beat']],
  1: [[0.1, 'spread']],
  2: [[0.1, 'rise']],
  charge: [],
}

interface Act {
  slot: Slot | 'charge' | null
  lasts: number
  /** Seconds from which on the sword is covered in its power, which then goes on into the next act. */
  powered?: number
  /** Tobimune: feathers on its back once this act is over. */
  feathers?: number
  /** Magatsumi's final form, and whether it calls on Black Eclosion. */
  grown?: boolean
  severs?: boolean
}

/** The same picture in another color. */
const tintedWith = (plain: HTMLCanvasElement, color: string) => {
  const made = document.createElement('canvas')
  made.width = plain.width
  made.height = plain.height
  const c = made.getContext('2d')!
  c.drawImage(plain, 0, 0)
  c.globalCompositeOperation = 'multiply'
  c.fillStyle = color
  c.fillRect(0, 0, made.width, made.height)
  c.globalCompositeOperation = 'destination-in'
  c.drawImage(plain, 0, 0)
  return made
}
/** Halfway to white, so the copies keep their own light and dark. */
const copied = (sheet: Sheet, accent: string) => ({ sheet, canvas: tintedWith(sheet.canvas, mixColor(accent, '#ffffff', 0.5)) })

export const createShow = (blade: Blade, density: number) => {
  const art = drawArt(blade)
  if (blade === 'magatsumi') Object.assign(art, drawPeerless())
  const plainLook = playerLook(blade)
  const grownLook = { ...plainLook, ink: 3 }
  const body = createBody(plainLook)
  const { abilities } = kits[blade]
  const accent = toNumber(palettes[blade].accent)
  const { dress: power, around: aura } = powers[blade]
  const [near, far, storm, coat, behind, plumage] = [createPen(), createPen(), createPen(), createPen(), createPen(), createPen()]
  const smears = createSmears(near, far)
  const bolts = createBolts(storm)
  const quills = createQuills()
  const tinted = new Map<string, HTMLCanvasElement>()
  const copies: { sheet: Sheet; canvas: HTMLCanvasElement } | null = blade === 'kumeyuri' ? copied(drawSheet(plainLook, copyStrips(plainLook), 1.25), palettes[blade].accent) : null
  let live: { e: Effect; age: number }[] = []
  let now: Effect[] = []
  let joined: { x: number; ticks: number; alpha: number }[] = []

  // Whose special covers the sword keeps it on for the last act
  const stays = blade === 'enten' || blade === 'tobimune'
  const grows = blade === 'magatsumi'
  const acts: Act[] = [
    { slot: null, lasts: 1.05, feathers: 3 },
    { slot: 'charge', lasts: GATHERS + 1, feathers: 6 },
    ...([0, 1, 2] as const).map((slot) => ({ slot, feathers: 2 * slot + 2, lasts: abilities[slot].windup * TICK + lengths[blade][slot], powered: slot === 2 && stays ? abilities[slot].windup * TICK + 0.3 : undefined })),
    ...(grows ? [{ slot: 2, lasts: (ECLOSION.lands + 24) * TICK, powered: 0, grown: true, severs: true } as const] : []),
    { slot: null, lasts: DRESSED, powered: 0, grown: grows, feathers: 6 },
    // On fire, the feathers go into one more charged attack
    ...(blade === 'tobimune' ? [{ slot: 'charge', lasts: GATHERS + 1.6, powered: 0, feathers: 6 } as const] : []),
  ]
  let [act, t, last] = [0, 0, 0]
  let clock = 0
  let shedAt = 0

  const isPowered = () => {
    const { powered, lasts } = acts[act]!
    if (powered === undefined || t < powered) return false
    // Goes on through the rest between two acts, and blinks before it is gone
    return act < acts.length - 1 || (t < lasts && (t < lasts - BLINKS || Math.floor(t * 10) % 2 === 0))
  }

  const picture = ({ key, tint }: Effect) => {
    const plain = art[key]!
    if (tint === undefined) return plain
    const name = `${key} ${tint}`
    let made = tinted.get(name)
    if (!made) tinted.set(name, (made = tintedWith(plain, `#${tint.toString(16).padStart(6, '0')}`)))
    return made
  }
  const paintOne = (ctx: Ctx, e: Effect, age: number) => {
    const k = e.life ? age / e.life : 0
    const out = 1 - (1 - k) ** 3
    const size = lerp(e.from ?? 1, e.to ?? e.from ?? 1, out) / (e.key.startsWith('px-') ? peerlessDetail(e.key) : detailOf(e.key))
    const fade = e.fade ?? 0.5
    const image = picture(e)
    ctx.save()
    ctx.globalAlpha = (e.alpha ?? 1) * (k <= fade ? 1 : 1 - (k - fade) / (1 - fade))
    ctx.translate(e.x + (e.vx ?? 0) * age, e.y + (e.vy ?? 0) * age + ((e.gravity ?? 0) * age * age) / 2)
    ctx.rotate((e.rotate ?? 0) + (e.spin ?? 0) * age)
    ctx.scale(size * (e.wide ?? 1) * (e.flip ? -1 : 1), size * (e.tall ?? 1))
    const originX = e.flip ? 1 - (e.originX ?? 0.5) : (e.originX ?? 0.5)
    ctx.drawImage(image, -image.width * originX, -image.height * (e.originY ?? 0.5))
    ctx.restore()
  }
  /** One of the copies, in the blade's own light. */
  const paintCopy = (ctx: Ctx, { x, ticks, alpha }: (typeof joined)[number]) => {
    const { sheet: { strips, frames, detail }, canvas } = copies!
    let [step, at] = [0, ticks % slashes.reduce((sum, { next }) => sum + next, 0)]
    while (at >= slashes[step]!.next) at -= slashes[step++]!.next
    const { at: first, count } = strips[`cut${step}`]!
    const frame = frames[first + Math.min(count - 1, Math.floor((at / slashes[step]!.next) * count))]!
    ctx.save()
    ctx.globalAlpha = 0.62 * alpha
    ctx.drawImage(canvas, frame.x, frame.y, frame.w, frame.h, x + frame.dx / detail - FRAME.footX, frame.dy / detail - FRAME.footY, frame.w / detail, frame.h / detail)
    ctx.restore()
  }

  /** How the trails of the blade look right now: its own colors, with whatever it is covered in. */
  const dressed = (powered: boolean, grown = false) => {
    const { coat: own, veins } = powered ? power : dresses.plain
    return { ...(grows ? { made: 'brush' as const, ...STROKES[grown ? 3 : 0] } : { color: accent, core: 0xfbf6ec }), ...own, veins }
  }
  const swing = (powered: boolean, grown = false) => {
    for (const step of [0, 1, 2]) {
      const sweep = sweepOf('side', step, 0, blade, grown)!
      const began = (grown ? starts.grown : starts.plain)[step]! + Math.max(0, sweep.from) * TICK
      const lasts = (sweep.to - sweep.from) * TICK
      if (!(last < began && t >= began)) continue
      const edges = sample(plainLook, sweep.track, sweep.from, sweep.to, 1.12)
      const during = act
      smears.add({ edges, sweep: lasts, linger: step === 2 ? 0.24 : 0.2, face: 1, at: () => ({ x: 0, y: 0 }), shown: () => (act === during ? t - began : null), deep: step === 2 ? 0.95 : 0.8, ...dressed(powered, grown) })
      // What the blade sheds along the way, or what it is covered in
      const own = powered ? power.sheds : undefined
      const burns = powered && power.coat?.fire
      const shed = burns ? { key: 'ember', size: 0.3, life: 0.5, gravity: -120, spin: 5 } : { ...sheds[blade], ...(own && { key: own.key, size: own.size, tinted: false }) }
      const count = Math.round((step === 2 ? 10 : 6) * density)
      for (let i = 0; i < count; i++) {
        const k = (i + 0.6) / count
        const n = Math.min(edges.length - 2, Math.floor(k * (edges.length - 1)))
        const [a, b] = [edges[n]!, edges[n + 1]!]
        const v = (120 + ((i * 53) % 90)) / (Math.hypot(b.x - a.x, b.y - a.y) || 1)
        const tint = 'tinted' in shed && shed.tinted ? toNumber(i % 2 ? palettes[blade].accent : palettes[blade].second) : own?.tints[i % own.tints.length]
        live.push({ e: { key: shed.key, x: a.x, y: a.y, life: shed.life * (0.7 + ((i * 37) % 10) / 16), from: shed.size * (0.7 + ((i * 29) % 10) / 14), to: shed.size * 0.25, vx: (b.x - a.x) * v, vy: (b.y - a.y) * v, gravity: shed.gravity, rotate: i * 2.1, spin: shed.spin * (i % 2 ? 1 : -1), tint, fade: 0.3 }, age: -k * lasts })
      }
      // A black lily opens with every slash
      if (powered && blade === 'koyoi') {
        live.push({ e: { key: 'lily', x: 72, y: -48, life: 0.34, from: 0.14, to: 0.46, spin: 1.6, alpha: 0.85, fade: 0.3, tint: BLACK, depth: 7 }, age: -lasts })
        for (let i = 0; i < 5; i++) live.push({ e: { key: 'petal', x: 72, y: -48, life: 0.5, from: 0.8, to: 0.25, vx: Math.cos(i * 2.4) * 230, vy: Math.sin(i * 2.4) * 190 - 50, gravity: 260, spin: 5, rotate: i, tint: BLACK, fade: 0.4 }, age: -lasts })
      }
    }
  }

  /** The charged attack: gathering, and the cut or the thrusts that let it all go. */
  const charged = () => {
    const { style } = chargeOf(blade, 0)
    const after = (t - GATHERS) / TICK
    const k = Math.min(1, t / (GATHERS - 0.25))
    if (after < 0) {
      now.push({ key: 'halo', x: 0, y: 2, life: 0, from: 0.2 + k * 0.34, tall: 0.24, alpha: 0.3 + k * 0.5, fade: 1, tint: accent, depth: 5 })
      if (k === 1) now.push({ key: 'mark', x: 20, y: -46, life: 0, from: 0.42 + Math.sin(clock * 22) * 0.08, fade: 1, rotate: clock * 3 })
      if (Math.floor(t * 22 * density) !== Math.floor(last * 22 * density)) {
        const i = Math.floor(t * 60)
        const a = stray(i, 37) * Math.PI * 2
        live.push({ e: { key: i % 5 < 2 ? 'mark' : 'streak', x: Math.cos(a) * 100, y: -44 + Math.sin(a) * 76, life: 0.32, from: 0.34 + k * 0.3, to: 0.1, vx: -Math.cos(a) * 290, vy: -Math.sin(a) * 220, rotate: a, tint: i % 2 ? accent : toNumber(palettes[blade].second), fade: 0.7 }, age: 0 })
      }
      return { pose: gathering(style, k, clock), name: 'gather' }
    }
    const going = after < (style === 'flurry' ? 50 : 44)
    const during = act
    const shown = (from: number) => () => (act === during ? t - from : null)
    const { key, size, life, gravity, spin, tinted: colored } = sheds[blade]
    const loose = (count: number, far: number, wait: number) => {
      for (let i = 0; i < count; i++) {
        const share = (i + 0.5) / count
        live.push({ e: { key, x: far * share, y: -48 + (((i * 37) % 11) - 5) * 7, life: life * (0.8 + (i % 4) * 0.2), from: size * (0.7 + (i % 3) * 0.3), to: size * 0.2, vx: 90 + ((i * 53) % 90), vy: -70 + ((i * 29) % 90), gravity, rotate: i * 2.1, spin: spin * (i % 2 ? 1 : -1), tint: colored ? (i % 2 ? accent : toNumber(palettes[blade].second)) : undefined, fade: 0.35 }, age: -wait - share * 0.12 })
      }
    }
    if (style === 'flurry') {
      // Each thrust as its turn comes
      for (let n = 0; n < FLURRY.cuts; n++) {
        const at = GATHERS + stabs(n) * TICK
        if (!(last < at && t >= at)) continue
        const [final, strong] = [n === FLURRY.cuts - 1, n === 0 || n === FLURRY.cuts - 1]
        const long = final ? 150 : n ? 112 : 130
        smears.add({ edges: spike(plainLook, stabbing(n), long, final ? 17 : strong ? 14 : 10), sweep: 2 * TICK, linger: final ? 0.3 : 0.14, face: 1, at: () => ({ x: 0, y: 0 }), shown: shown(at), deep: 1, ...dressed(false) })
        if (!strong) continue
        live.push({ e: { key: 'halo', x: long + 14, y: -62, life: final ? 0.28 : 0.2, from: 0.08, to: final ? 0.5 : 0.32, wide: 0.32, tint: accent, fade: 0.2 }, age: 0 })
        loose(Math.round((final ? 9 : 5) * density), 150, 0)
      }
    } else if (last < GATHERS && t >= GATHERS) {
      const waits = DRAW.off * TICK
      const flash = style === 'flash'
      // One line through everyone on the way, and the same bow of a trail as in a fight
      for (const [i, thin] of (flash ? [0.5, 0.2] : [0.3]).entries()) live.push({ e: { key: 'streak', x: 110, y: -44, life: 0.34 + i * 0.12, from: 1, wide: 6, tall: thin * 2, fade: 0.35, tint: i ? undefined : accent }, age: -waits })
      if (flash) for (const [x, to] of [[-20, 0.8], [90, 0.5]] as const) live.push({ e: { key: 'halo', x, y: -48, life: 0.32, from: 0.12, to, wide: 0.3, tint: accent, fade: 0.2 }, age: -waits })
      const from = 1.2
      const edges = bow(138, 82, !flash).map((edge) => ({ ...edge, y: Math.min(edge.y, -5), inY: Math.min(edge.inY, -14) }))
      smears.add({ edges, sweep: (DRAW.off + 0.2 - from) * TICK, linger: 0.4, face: 1, at: () => ({ x: 0, y: 0 }), shown: shown(GATHERS + from * TICK), deep: 0.98, ...dressed(isPowered()) })
      if (blade === 'tobimune') quills.shed([1, 0], 6, isPowered() ? 'fire' : null, waits)
      loose(Math.round(14 * density), 200, waits)
    }
    return going ? { pose: letGo(style, after, after < 12 ? -1 : after - (style === 'flurry' ? 28 : 20)), name: 'let go' } : null
  }

  /** Black Eclosion: wings of ink open, run together into the sword, and one cut goes through everything once it is put away. */
  const eclose = (at: BladePoint | null) => {
    const ticks = t / TICK
    const passed = (tick: number) => last < tick * TICK && t >= tick * TICK
    const folding = clamp((ticks - ECLOSION.folds) / (ECLOSION.pressed - ECLOSION.folds))
    const add = (e: Effect) => void (e.life ? live.push({ e, age: -(e.delay ?? 0) }) : now.push(e))
    if (ticks < ECLOSION.pressed) {
      const open = 1 - (1 - clamp(ticks / ECLOSION.open)) ** 2.4
      const [to, k] = [at?.(0.5) ?? { x: 0, y: -70 }, folding ** 2]
      drawWings({ add }, lerp(-4, to.x, k), lerp(-88, to.y, k), open * (1 - 0.75 * k), 0.46 * (1 - 0.8 * k), 1, clock * 1.4, 4)
    }
    // What they were made of streams into the blade
    if (at && folding > 0 && folding < 1)
      for (let i = 0; i < Math.round(1 + density); i++) {
        const a = -Math.PI * Math.random()
        const to = at(0.15 + Math.random() * 0.85)
        const [x, y] = [Math.cos(a) * 170 * (0.4 + Math.random() * 0.6), -60 + Math.sin(a) * 170 * (0.3 + Math.random() * 0.7)]
        add({ key: 'px-drop', x, y, life: 0.2, from: 0.22 + Math.random() * 0.2, to: 0.12, wide: 2, tall: 0.6, vx: (to.x - x) / 0.2, vy: (to.y - y) / 0.2, rotate: Math.atan2(to.y - y, to.x - x), fade: 0.9 })
      }
    const heavy = folding * (1 - clamp((ticks - ECLOSION.cuts) / 11))
    if (at && heavy > 0) coatSword(coat, at, heavy, clock, ticks >= ECLOSION.pressed && ticks < ECLOSION.cuts)
    if (at && passed(ECLOSION.cuts))
      for (let i = 0; i < 16; i++) {
        const { x, y } = at(0.1 + stray(i, 41) * 0.9)
        const a = -Math.PI / 2 + stray(i, 23) * 2.3 - 0.5
        const v = 90 + stray(i, 67) * 260
        add({ key: i % 3 ? 'px-drop' : 'px-flit', x, y, life: 0.5 + stray(i, 31) * 0.4, from: 0.35 + stray(i, 53) * 0.4, to: 0.1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: i % 3 ? 240 : 0, rotate: a, spin: 2, fade: 0.5 })
      }
    // Nothing but its line, until the sword is home
    const [tilt, y] = [-0.115, -74]
    const line = (more: number) => [[0x08080b, 0.75], [0xffffff, 0.28]].map(([tint, tall]): Effect => ({ key: 'streak', x: 20, y, life: 0, from: 1, wide: 11, tall: tall! * more, rotate: tilt, tint, fade: 1, depth: FRONT + 2 }))
    if (ticks >= ECLOSION.cuts && ticks < ECLOSION.lands) now.push(...line(1))
    if (passed(ECLOSION.lands)) {
      for (const e of line(2.6)) add({ ...e, life: 0.34, fade: 0.2 })
      for (let i = 0; i < 26; i++) {
        const [x, way] = [(i / 25 - 0.5) * 520, i % 2 ? 1 : -1]
        add({ key: 'px-drop', x: 20 + x, y: y + x * tilt, life: 0.5 + stray(i, 31) * 0.4, from: 0.5 + stray(i, 53) * 0.6, to: 0.08, vx: way * (60 + stray(i, 71) * 160), vy: -way * (80 + stray(i, 17) * 160), gravity: 560, rotate: i, fade: 0.55 })
      }
    }
  }

  return {
    /** Which technique is being shown. */
    slot: () => (t < acts[act]!.lasts ? acts[act]!.slot : null),
    /** Whether nothing goes on but breathing. */
    calm: () => t > acts[act]!.lasts && !live.length && !isPowered(),
    /** For visitors who want no movement. */
    still: (ctx: Ctx) => drawFigure(ctx, plainLook, stand),
    /** Draws the fighter and all around them, `dt` seconds after the last time. The feet stand on the origin. */
    draw: (ctx: Ctx, dt: number) => {
      clock += dt
      last = t
      t += dt
      if (t >= acts[act]!.lasts + REST) {
        act = (act + 1) % acts.length
        ;[last, t] = [-1e-6, 0]
      }
      const doing = acts[act]!
      const powered = isPowered()
      const grown = doing.grown ?? false
      const look = grown ? grownLook : plainLook
      let [x, seen] = [0, true]
      let pose: Pose = grown ? hanging(clock) : blend(ready, readyBreath, 0.5 - 0.5 * Math.cos(clock * 2.6))
      let name = 'rest'
      now = []
      joined = []
      behind.clear()
      coat.clear()
      plumage.clear()
      const beat = (from: number): Beat => {
        const [u, was] = [t - from, last - from]
        return {
          u, dt,
          at: (seconds) => was < seconds && u >= seconds,
          now: (often) => Math.floor(u * often * density) !== Math.floor(was * often * density),
          add: (e) => (e.life ? live.push({ e, age: -(e.delay ?? 0) }) : now.push(e)),
          bolt: bolts.add,
          behind,
          copy: (to, since, alpha) => void joined.push({ x: to, ticks: since / TICK, alpha }),
          stand: (to, shown = true) => ([x, seen] = [to, shown]),
        }
      }
      if (doing.slot === 'charge') {
        const it = charged()
        if (it) ({ pose, name } = it)
      } else if (doing.slot === null) {
        const lasts = grown ? 0.75 : 1.05
        if (t < lasts) [pose, name] = [grown ? ascendedFlourish(t / TICK, clock) : flourish(t / TICK), 'slash']
        swing(powered, grown)
      } else if (doing.severs) {
        if (t < doing.lasts) [pose, name] = [severing(t / TICK), 'sever']
      } else {
        const { windup } = abilities[doing.slot]
        const gesture = windup + (lengths[blade][doing.slot] * 0.75) / TICK
        if (t / TICK < gesture) [pose, name] = [along(castTrack(blade, doing.slot, [], windup, gesture), t / TICK), `cast${doing.slot}`]
        const from = windup * TICK
        if (t >= from && t < doing.lasts + REST) techniques[blade][doing.slot](beat(from))
      }
      const shown = body.follow(pose, name + act, name === 'rest' ? 0.35 : name === 'let go' ? 0.01 : 0.12, dt)
      const cloth = body.dress(shown, dt, [0, 0])
      const sword = seen && (powered || doing.severs) ? onBlade(look, shown, x, 0) : null
      if (doing.severs) eclose(sword)
      else if (sword && power !== dresses.plain) {
        const add = (e: Effect) => void (e.life ? live.push({ e, age: 0 }) : now.push(e))
        wear(coat, add, sword, power, clock)
        if (clock > shedAt) {
          shedAt = clock + shedsEvery(power) / (0.4 + density * 0.6)
          drip(add, sword, power, 1, 0)
        }
      }
      const back = onBack(look, shown, x, 0)
      if (powered) aura({ ...beat(0), u: clock })
      if (blade === 'tobimune') {
        // They grow one after another through an act, up to its number, and the charged attack takes them all
        const [had, more] = [doing.slot === 'charge' ? (act > 1 ? 6 : 3) : doing.slot === null && act === 0 ? 0 : (acts[act - 1]?.slot === 'charge' ? 0 : (acts[act - 1]?.feathers ?? 0)), doing.feathers ?? 0]
        const spent = doing.slot === 'charge' && t >= GATHERS
        const count = spent ? 0 : Math.floor(had + (more - had) * clamp(t / (doing.slot === 'charge' ? GATHERS : Math.min(doing.lasts, 1.4))) + 0.01)
        // The fire burns down from the moment it was called to the last act's end
        const calls = acts.findIndex(({ slot }) => slot === 2)
        const since = powered ? acts.slice(calls, act).reduce((sum, { lasts }) => sum + lasts + REST, 0) + t - acts[calls]!.powered! : 0
        const all = acts.slice(calls).reduce((sum, { lasts }) => sum + lasts + REST, 0) - acts[calls]!.powered!
        for (const [at, move] of wingMoves[doing.slot ?? 'slashes']) if (last < at && t >= at) quills.act(move)
        quills.draw(plumage, (e) => void (e.life ? live.push({ e, age: 0 }) : now.push(e)), dt, clock, seen ? back : null, count, powered ? Math.max(0.05, 1 - since / all) : 0, 'fire', doing.slot === 'charge' && t < GATHERS ? Math.max(0.01, t / GATHERS) : 0)
      }
      smears.update(dt)
      bolts.update(dt)
      live = live.filter((one) => (one.age += dt) < one.e.life)
      const all = [...live.filter(({ age }) => age >= 0), ...now.map((e) => ({ e, age: 0 }))].sort((a, b) => (a.e.depth ?? FRONT) - (b.e.depth ?? FRONT))
      ctx.fillStyle = 'rgba(5,5,8,.4)'
      ctx.beginPath()
      ctx.ellipse(x, 0, 40, 6, 0, 0, Math.PI * 2)
      ctx.fill()
      behind.draw(ctx)
      for (const { e, age } of all) if ((e.depth ?? FRONT) < 10) paintOne(ctx, e, age)
      for (const one of joined) paintCopy(ctx, one)
      far.draw(ctx)
      plumage.draw(ctx)
      if (seen) {
        ctx.save()
        ctx.translate(x, 0)
        drawFigure(ctx, look, shown, cloth)
        ctx.restore()
      }
      coat.draw(ctx)
      near.draw(ctx)
      storm.draw(ctx)
      for (const { e, age } of all) if ((e.depth ?? FRONT) >= 10) paintOne(ctx, e, age)
    },
  }
}
