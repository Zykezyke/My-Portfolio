import { clamp } from '../../../powers/kit'
import type { Pen } from './smears'

/* Lightning: a line with a few hard bends, heavy and pointed where it turns and thin in between, with
   white only in the heavy parts. A strike comes down, bursts where it lands, breaks into pieces and is
   gone, and never takes the same way twice. */

export interface Joint {
  x: number
  y: number
  /** Half its width here. */
  w: number
  /** How much of that is white. */
  lit: number
  /** Whether the line turns here. */
  bend?: boolean
  near?: boolean
}
export interface Glare {
  rim: number
  body: number
  core: number
}
export const BLUE: Glare = { rim: 0x102a45, body: 0x55b2fa, core: 0xffffff }
/** Black all through, in a pale violet edge. */
export const DARK: Glare = { rim: 0xb79cf0, body: 0x120c1c, core: 0x2c1d48 }

/** 0 to 1, uneven, but the same for the same numbers. */
export const dice = (seed: number, i: number) => {
  const n = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453
  return n - Math.floor(n)
}

/** A band through points, as wide as each of them says. */
export const band = (penAt: (joint: Joint) => Pen, joints: readonly Joint[], wide: (joint: Joint) => number, color: number, alpha: number) => {
  let was: readonly [number, number, number, number] | null = null
  for (const [i, joint] of joints.entries()) {
    const [a, b] = [joints[i - 1] ?? joint, joints[i + 1] ?? joint]
    const [dx, dy] = [b.x - a.x, b.y - a.y]
    const long = Math.hypot(dx, dy) || 1
    const half = wide(joint)
    const [nx, ny] = [(-dy / long) * half, (dx / long) * half]
    const now = [joint.x + nx, joint.y + ny, joint.x - nx, joint.y - ny] as const
    if (was) {
      // Where it goes behind the fighter, both sides draw the piece between them, so no gap shows
      for (const g of new Set([penAt(a), penAt(joint)])) {
        g.fillStyle(color, alpha)
        g.fillTriangle(was[0], was[1], was[2], was[3], now[0], now[1])
        g.fillTriangle(was[2], was[3], now[0], now[1], now[2], now[3])
      }
    }
    was = now
  }
}

/** Draws lines of lightning as one: all edges, then all bodies, then the white in them. */
export const spark = (penAt: (joint: Joint) => Pen, lines: readonly (readonly Joint[])[], { rim, body, core }: Glare, edge: number, alpha = 1) => {
  /** Where the line turns, it runs on a little to a point. */
  const spurs = (more: number, color: number) => {
    for (const joints of lines)
      for (const [i, joint] of joints.entries()) {
        const before = joints[i - 1]
        if (!joint.bend || !before || joint.w < 1) continue
        const g = penAt(joint)
        const [dx, dy] = [joint.x - before.x, joint.y - before.y]
        const long = Math.hypot(dx, dy) || 1
        const [ux, uy] = [dx / long, dy / long]
        const [half, reach] = [joint.w * 0.75 + more, joint.w * 2.6 + more * 2]
        g.fillStyle(color, alpha)
        g.fillTriangle(joint.x - uy * half, joint.y + ux * half, joint.x + uy * half, joint.y - ux * half, joint.x + ux * reach, joint.y + uy * reach)
      }
  }
  for (const joints of lines) band(penAt, joints, ({ w }) => (w > 0.05 ? w + edge : 0), rim, alpha)
  spurs(edge, rim)
  for (const joints of lines) band(penAt, joints, ({ w }) => w, body, alpha)
  spurs(0, body)
  for (const joints of lines) band(penAt, joints, ({ w, lit }) => w * lit, core, alpha)
}

/** A line of lightning along any course: `place` turns a share of the way and a distance off it into a point. */
export const course = (place: (k: number, off: number) => { x: number; y: number; near?: boolean }, seed: number, bends: number, sway: number, width: number): Joint[] => {
  const joints: Joint[] = [{ ...place(0, 0), w: width * 0.2, lit: 0 }]
  let side = dice(seed, 1) > 0.5 ? 1 : -1
  let [k, off] = [0, 0]
  for (let i = 1; i <= bends; i++) {
    const next = Math.min(0.96, (i + (dice(seed, i * 3) - 0.5) * 0.75) / (bends + 1))
    const out = side * sway * (0.35 + dice(seed, i * 5) * 0.65)
    side = -side
    // Two small kinks on the way to the next bend
    for (const s of [0.36, 0.68]) joints.push({ ...place(k + (next - k) * s, off + (out - off) * s + (dice(seed, i * 7 + s * 10) - 0.5) * sway * 0.36), w: width * (0.26 + dice(seed, i * 11 + s) * 0.2), lit: 0.15 })
    joints.push({ ...place(next, out), w: width * (0.75 + dice(seed, i * 13) * 0.5), lit: 0.62, bend: true })
    ;[k, off] = [next, out]
  }
  joints.push({ ...place(k + (1 - k) * 0.5, off * 0.35), w: width * 0.4, lit: 0.4 }, { ...place(1, 0), w: width * 0.12, lit: 0 })
  return joints
}

/** A whole bolt between two points: the line itself, a thinner one that leaves it and comes back, and one or two loose ends. */
export const forked = (seed: number, from: readonly [number, number], to: readonly [number, number], width: number): Joint[][] => {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
  const long = Math.hypot(dx, dy) || 1
  const main = course((k, off) => ({ x: from[0] + dx * k - (dy / long) * off, y: from[1] + dy * k + (dx / long) * off }), seed, Math.max(2, Math.round(long / 85)), Math.min(46, long * 0.17), width)
  const bends = main.filter(({ bend }) => bend)
  const lines = [main]
  const at = Math.floor(dice(seed, 40) * (bends.length - 1))
  const [a, b] = [bends[at], bends[at + 1]]
  if (a && b) {
    // Around a hole
    const way = Math.sign((b.x - a.x) * dy - (b.y - a.y) * dx) || 1
    const [mx, my] = [(a.x + b.x) / 2 + (dy / long) * way * 20 * (width / 7), (a.y + b.y) / 2 - (dx / long) * way * 20 * (width / 7)]
    lines.push([{ ...a, w: width * 0.4, lit: 0.2, bend: false }, { x: mx, y: my, w: width * 0.5, lit: 0.45, bend: true }, { ...b, w: width * 0.22, lit: 0, bend: false }])
  }
  for (const [i, joint] of bends.entries()) {
    if (dice(seed, 60 + i) < 0.45) continue
    const turn = (dice(seed, 70 + i) > 0.5 ? 1 : -1) * (0.5 + dice(seed, 80 + i) * 0.5)
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    const [ux, uy] = [(dx * cos - dy * sin) / long, (dx * sin + dy * cos) / long]
    const reach = Math.min(90, long * 0.3) * (0.6 + dice(seed, 90 + i) * 0.4)
    lines.push(course((k, off) => ({ x: joint.x + ux * reach * k - uy * off, y: joint.y + uy * reach * k + ux * off }), seed + i + 5, 1, 9, width * 0.45))
  }
  return lines
}

/** The burst where it lands: a crown of uneven spikes that come loose and fly off. */
const crown = (g: Pen, seed: number, x: number, y: number, size: number, k: number, { rim, body, core }: Glare) => {
  const spikes = Array.from({ length: 6 }, (_, i) => {
    const a = -Math.PI * (0.08 + (i / 5) * 0.84) + (dice(seed, 100 + i) - 0.5) * 0.2
    const long = size * (0.5 + dice(seed, 110 + i) * 0.7) * (i === 0 || i === 5 ? 1.05 : 0.8)
    return { cos: Math.cos(a), sin: Math.sin(a), long }
  })
  const out = clamp((k - 0.25) / 0.75)
  for (const [color, more, share] of [[rim, 2.4, 1], [body, 0, 1], [core, 0, 0.68]] as const) {
    g.fillStyle(color, 1)
    for (const { cos, sin, long } of spikes) {
      const grown = Math.min(1, 0.45 + k * 3)
      const [near, far] = [long * out * 0.8, long * grown * (0.75 + out * 0.5) * (share < 1 ? 0.9 : 1) + more * 2]
      const half = (size * 0.17 * share + more) * (1 - out)
      // Widest a third of the way out once it is loose, and at the foot before
      const wide = near + (far - near) * 0.22 * out
      const [mx, my] = [x + cos * wide, y + sin * wide]
      g.fillTriangle(mx - sin * half, my + cos * half, mx + sin * half, my - cos * half, x + cos * far, y + sin * far)
      if (out > 0) g.fillTriangle(mx - sin * half, my + cos * half, mx + sin * half, my - cos * half, x + cos * near, y + sin * near)
    }
  }
}

interface Live {
  seed: number
  from: readonly [number, number]
  to: readonly [number, number]
  width: number
  life: number
  age: number
  glare: Glare
  /** How large its burst is, if it has one. */
  bursts: number
}

export const createBolts = (g: Pen) => {
  let live: Live[] = []
  let count = 0
  const draw = ({ seed, from, to, width, life, age, glare, bursts }: Live) => {
    const k = age / life
    const [come, gone] = [clamp(k / 0.14), clamp((k - 0.4) / 0.6)]
    // Another way down every few frames
    const lines = forked(seed + Math.floor(k * 4) * 17, from, to, width)
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1
    const seen = lines.map((joints) =>
      joints.map((joint) => {
        const down = ((joint.x - from[0]) * (to[0] - from[0]) + (joint.y - from[1]) * (to[1] - from[1])) / long ** 2
        // It arrives from its start, and leaves from there too, the thin parts first
        const left = clamp((come * 1.15 - down) * 9) * clamp((down - gone * 1.1 + 0.25) * 5) * clamp(1.15 - gone * (joint.bend ? 0.9 : 1.7))
        return { ...joint, w: joint.w * left }
      }),
    )
    band(() => g, seen[0]!, ({ w }) => w * 2.6, glare.body === BLUE.body ? glare.body : glare.rim, 0.16)
    spark(() => g, seen, glare, Math.min(2, 0.5 + width * 0.25))
    if (bursts && k > 0.1) crown(g, seed, to[0], to[1], bursts, clamp((k - 0.1) / 0.75), glare)
  }
  return {
    /** From one point to another. With `bursts` it lands there. */
    add: (from: Live['from'], to: Live['to'], { width = 3, life = 0.16, glare = BLUE, bursts = 0 }: Partial<Pick<Live, 'width' | 'life' | 'glare' | 'bursts'>> = {}) => {
      live.push({ seed: (count = (count + 1) % 997), from, to, width, life, age: 0, glare, bursts })
    },
    update: (dt: number) => {
      g.clear?.()
      live = live.filter((bolt) => (bolt.age += dt) < bolt.life)
      live.forEach(draw)
    },
    clear: () => {
      live = []
      g.clear?.()
    },
  }
}
