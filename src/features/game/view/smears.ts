import type { GameObjects } from 'phaser'
import { clamp } from '../../../powers/kit'
import { edgeOf, type Look } from './figure'
import { along, type Track } from './tracks'

/* The trail a blade leaves. It is made from where the blade really goes, so a slash and the arm behind
   it are always one movement: broad and bright at the steel, thin where it began, and torn as it fades.
   What the blade is imbued with runs along that trail as a second, thinner layer. */

/** What runs along a trail: lightning, flames that lick off its outer edge, or loose strands of ink. */
export interface Vein {
  kind: 'bolt' | 'fire' | 'ink'
  color: number
  core: number
  /** The outline of flames, if it isn't black. */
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
export type Pen = Pick<GameObjects.Graphics, 'clear' | 'fillStyle' | 'fillTriangle'>

/** One flame: from its foot it goes `up`, and bends back against `on` to a point. */
export const tongue = (g: Pen, { x, y, up, on, high, half, broad }: { x: number; y: number; up: readonly [number, number]; on: readonly [number, number]; high: number; half: number; broad?: boolean }, color: number, alpha: number, size = 1, more = 0) => {
  g.fillStyle(color, alpha)
  const rows = 8
  // One that stands on its own keeps its foot upright, and one on a trail has its foot along it
  const upright = broad === true
  let was: readonly [number, number, number, number] | null = null
  for (let i = 0; i <= rows; i++) {
    const k = i / rows
    // It sweeps back from the foot, and its tip turns up again
    const rise = (high * size + more * 1.8) * (upright ? k : 0.35 * k + 0.65 * k ** 2) - (1 - k) * (5 + more)
    const back = high * size * (upright ? 1.6 * k ** 1.9 : 1.35 * Math.sin((k * Math.PI) / 2))
    // Full near the foot, then drawn out to a point
    const wide = (half * size + more) * (1 - k) * (1 + 0.6 * Math.sin(k * Math.PI))
    const [mx, my] = [x + up[0] * rise - on[0] * back, y + up[1] * rise - on[1] * back]
    const [ax, ay] = upright ? [1, 0] : on
    const now = [mx + ax * wide, my + ay * wide, mx - ax * wide, my - ay * wide] as const
    if (was) {
      g.fillTriangle(was[0], was[1], was[2], was[3], now[0], now[1])
      g.fillTriangle(was[2], was[3], now[0], now[1], now[2], now[3])
    }
    was = now
  }
}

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
    const strip = (color: number, alpha: number, out: number, into: number, swell = 0, dry = 0) => {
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
        // A dry bristle lifts off the paper here and there
        if (was && (thick > 0.015 || was.thick > 0.015) && (dry === 0 || rough(n * 3 + dry) > 0.34)) {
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
    const vein = ({ kind, color, core }: Vein, i: number) => {
      if (kind === 'ink') {
        const sway = (n: number, k: number) => 0.06 + i * 0.15 + Math.sin(k * 7 + i * 2.1 + s.age * 9) * 0.05 + (rough(n + i * 5) - 0.5) * 0.03 - over * 0.08 * (i - 1)
        thread(core, 0.75 * seen, 6.5 - i, sway)
        thread(color, seen, 4.4 - i * 0.7, sway)
      } else if (kind === 'bolt') {
        // Another path every few frames, broken here and there
        const jag = (n: number) => 0.2 + i * 0.22 + (rough(Math.floor(n / 2) * 11 + beat * 7 + i * 3) - 0.5) * (n % 2 ? 0.75 : 0.5)
        thread(color, 0.85 * seen, 6, jag)
        thread(core, seen, 2.4, jag)
      }
    }
    /** Flames along the outer edge that lean back from where the blade is going. All their outlines first, so that they are one fire. */
    const blaze = ({ color, core, rim = 0x08080b }: Vein) => {
      const long = head - tail
      const count = Math.max(2, Math.min(12, Math.round(long / 4.2)))
      const tongues = Array.from({ length: count }, (_, i) => {
        const k = (i + 0.6) / count
        const high = (9 + rough(i * 5 + 2) * 25) * (0.85 + 0.15 * Math.sin(s.age * 21 + i * 2.4)) * Math.sin(Math.PI * Math.min(1, k * 0.86 + 0.14)) ** 0.7 * (1 - over * 0.75)
        const at = point(tail + long * k)
        const ahead = point(Math.min(head, tail + long * k + 1))
        const [ux, uy] = [at.x - at.inX, at.y - at.inY]
        const out = Math.hypot(ux, uy) || 1
        const [tx, ty] = [ahead.x - at.x, ahead.y - at.y]
        const way = Math.hypot(tx, ty) || 1
        return { near: at.near, x: s.x + s.face * at.x, y: s.y + at.y, up: [(s.face * ux) / out, uy / out] as const, on: [(s.face * tx) / way, ty / way] as const, high, half: Math.min(16, 8 + (long / count) * 1.6) }
      })
      for (const [tint, size, more] of [[rim, 1, 2.4], [color, 1, 0], [core, 0.56, 0]] as const)
        for (const one of tongues) if (one.high > 3) tongue(one.near ? front : behind, one, tint, seen, size, more)
    }
    if (s.made === 'brush') {
      // Bristles: a wet body, and strokes that run dry before the end
      strip(s.rim ?? s.core, 0.85 * seen, 0, 0.72, 2.2)
      strip(s.color, seen, 0, 0.7)
      strip(s.color, 0.95 * seen, 0.74, 0.82, 0, 3)
      strip(s.color, 0.9 * seen, 0.87, 0.92, 0, 8)
      strip(s.color, 0.8 * seen, 0.96, 1, 0, 14)
      strip(s.core, 0.7 * seen, 0.1, 0.17, 0, 5)
      strip(s.core, 0.45 * seen, 0.36, 0.4, 0, 11)
      s.veins?.forEach(vein)
      return
    }
    // The fire comes out from under the blade's own trail
    s.veins?.filter(({ kind }) => kind === 'fire').forEach(blaze)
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
      live.push({ ...smear, age: 0, x, y })
    },
    update: (dt: number) => {
      front.clear()
      behind.clear()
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
      front.clear()
      behind.clear()
    },
  }
}
