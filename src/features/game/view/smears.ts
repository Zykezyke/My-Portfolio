import type { GameObjects } from 'phaser'
import { clamp } from '../../../powers/kit'
import { edgeOf, type Look } from './figure'
import { along, type Track } from './tracks'

/* The trail a blade leaves. It is made from where the blade really goes, so a slash and the arm behind
   it are always one movement: broad and bright at the steel, thin where it began, and torn as it fades. */

interface Edge {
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

/** Uneven, but the same every time. */
const rough = (i: number) => (((i * 7919 + 13) % 31) / 31)

/** What the trails need of whatever they are drawn with. */
type Pen = Pick<GameObjects.Graphics, 'clear' | 'fillStyle' | 'fillTriangle'>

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
        const thick = s.deep * k ** 0.75 * (0.35 + 0.65 * Math.min(1, (1 - k) * 5 + (1 - over))) * (1 - over * 0.55) * torn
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
    strip(0x08080b, 0.85 * seen, 0, 1, 2.4)
    strip(s.color, 0.96 * seen, 0, 1)
    strip(s.core, seen, 0.03, 0.46)
    // Where the brush ran dry
    strip(0x08080b, 0.4 * seen, 0.62, 0.68)
    strip(s.core, 0.8 * seen, 0.8, 0.85)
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
