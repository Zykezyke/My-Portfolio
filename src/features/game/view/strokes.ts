import { clamp } from '../../../powers/kit'
import { band, dice, type Joint } from './bolts'
import type { Pen } from './smears'

/* Cuts that no blade in sight makes: what the ability cards leave in the air, along any line. */

type Point = readonly [number, number]
interface Stroke {
  /** Its way, from 0 to 1. */
  path: (k: number) => Point
  /** Half its width where it is broadest. */
  half: number
  rim: number
  color: number
  core?: number
  /** Seconds it takes to run along its way, and until it is gone. */
  sweep: number
  life: number
  delay?: number
  /** Broadest at its start, like a thorn, rather than in the middle. */
  thorn?: boolean
}

/** The long, thin blade shape everything here is made of: pointed at both ends, with a dark edge. */
const sliver = (g: Pen, path: Stroke['path'], from: number, to: number, half: number, { rim, color, core }: Pick<Stroke, 'rim' | 'color' | 'core'>, alpha: number, thorn = false) => {
  if (to - from < 0.02 || half < 0.2) return
  const joints: Joint[] = Array.from({ length: 25 }, (_, i) => {
    const k = i / 24
    const [x, y] = path(from + (to - from) * k)
    return { x, y, w: half * (thorn ? (1 - k) ** 0.8 * Math.min(1, k * 6 + 0.3) : Math.sin(Math.PI * k ** 0.8) ** 0.75), lit: 0 }
  })
  for (const [tone, more, share] of [[rim, 2, 1], [color, 0, 1], ...(core === undefined ? [] : [[core, 0, 0.4] as const])] as const)
    band(() => g, joints, ({ w }) => (w > 0.15 ? w * share + more : 0), tone, alpha)
}

/** Long Shadow while it waits: the way of the dash hangs in the air as a thin dark cut, which trembles and fills with light just before it strikes. `k` runs from 0 to 1. */
export const hang = (g: Pen, [x, y]: Point, [toX, toY]: Point, k: number, time: number, color: number) => {
  const tense = clamp((k - 0.7) / 0.3)
  const path = (at: number): Point => [x + (toX - x) * at, y + (toY - y) * at + Math.sin(at * 9 + time * 7) * 1.6 * (1 - tense) + Math.sin(at * 40 + time * 70) * 1.5 * tense]
  sliver(g, path, 0, 1, 3.4 + 1.8 * tense, { rim: color, color: 0x0b0a10, core: tense > 0 ? color : undefined }, 0.5 + 0.35 * k)
}

export const createStrokes = (g: Pen) => {
  let live: (Stroke & { age: number })[] = []
  const add = (stroke: Stroke) => void live.push({ ...stroke, age: -(stroke.delay ?? 0) })
  return {
    /** Long Shadow strikes: one straight cut that runs along all of it, and a thinner one on either side. */
    shadow: (from: Point, to: Point, color: number) => {
      const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
      const far = Math.hypot(dx, dy) || 1
      const [ux, uy] = [dx / far, dy / far]
      const line = (more: number, off: number, bow: number) => (k: number): Point => {
        const along = -more + (far + 2 * more) * k
        const side = off + Math.sin(Math.PI * k) * bow
        return [from[0] + ux * along + uy * side, from[1] + uy * along - ux * side]
      }
      add({ path: line(34, 0, 7), half: 11, rim: 0x08080b, color, core: 0xfbf6ec, sweep: 0.07, life: 0.3 })
      for (const side of [-1, 1]) add({ path: line(-far * 0.12, side * 13, side * 6), half: 2.4, rim: 0x08080b, color: 0xfbf6ec, sweep: 0.1, life: 0.24, delay: 0.03 })
    },
    /** Ghost Step: a pale cut slants through whoever was passed. */
    ghost: (x: number, y: number, face: number) => {
      for (const [i, half] of [6, 2.2].entries())
        add({ path: (k) => [x + face * (k - 0.5) * 118, y + (0.5 - k) * 46 + i * 13 + Math.sin(Math.PI * k) * -9], half, rim: 0x2b2940, color: 0xb9b4e2, core: 0xffffff, sweep: 0.07, life: 0.3, delay: i * 0.05 })
    },
    /** Mirror Edge: the blade goes once around the player. */
    mirror: (x: number, y: number, r: number, face: number) => {
      for (const [i, half] of [9, 3].entries())
        add({
          path: (k) => {
            const a = -2.4 + k * 5.7 + i * 0.5
            const far = r * (0.86 - i * 0.16)
            return [x + face * Math.cos(a) * far, y + Math.sin(a) * far * 0.42]
          }, half, rim: 0x27303a, color: 0xc9dbe6, core: 0xffffff, sweep: 0.13, life: 0.36, delay: i * 0.03,
        })
    },
    /** Thorn Guard: thorns shoot out on every side. */
    thorns: (x: number, y: number, r: number) => {
      for (let i = 0; i < 13; i++) {
        const a = (i / 13) * Math.PI * 2 + dice(i, 3) * 0.3
        const far = r * (0.7 + dice(i, 5) * 0.35)
        const bend = (dice(i, 7) - 0.5) * 0.5
        add({ path: (k) => [x + Math.cos(a + bend * k * k) * (22 + (far - 22) * k), y + Math.sin(a + bend * k * k) * (22 + (far - 22) * k) * 0.8], half: 6.5, rim: 0x0c130d, color: 0x4d7a4a, core: 0xb9d49a, sweep: 0.08, life: 0.38, delay: (i % 3) * 0.015, thorn: true })
      }
    },
    /** Red Thread: it runs from whoever was hit to the player, in one loose curve. */
    thread: ([x, y]: Point, [toX, toY]: Point) => {
      const sag = 26 + Math.abs(toX - x) * 0.14
      for (const [i, half] of [2.1, 1.2].entries())
        add({ path: (k) => [x + (toX - x) * k, y + (toY - y) * k - Math.sin(Math.PI * k) * sag * (i ? -0.5 : 1) + Math.sin(k * 12) * 3], half, rim: 0x3a0a0c, color: 0xe2403a, sweep: 0.2, life: 0.55, delay: i * 0.05 })
    },
    update: (dt: number) => {
      g.clear?.()
      live = live.filter((stroke) => (stroke.age += dt) < stroke.life)
      for (const { age, path, sweep, life, half, thorn, ...tones } of live) {
        if (age < 0) continue
        const over = clamp((age - sweep) / (life - sweep))
        const head = 1 - (1 - clamp(age / sweep)) ** 2
        // It thins out from where it began
        sliver(g, path, thorn ? 0 : over ** 2 * 0.7, head, half * (1 - over) ** 0.7, tones, 1 - over ** 3, thorn)
      }
    },
    clear: () => {
      live = []
      g.clear?.()
    },
  }
}
