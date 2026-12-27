import { clamp } from '../../../powers/kit'
import { band, course, dice, spark, type Joint } from './bolts'
import { edgeOf, type Look, type Pose } from './figure'
import { along, type Track } from './tracks'

/* The trail a blade leaves. It is made from where the blade really goes, so a slash and the arm behind
   it are always one movement: broad and bright at the steel, thin where it began, and torn as it fades.
   What the blade is imbued with runs along that trail as a second, thinner layer. */

/** What runs along a trail: lightning, or loose strands of ink. */
export interface Vein {
  kind: 'bolt' | 'ink'
  color: number
  core: number
  /** The edge of lightning. */
  rim?: number
}

export interface Edge {
  /** The point, and somewhere further in along the blade. */
  x: number
  y: number
  inX: number
  inY: number
  near: boolean
  /** When the blade is here, as a share of the swing. */
  k: number
}
export interface Smear {
  edges: Edge[]
  /** Seconds since it began, how long the swing takes, and how long it hangs on after it. */
  age: number
  sweep: number
  linger: number
  face: number
  /** Where the feet are. It moves with whoever swings, until they have finished. */
  at: () => { x: number; y: number } | null
  x: number
  y: number
  /** Seconds of the swing that have been shown, for as long as it goes on. The trail then never runs ahead of the blade. */
  shown: () => number | null
  /** Its body and its bright edge. */
  color: number
  core: number
  /** 0 to 1: how much of the blade's length it fills. */
  deep: number
  veins?: readonly Vein[]
  /** Steel leaves the usual trail, and a brush bristles of ink with a pale rim. */
  made?: 'steel' | 'brush'
  /** The brightest color of a brush's rim. */
  rim?: number
  /** One more color among a brush's bristles. */
  third?: number
  /** It is made of fire instead. */
  fire?: Fire
}

const SAMPLES = 90
/** Units between two points of a trail: close enough together to look round. */
const APART = 6
/** A swing worked out from the fighter's own poses. `size` stretches it to how far it really reaches,
    and `grow` is how much larger than usual the whole fighter is. */
export const sample = (look: Look, track: Track, from: number, to: number, size: number, { grow = 1, other = false } = {}): Edge[] => {
  const edges: Edge[] = []
  for (let i = 0; i <= SAMPLES; i++) {
    const k = i / SAMPLES
    const pose = along(track, from + (to - from) * k)
    const { hand, tip, near } = edgeOf(look, pose, other)
    const [cx, cy] = [pose.shift, -52]
    const [x, y] = [(cx + (tip[0] - cx) * size) * grow, (cy + (tip[1] - cy) * size) * grow]
    const last = edges.at(-1)
    if (last && i < SAMPLES && Math.hypot(x - last.x, y - last.y) < APART) continue
    edges.push({ x, y, inX: (hand[0] + (tip[0] - hand[0]) * 0.12) * grow, inY: (hand[1] + (tip[1] - hand[1]) * 0.12) * grow, near, k })
  }
  return edges
}

/** The swing of a blade nobody holds, round a point before whoever sent it. It matches `drawFloating`. */
export const floated = (up: boolean, reach: number): Edge[] => {
  const [from, to] = up ? [0.95, -1.5] : [-2.1, 0.6]
  return Array.from({ length: 48 }, (_, i) => {
    const k = i / 47
    const a = from + (to - from) * k * k * (3 - 2 * k)
    const [cos, sin, far] = [Math.cos(a), Math.sin(a) * 0.8, reach - 18]
    return { x: 18 + cos * far, y: -58 + sin * far, inX: 18 + cos * 56, inY: -58 + sin * 56, near: true, k }
  })
}

/** A charged cut: the same upright bow as the other slashes, only larger. It goes down in front, or up. */
export const bow = (wide: number, tall: number, up: boolean): Edge[] => {
  const [from, to] = [up ? -1.75 : -2.35, 0.85]
  return Array.from({ length: 60 }, (_, i) => {
    const k = i / 59
    const a = up ? to + (from - to) * k : from + (to - from) * k
    const [cos, sin] = [Math.cos(a), Math.sin(a)]
    return { x: 6 + cos * wide, y: -52 + sin * tall, inX: 6 + cos * wide * 0.6, inY: -52 + sin * tall * 0.6, near: true, k }
  })
}

/** A thrust: one narrow stroke along the blade of `pose` and on past its point, broadest a little before its end. */
export const spike = (look: Look, pose: Pose, reach: number, half: number): Edge[] => {
  const { hand, tip } = edgeOf(look, pose)
  const long = Math.hypot(tip[0] - hand[0], tip[1] - hand[1]) || 1
  const [dx, dy] = [(tip[0] - hand[0]) / long, (tip[1] - hand[1]) / long]
  return Array.from({ length: 40 }, (_, i) => {
    const k = i / 39
    const [x, y] = [hand[0] + dx * (6 + k * reach), hand[1] + dy * (6 + k * reach)]
    const wide = half * (k < 0.72 ? 0.12 + 0.88 * (k / 0.72) ** 1.3 : ((1 - k) / 0.28) ** 0.8)
    return { x: x + dy * wide, y: y - dx * wide, inX: x - dy * wide, inY: y + dx * wide, near: true, k }
  })
}

/** The same swing turned by `tilt`, round the middle of whoever makes it. */
export const turned = (edges: readonly Edge[], tilt: number): Edge[] => {
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)]
  const turn = (x: number, y: number) => [x * cos - (y + 48) * sin, x * sin + (y + 48) * cos - 48] as const
  return edges.map((edge) => {
    const [x, y] = turn(edge.x, edge.y)
    const [inX, inY] = turn(edge.inX, edge.inY)
    return { ...edge, x, y, inX, inY }
  })
}

/** Uneven, but the same every time. */
const rough = (i: number) => (((i * 7919 + 13) % 31) / 31)

/** What the trails need of whatever they are drawn with. */
export interface Pen {
  clear?: () => unknown
  fillStyle: (color: number, alpha?: number) => unknown
  fillTriangle: (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => unknown
}

/** The colors of a fire, from its edge to its heart. */
export interface Fire {
  edge: number
  deep: number
  mid: number
  bright: number
}

/** The streaks a trail of fire or ink is made of: from where to where along it, how far in from its outer edge, how thick, and how far its end whips out. */
type Streak = readonly [from: number, to: number, into: number, half: number, whip: number]
/** Tongues that leave its edges, so that it is ragged on both sides. */
const TONGUES: readonly Streak[] = [
  [0.02, 0.3, 0.16, 0.12, -0.42],
  [0.15, 0.46, 0.12, 0.13, -0.5],
  [0.34, 0.62, 0.08, 0.14, -0.46],
  [0.52, 0.8, 0.06, 0.14, -0.48],
  [0.72, 1, 0.08, 0.13, -0.4],
  [0.1, 0.42, 0.56, 0.12, 0.34],
  [0.32, 0.64, 0.62, 0.13, 0.4],
  [0.54, 0.84, 0.66, 0.13, 0.42],
  [0.76, 1, 0.62, 0.12, 0.34],
]
/** The bright ones that run through it, and the holes in it. */
const HEARTS: readonly Streak[] = [
  [0.06, 0.48, 0.26, 0.1, -0.14],
  [0.3, 0.74, 0.14, 0.12, -0.16],
  [0.55, 1, 0.24, 0.18, -0.16],
  [0.4, 0.86, 0.56, 0.11, 0.12],
  [0.72, 0.99, 0.62, 0.1, 0.14],
]
const HOLES: readonly Streak[] = [
  [0.28, 0.5, 0.4, 0.07, 0.03],
  [0.52, 0.72, 0.42, 0.08, -0.04],
  [0.13, 0.28, 0.36, 0.05, 0],
  [0.74, 0.88, 0.45, 0.05, 0.03],
]
/** Two more inks that run through a black stroke. */
const REDS: readonly Streak[] = [
  [0.02, 0.4, 0.3, 0.13, -0.1],
  [0.28, 0.7, 0.2, 0.16, -0.12],
  [0.6, 1, 0.3, 0.19, -0.14],
  [0.46, 0.8, 0.66, 0.08, 0.1],
]
const WHITES: readonly Streak[] = [
  [0.14, 0.5, 0.52, 0.08, 0.12],
  [0.42, 0.78, 0.46, 0.09, 0.1],
  [0.7, 0.99, 0.62, 0.11, 0.12],
  [0.5, 0.72, 0.1, 0.05, -0.08],
]
/** The hairs that part from a brush stroke, and the light on its wet ink. */
const HAIRS: readonly Streak[] = [
  [0.05, 0.44, 0.58, 0.05, 0.34],
  [0.2, 0.64, 0.6, 0.06, 0.42],
  [0.42, 0.82, 0.6, 0.06, 0.44],
  [0.62, 0.97, 0.58, 0.05, 0.36],
  [0.34, 0.72, 0.1, 0.04, -0.24],
]
const GLINTS: readonly Streak[] = [
  [0.1, 0.5, 0.2, 0.035, 0.04],
  [0.42, 0.9, 0.17, 0.05, 0.05],
  [0.56, 0.86, 0.4, 0.025, 0.06],
]

export const createSmears = (front: Pen, behind: Pen) => {
  let live: Smear[] = []
  const draw = (s: Smear) => {
    const last = s.edges.length - 1
    const swung = clamp(s.age / s.sweep)
    const next = s.edges.findIndex(({ k }) => k > swung)
    const [a, b] = [s.edges[next - 1], s.edges[next]]
    const head = a && b ? next - 1 + (swung - a.k) / (b.k - a.k) : swung >= 1 ? last : 0
    const over = clamp((s.age - s.sweep) / s.linger)
    // The far end catches up while it hangs in the air
    const tail = clamp((s.age - s.sweep * 0.55) / (s.sweep + s.linger)) ** 1.4 * last * 0.9
    if (head - tail < 0.5) return
    const point = (u: number) => {
      const i = Math.min(last - 1, Math.floor(u))
      const [a, b] = [s.edges[i]!, s.edges[i + 1]!]
      const k = u - i
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, inX: a.inX + (b.inX - a.inX) * k, inY: a.inY + (b.inY - a.inY) * k, near: a.near }
    }
    const steps = Math.max(4, Math.ceil(head - tail))
    /** One strip along the swing, from `out` to `into` of its width, counted from the edge inwards. */
    const strip = (color: number, alpha: number, out: number, into: number, swell = 0) => {
      let was: { ax: number; ay: number; bx: number; by: number; near: boolean; thick: number } | null = null
      for (let n = 0; n <= steps; n++) {
        const k = n / steps
        const at = point(tail + (head - tail) * k)
        const torn = over > 0.2 ? clamp(1 - ((over - 0.2) / 0.8) * (0.7 + rough(n) * 1.1)) : 1
        const shape = k ** 0.75 * (0.35 + 0.65 * Math.min(1, (1 - k) * 5 + (1 - over)))
        const thick = s.deep * shape * (1 - over * 0.55) * torn
        const [dx, dy] = [at.inX - at.x, at.inY - at.y]
        const long = Math.hypot(dx, dy) || 1
        const place = (share: number, extra: number) => [s.x + s.face * (at.x + dx * share + (dx / long) * extra), s.y + at.y + dy * share + (dy / long) * extra] as const
        const [ax, ay] = place(thick * out, -swell)
        const [bx, by] = place(thick * into, swell)
        if (was && (thick > 0.015 || was.thick > 0.015)) {
          const g = at.near ? front : behind
          g.fillStyle(color, alpha)
          g.fillTriangle(was.ax, was.ay, ax, ay, bx, by)
          g.fillTriangle(was.ax, was.ay, bx, by, was.bx, was.by)
        }
        was = { ax, ay, bx, by, near: at.near, thick }
      }
    }
    const seen = 1 - over ** 3
    /** A line along the swing, moved off its course by `off`. */
    const thread = (color: number, alpha: number, width: number, off: (n: number, k: number) => number) => {
      let was: { x: number; y: number; near: boolean } | null = null
      for (let n = 0; n <= steps; n++) {
        const k = n / steps
        const at = point(tail + (head - tail) * k)
        const [dx, dy] = [at.inX - at.x, at.inY - at.y]
        const share = off(n, k)
        const now = { x: s.x + s.face * (at.x + dx * share), y: s.y + at.y + dy * share, near: at.near }
        if (was) {
          const [lx, ly] = [now.x - was.x, now.y - was.y]
          const long = Math.hypot(lx, ly) || 1
          const half = (width / 2) * Math.min(1, k * 4, (1 - k) * 8 + 0.4) * (1 - over * 0.5)
          const [nx, ny] = [(-ly / long) * half, (lx / long) * half]
          const g = now.near ? front : behind
          g.fillStyle(color, alpha)
          g.fillTriangle(was.x + nx, was.y + ny, was.x - nx, was.y - ny, now.x + nx, now.y + ny)
          g.fillTriangle(was.x - nx, was.y - ny, now.x + nx, now.y + ny, now.x - nx, now.y - ny)
        }
        was = now
      }
    }
    const beat = Math.floor(s.age * 26)
    const vein = ({ kind, color, core, rim = 0x102a45 }: Vein, i: number) => {
      if (kind === 'ink') {
        const sway = (n: number, k: number) => 0.06 + i * 0.15 + Math.sin(k * 7 + i * 2.1 + s.age * 9) * 0.05 + (rough(n + i * 5) - 0.5) * 0.03 - over * 0.08 * (i - 1)
        thread(core, 0.75 * seen, 6.5 - i, sway)
        thread(color, seen, 4.4 - i * 0.7, sway)
      } else {
        // Another way every few frames, over a part of the trail
        const long = head - tail
        const from = dice(beat + i * 5, 2) * 0.35
        const to = Math.min(1, from + 0.5 + dice(beat + i * 5, 3) * 0.35)
        const line = course(
          (k, off) => {
            const at = point(tail + long * (from + (to - from) * k))
            const share = 0.3 + i * 0.24 + off
            return { x: s.x + s.face * (at.x + (at.inX - at.x) * share), y: s.y + at.y + (at.inY - at.y) * share, near: at.near }
          },
          beat * 3 + i * 7,
          Math.max(2, Math.round(long / 11)),
          0.42,
          2.7 * (1 - over * 0.6),
        )
        spark(({ near }) => (near ? front : behind), [line], { rim, body: color, core }, 0.9, seen)
      }
    }
    const swinging = clamp((s.sweep - s.age) / (s.sweep * 0.3))
    /** How thick a ragged trail is along the way: most behind the blade, and drawn out to a point once it has passed. */
    const full = (k: number) => Math.sin(Math.PI * Math.min(1, k * 0.72)) ** 0.85 * Math.min(1, (1 - k) * (3.2 + swinging * 9) + swinging * 0.3)
    const ribbon = (color: number, more: number, [from, to]: readonly [number, number], off: (k: number) => number, half: (k: number) => number) => {
      if (to - from < 0.01) return
      const count = Math.max(6, Math.min(22, Math.ceil((to - from) * (head - tail) * 0.8)))
      const joints: Joint[] = []
      for (let n = 0; n <= count; n++) {
        const k = n / count
        const share = from + (to - from) * k
        const at = point(tail + (head - tail) * clamp(share))
        const [dx, dy] = [at.inX - at.x, at.inY - at.y]
        const wide = s.deep * full(share)
        const w = half(k) * wide * Math.hypot(dx, dy)
        // What is left of a fire rises
        joints.push({ x: s.x + s.face * (at.x + dx * off(k) * wide), y: s.y + at.y + dy * off(k) * wide - (s.fire ? over * over * 14 * (1 - k) : 0), w: w > 0.4 ? w + more : 0, lit: 0, near: at.near })
      }
      band(({ near }) => (near ? front : behind), joints, ({ w }) => w, color, seen)
    }
    /** `left` is how much of their thickness is left, and `runs` how much they slide about. */
    const streaks = (list: readonly Streak[], color: number, more: number, left: number, runs: number) => {
      for (const [i, [a, b, into, half, whip]] of list.entries()) {
        const slip = Math.sin(s.age * 7 + i * 1.9) * 0.03 * runs
        const from = a + slip + (b - a) * over * 0.45 * (0.6 + rough(i * 3) * 0.8)
        const to = Math.min(1, b + slip - (b - a) * over * 0.2 * rough(i * 5 + 1))
        // Round towards the blade, with a long thin end that whips away from the middle
        ribbon(color, more, [from, to], (k) => into + whip * (1 + over * 0.7) * (1 - k) ** 2, (k) => half * left * 1.75 * k ** 1.15 * (1 - k) ** 0.42)
      }
    }
    /** Fire along the swing: one body that tapers at both ends, with tongues that whip off it. It burns away until only they are left. */
    const burn = ({ edge, deep, mid, bright }: Fire) => {
      const body = clamp(1 - over * 1.9)
      const thin = 1 - over * 0.8
      for (const [color, more] of [[0x08080b, 3], [edge, 1.8], [mid, 0]] as const) {
        if (body > 0) ribbon(color, more, [over * 0.35, 1], () => 0.36, () => 0.27 * body)
        streaks(TONGUES, color, more, thin, 1)
      }
      streaks(HEARTS, bright, 0, thin, 2)
      if (over < 0.6) streaks(HOLES, deep, 0, (1 + over) * body, 2)
    }
    if (s.fire) {
      burn(s.fire)
      return
    }
    if (s.made === 'brush' && s.third !== undefined) {
      // Three wet inks in one stroke, none of them mixed
      const left = 1 - over * 0.85
      for (const [color, more] of [[s.rim ?? s.core, 1.8], [s.color, 0]] as const) {
        ribbon(color, more, [0, 1], () => 0.38, () => 0.36 * left)
        streaks(TONGUES, color, more, left * 0.8, 0)
      }
      streaks(REDS, s.core, 0, left, 1)
      streaks(WHITES, s.third, 0, left, 1)
      return
    }
    if (s.made === 'brush') {
      // One wet body, and the hairs of the brush that part from it on the inside. Every stroke ends in a point
      const left = 1 - over * 0.85
      for (const [color, more] of [[s.rim ?? s.core, 2], [s.color, 0]] as const) {
        ribbon(color, more, [over * 0.2, 1], () => 0.36, (k) => 0.34 * left * Math.min(1, k * 3.5) ** 0.8)
        streaks(HAIRS, color, more * 0.7, left, 0.4)
      }
      streaks(GLINTS, s.core, 0, left, 0.6)
      s.veins?.forEach(vein)
      return
    }
    strip(0x08080b, 0.85 * seen, 0, 1, 2.4)
    strip(s.color, 0.96 * seen, 0, 1)
    strip(s.core, seen, 0.03, 0.46)
    // Where the brush ran dry
    strip(0x08080b, 0.4 * seen, 0.62, 0.68)
    strip(s.core, 0.8 * seen, 0.8, 0.85)
    s.veins?.forEach(vein)
  }
  return {
    add: (smear: Omit<Smear, 'age' | 'x' | 'y'>) => {
      const { x, y } = smear.at() ?? { x: 0, y: 0 }
      // Fire takes longer to burn out than steel does to fade
      live.push({ ...smear, linger: smear.linger * (smear.fire ? 1.6 : 1), age: 0, x, y })
    },
    update: (dt: number) => {
      front.clear?.()
      behind.clear?.()
      live = live.filter((s) => {
        const shown = s.age < s.sweep ? s.shown() : null
        s.age = shown === null ? s.age + dt : Math.max(s.age, Math.min(shown, s.sweep))
        return s.age < s.sweep + s.linger
      })
      for (const s of live) {
        const at = s.age < s.sweep + s.linger * 0.3 ? s.at() : null
        if (at) [s.x, s.y] = [at.x, at.y]
        draw(s)
      }
    },
    clear: () => {
      live = []
      front.clear?.()
      behind.clear?.()
    },
  }
}
