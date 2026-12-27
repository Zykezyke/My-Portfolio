import type { Blade } from '../../../content/sections'
import { clamp, lerp, type Ctx } from '../../../powers/kit'
import { kits } from '../rules/blades'
import type { Slot } from '../rules/realms'
import { slashes } from '../sim/player'
import { detailOf, drawArt } from './art'
import { createBody } from './body'
import { chargeOf, FLURRY } from '../rules/charge'
import { castTrack } from './casts'
import { cutSweep, cutTrack, gathering, letGo, stabbing, stabs } from './charge'
import type { Effect } from './effects'
import { blend, drawFigure, type Pose } from './figure'
import { palettes, playerLook } from './looks'
import type { Track } from './tracks'
import { flourish, sweepOf } from './moves'
import { ready, readyBreath, stand } from './poses'
import { createSmears, sample, spike } from './smears'
import { ringOf, SEGMENTS } from './garden'
import { along } from './tracks'

/* The start page's fighter goes through what the chosen blade can do, one technique after another, with the
   game's own pictures and gestures. Nothing here depends on the game itself: it is a plain canvas. */

const TICK = 1 / 60
/** Seconds each technique is shown for once it takes effect. */
const lengths: Record<Blade, readonly [number, number, number]> = {
  enten: [1, 2.1, 2.6],
  kuregumo: [1.3, 2.4, 2.4],
  tobimune: [1.8, 2.3, 2.6],
  magatsumi: [2, 2.1, 3.1],
  koyoi: [2.5, 2.3, 2.7],
  kumeyuri: [2, 2.3, 2],
}
/** Seconds of gathering strength before the charged attack. */
const GATHERS = 1.3
/** Seconds of rest between two acts. */
const REST = 0.9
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
    // A goldfish rides the slash
    (b) => {
      if (b.at(0)) {
        b.add({ key: 'slash', x: 46, y: -46, life: 0.9, from: 0.7, to: 1, vx: 330, fade: 0.6, depth: FRONT })
        b.add({ key: 'ring', x: 34, y: -46, life: 0.35, from: 0.1, to: 0.42, wide: 0.5 })
      }
      const x = 20 + b.u * 330
      if (b.u < 0.9) b.add({ key: beats(b.u) ? 'fishBlack' : 'fishBlack2', x, y: -46, life: 0, from: 0.72, alpha: through(b.u, 0.9, 0.12), fade: 1, depth: FRONT + 1 })
      if (b.u < 0.8 && b.now(40)) b.add({ key: 'ink', x: x - 40, y: -46 + (stray(Math.floor(b.u * 60), 37) - 0.5) * 46, life: 0.6, from: 0.5, to: 0.08, vx: -50, vy: 26, gravity: 120, rotate: b.u * 9 })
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
        b.add({ key: 'halo', x: 40, y: -50, life: 0.45, from: 0.2, to: 0.8, tint: 0xff6a50, fade: 0.2 })
        for (let i = 0; i < 5; i++) b.add({ key: 'streak', x: 60, y: -80 + i * 15, life: 0.4, from: 0.7, to: 1.3, vx: 380 + stray(i, 29) * 160, fade: 0.3 })
      }
    },
    // A cloak of goldfish, and light on their feet
    (b) => {
      if (b.at(0)) {
        b.add({ key: 'ring', x: 0, y: -46, life: 0.6, from: 0.2, to: 1, fade: 0.2 })
        scatter(b, 'ink', 14, 0, -46, 260, 0.55, 0.8)
      }
      const alpha = through(b.u, 2.6)
      if (alpha > 0) around(b, beats(b.u) ? ['fishMixed', 'fishMixed2'] : ['fishMixed2', 'fishMixed'], 3, 74, 0.52, 3.6, alpha, true)
      if (b.u < 2.4 && b.now(12)) b.add({ key: 'mark', x: (stray(Math.floor(b.u * 40), 43) - 0.5) * 90, y: -12, life: 0.7, from: 0.4, to: 0.1, vy: -110, tint: Math.floor(b.u * 12) % 2 ? 0xffd27a : 0xeb6f66 })
    },
  ],
  kuregumo: [
    (b) => {
      for (const [i, [t, x]] of ([[0, 66], [0.16, 118], [0.34, -78], [0.5, 90]] as const).entries())
        if (b.at(t)) {
          b.add({ key: `bolt${i % 3}`, x, y: 4, life: 0.36, from: 0.42, originY: 1, fade: 0.45, flip: i % 2 === 1, depth: i === 2 ? 6 : FRONT })
          b.add({ key: 'ring', x, y: 0, life: 0.4, from: 0.05, to: 0.42, tall: 0.24, fade: 0.2 })
          b.add({ key: 'dust', x, y: -8, life: 0.7, from: 0.08, to: 0.3, vy: -20, alpha: 0.5, fade: 0.1, depth: 7 })
          scatter(b, 'mark', 5, x, -8, 210, 0.35, 0.45)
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
    // The phoenix opens its wings behind them
    (b) => {
      const lasts = 2.6
      const alpha = 0.92 * through(b.u, lasts, 0.35)
      const beat = Math.sin(b.u * 5.2)
      const size = 0.92 * (0.3 + 0.7 * (1 - (1 - clamp(b.u / 0.4)) ** 3))
      const up = -74 * size - 6 + beat * 4
      if (alpha > 0) {
        for (const way of [-1, 1]) b.add({ key: 'wing', x: way * 3, y: up + 6, life: 0, from: size, tall: 1 + beat * 0.14, alpha, fade: 1, rotate: way * (0.04 - beat * 0.16), flip: way < 0, originX: way < 0 ? 1 - 14 / 190 : 14 / 190, originY: 160 / 220, depth: 4 })
        b.add({ key: 'phoenix', x: 0, y: up, life: 0, from: size, alpha, fade: 1, rotate: beat * 0.03, depth: 5 })
      }
      if (b.at(0)) {
        for (let i = 0; i < 10; i++) b.add({ key: 'flame', x: (i / 9 - 0.5) * 120, y: -16, life: 0.55 + stray(i, 37) * 0.3, from: 0.7, to: 0.12, vx: (i / 9 - 0.5) * 260, vy: -170 - stray(i, 19) * 80, gravity: 160, fade: 0.4 })
        b.add({ key: 'ring', x: 0, y: -50, life: 0.5, from: 0.2, to: 1, fade: 0.2 })
      }
      if (b.u < lasts - 0.4 && b.now(16)) b.add({ key: 'flame', x: (stray(Math.floor(b.u * 50), 71) - 0.5) * 190, y: -20 - stray(Math.floor(b.u * 50), 29) * 60, life: 0.7, from: 0.32, to: 0.06, vy: -90, depth: 6 })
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
        for (const i of [0, 1]) b.add({ key: 'ring', x: 0, y: -46, life: 0.5, delay: i * 0.06, from: 0.15, to: 1.3 + i * 0.3, fade: 0.2 })
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2
          b.add({ key: 'slash2', x: Math.cos(a) * 34, y: -48 + Math.sin(a) * 34, life: 0.34, from: 0.35, to: 0.9, vx: Math.cos(a) * 360, vy: Math.sin(a) * 360, rotate: a, fade: 0.35 })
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
    // Lilies open outwards from the feet, and snap
    (b) => {
      const lasts = 2.5
      for (let i = 0; i < 18; i++) {
        const off = ((i + 0.5) / 18 - 0.5) * 250
        const since = b.u - Math.abs(off) * 0.0045
        const grown = 1 - (1 - clamp(since / 0.22)) ** 3
        const gone = clamp((lasts - b.u) / 0.35)
        if (since < 0 || gone === 0) continue
        const snap = Math.max(0, 1 - ((b.u + 0.1) % 0.55) / 0.14)
        const size = (0.17 + stray(i, 41) * 0.12) * grown * (1 + snap * 0.25)
        b.add({ key: 'lily', x: off + Math.sin(b.u * 2.4 + i) * 3, y: 4 - (8 + stray(i, 23) * 20) * grown, life: 0, from: size, tall: 0.75, alpha: gone, fade: 1, rotate: off * 0.004 + Math.sin(b.u * 2 + i) * 0.1, depth: i % 3 ? 7 : FRONT })
        if (b.at(Math.abs(off) * 0.0045)) b.add({ key: 'petal', x: off, y: -14, life: 0.8, from: 0.8, to: 0.3, vx: Math.sign(off) * 60, vy: -150, gravity: 380, spin: 6, rotate: i })
      }
      for (const t of [0.45, 1, 1.55]) if (b.at(t)) for (const x of [-88, 84]) b.add({ key: 'streak', x, y: -26, life: 0.24, from: 1.2, to: 1.6, rotate: x > 0 ? -0.6 : 0.6, fade: 0.3 })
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
    // One last round for everybody
    (b) => {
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

/** Seconds into the flourish at which each of its slashes begins. */
const starts = [0, slashes[0].next * TICK, (slashes[0].next + slashes[1].next) * TICK]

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

interface Act {
  slot: Slot | 'charge' | null
  lasts: number
}

export const createShow = (blade: Blade, density: number) => {
  const art = drawArt(blade)
  const look = playerLook(blade)
  const body = createBody(look)
  const { abilities } = kits[blade]
  const [near, far] = [createPen(), createPen()]
  const smears = createSmears(near, far)
  const tinted = new Map<string, HTMLCanvasElement>()
  let live: { e: Effect; age: number }[] = []
  let now: Effect[] = []

  const acts: Act[] = [{ slot: null, lasts: 1.05 }, { slot: 'charge', lasts: GATHERS + 1 }, ...([0, 1, 2] as const).map((slot) => ({ slot, lasts: abilities[slot].windup * TICK + lengths[blade][slot] }))]
  let [act, t, last] = [0, 0, 0]
  let clock = 0

  const picture = ({ key, tint }: Effect) => {
    const plain = art[key]!
    if (tint === undefined) return plain
    const name = `${key} ${tint}`
    let made = tinted.get(name)
    if (!made) {
      made = document.createElement('canvas')
      made.width = plain.width
      made.height = plain.height
      const c = made.getContext('2d')!
      c.drawImage(plain, 0, 0)
      c.globalCompositeOperation = 'multiply'
      c.fillStyle = `#${tint.toString(16).padStart(6, '0')}`
      c.fillRect(0, 0, made.width, made.height)
      c.globalCompositeOperation = 'destination-in'
      c.drawImage(plain, 0, 0)
      tinted.set(name, made)
    }
    return made
  }
  const paintOne = (ctx: Ctx, e: Effect, age: number) => {
    const k = e.life ? age / e.life : 0
    const out = 1 - (1 - k) ** 3
    const size = lerp(e.from ?? 1, e.to ?? e.from ?? 1, out) / detailOf(e.key)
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

  const swing = () => {
    const { accent } = palettes[blade]
    for (const step of [0, 1, 2]) {
      const sweep = sweepOf('side', step, 0, blade)!
      const began = starts[step]! + sweep.from * TICK
      const lasts = (sweep.to - sweep.from) * TICK
      if (!(last < began && t >= began)) continue
      smears.add({ edges: sample(look, sweep.track, sweep.from, sweep.to, 1.12), sweep: lasts, linger: 0.2, face: 1, at: () => ({ x: 0, y: 0 }), shown: () => (acts[act]!.slot === null ? t - began : null), color: parseInt(accent.slice(1), 16), core: 0xfbf6ec, deep: step === 2 ? 0.95 : 0.8 })
      const key = { enten: 'ink', kuregumo: 'drop', tobimune: 'feather', magatsumi: 'mote', koyoi: 'petal', kumeyuri: 'cup' }[blade]
      for (let i = 0; i < Math.round(7 * density); i++) live.push({ e: { key, x: 40 + stray(i, 37) * 40, y: -90 + stray(i, 59) * 80, life: 0.8, from: key === 'cup' ? 0.22 : 0.6, to: 0.1, vx: 60 + stray(i, 71) * 130, vy: (step === 1 ? -150 : 40) - stray(i, 13) * 60, gravity: 320, rotate: i, spin: 5 }, age: -0.02 * i })
    }
  }

  return {
    /** Which technique is being shown. */
    slot: () => (t < acts[act]!.lasts ? acts[act]!.slot : null),
    /** Whether nothing goes on but breathing. */
    calm: () => t > acts[act]!.lasts && !live.length,
    /** For visitors who want no movement. */
    still: (ctx: Ctx) => drawFigure(ctx, look, stand),
    /** Draws the fighter and all around them, `dt` seconds after the last time. The feet stand on the origin. */
    draw: (ctx: Ctx, dt: number) => {
      clock += dt
      last = t
      t += dt
      if (t >= acts[act]!.lasts + REST) {
        act = (act + 1) % acts.length
        ;[last, t] = [-1e-6, 0]
      }
      const breath = 0.5 - 0.5 * Math.cos(clock * 2.6)
      const rest: Pose = blend(ready, readyBreath, breath)
      const doing = acts[act]!
      let [x, seen] = [0, true]
      let pose = rest
      let name = 'rest'
      now = []
      if (doing.slot === 'charge') {
        const { style } = chargeOf(blade, 0)
        const after = (t - GATHERS) / TICK
        const [main, light] = [parseInt(palettes[blade].accent.slice(1), 16), 0xfbf6ec]
        const k = Math.min(1, t / (GATHERS - 0.25))
        if (after < 0) {
          ;[pose, name] = [gathering(style, k, clock), 'gather']
          now.push({ key: 'halo', x: 0, y: 2, life: 0, from: 0.2 + k * 0.32, tall: 0.24, alpha: 0.3 + k * 0.5, fade: 1, tint: main, depth: 5 })
          if (Math.floor(t * 22 * density) !== Math.floor(last * 22 * density)) {
            const i = Math.floor(t * 60)
            const a = stray(i, 37) * Math.PI * 2
            live.push({ e: { key: 'streak', x: Math.cos(a) * 100, y: -44 + Math.sin(a) * 76, life: 0.32, from: 0.5, to: 0.1, vx: -Math.cos(a) * 290, vy: -Math.sin(a) * 220, rotate: a, tint: i % 2 ? main : undefined, fade: 0.7 }, age: 0 })
          }
        } else if (after < (style === 'flurry' ? 50 : 44)) [pose, name] = [letGo(style, after, after < 12 ? -1 : after - (style === 'flurry' ? 28 : 20)), 'let go']
        const trail = (track: Track, { from, to }: { from: number; to: number }, size: number, linger: number) =>
          smears.add({ edges: sample(look, track, from, to, size).map((edge) => ({ ...edge, y: Math.min(edge.y, -5), inY: Math.min(edge.inY, -14) })), sweep: (to - from) * TICK, linger, face: 1, at: () => ({ x: 0, y: 0 }), shown: () => (name === 'let go' ? t - GATHERS - from * TICK : null), color: main, core: light, deep: 0.98 })
        // Each thrust of a flurry as its turn comes
        if (style === 'flurry') {
          for (let n = 0; n < FLURRY.cuts; n++) {
            const at = GATHERS + stabs(n) * TICK
            const final = n === FLURRY.cuts - 1
            if (last < at && t >= at) smears.add({ edges: spike(look, stabbing(n), final ? 158 : 134, final ? 17 : 11), sweep: 2 * TICK, linger: final ? 0.3 : 0.14, face: 1, at: () => ({ x: 0, y: 0 }), shown: () => (name === 'let go' ? t - at : null), color: main, core: light, deep: 1 })
          }
        } else if (last < GATHERS && t >= GATHERS) {
          live.push({ e: { key: 'streak', x: 60, y: -46, life: 0.4, from: 1, wide: 4.6, tall: 0.9, fade: 0.35, tint: main }, age: -0.04 })
          if (style === 'flash') for (const i of [0, 1, 2]) live.push({ e: { key: 'halo', x: -30 + i * 70, y: -48, life: 0.36, from: 0.12, to: 0.7 - i * 0.12, wide: 0.3, tint: i === 1 ? main : undefined, fade: 0.2 }, age: -0.04 - i * 0.03 })
          else trail(cutTrack, cutSweep, 1.2, 0.32)
        }
      } else if (doing.slot === null) {
        if (t < doing.lasts) [pose, name] = [flourish(t / TICK), 'slash']
        swing()
      } else {
        const { windup } = abilities[doing.slot]
        const gesture = windup + (lengths[blade][doing.slot] * 0.75) / TICK
        if (t / TICK < gesture) [pose, name] = [along(castTrack(blade, doing.slot, [], windup, gesture), t / TICK), `cast${doing.slot}`]
        const from = windup * TICK
        const [u, was] = [t - from, last - from]
        if (u >= 0 && t < doing.lasts + REST)
          techniques[blade][doing.slot]({
            u, dt,
            at: (seconds) => was < seconds && u >= seconds,
            now: (often) => Math.floor(u * often * density) !== Math.floor(was * often * density),
            add: (e) => (e.life ? live.push({ e, age: -(e.delay ?? 0) }) : now.push(e)),
            stand: (to, shown = true) => ([x, seen] = [to, shown]),
          })
      }
      smears.update(dt)
      live = live.filter((one) => (one.age += dt) < one.e.life)
      const all = [...live.filter(({ age }) => age >= 0), ...now.map((e) => ({ e, age: 0 }))].sort((a, b) => (a.e.depth ?? FRONT) - (b.e.depth ?? FRONT))
      ctx.fillStyle = 'rgba(5,5,8,.4)'
      ctx.beginPath()
      ctx.ellipse(x, 0, 40, 6, 0, 0, Math.PI * 2)
      ctx.fill()
      for (const { e, age } of all) if ((e.depth ?? FRONT) < 10) paintOne(ctx, e, age)
      far.draw(ctx)
      const shown = body.follow(pose, name + act, name === 'rest' ? 0.35 : name === 'let go' ? 0.01 : 0.12, dt)
      const cloth = body.dress(shown, dt, [0, 0])
      if (seen) {
        ctx.save()
        ctx.translate(x, 0)
        drawFigure(ctx, look, shown, cloth)
        ctx.restore()
      }
      near.draw(ctx)
      for (const { e, age } of all) if ((e.depth ?? FRONT) >= 10) paintOne(ctx, e, age)
    },
  }
}
