import type { Ledge } from '../rules/levels.ts'
import type { Foe, World, Zone } from './types.ts'

/* The ground and the ledges above it, and how what grows on them spreads: over an edge, down its side, and on
   along whatever is below. */

/** How far past its ends a ledge still holds. */
const LIP = 8
/** What each unit down the side of a ledge takes off how far something can still spread. */
const DOWNHILL = 0.15
/** The most edges anything goes over. */
const MOST_EDGES = 4

/** The highest ledge at `x` that isn't above `y`, or null where there is only the ground. */
const ledgeBelow = (w: World, x: number, y: number) => {
  let found: { left: number; right: number; y: number } | null = null
  const stretches = w.phase === 'open' ? [w.stretch, w.stretch + 1] : [w.stretch]
  for (const i of stretches)
    for (const ledge of w.plan.stretches[i]?.ledges ?? ([] as Ledge[])) {
      const [middle, half] = [ledge.x + i * w.plan.wide, ledge.w / 2 + LIP]
      if (Math.abs(x - middle) <= half && ledge.y <= y + 0.01 && (found === null || ledge.y > found.y)) found = { left: middle - half, right: middle + half, y: ledge.y }
    }
  return found
}
export const ledgeUnder = (w: World, x: number, y: number) => ledgeBelow(w, x, y)?.y ?? null
/** Where something falling from `y` at `x` comes down. */
export const floorAt = (w: World, x: number, y: number) => ledgeUnder(w, x, y) ?? 0

/** A stretch of one floor that something covers. */
export interface Patch {
  y: number
  from: number
  to: number
}

/** Everything covered by what spreads `far` each way from here. It comes down on both sides of the foot of a ledge. */
export const spread = (w: World, x: number, y: number, far: number): Patch[] => {
  const found: Patch[] = []
  const cover = (x: number, y: number, far: number, edges: number) => {
    const ledge = y > 0 ? ledgeBelow(w, x, y) : null
    const patch = { y, from: Math.max(x - far, ledge?.left ?? -Infinity), to: Math.min(x + far, ledge?.right ?? Infinity) }
    const met = found.find((one) => one.y === y && one.from <= patch.to && one.to >= patch.from)
    if (met) Object.assign(met, { from: Math.min(met.from, patch.from), to: Math.max(met.to, patch.to) })
    else found.push(patch)
    if (!ledge || edges === 0) return
    for (const [way, end] of [[-1, ledge.left], [1, ledge.right]] as const) {
      const over = end + way
      const below = floorAt(w, over, y - 1)
      const left = far - Math.abs(end - x) - (y - below) * DOWNHILL
      if (left > 0) cover(over, below, left, edges - 1)
    }
  }
  cover(x, y, far, MOST_EDGES)
  return found
}

/** Where something is that has crawled `off` along the ground from here. Over an edge it goes on the same way, or `back` under the ledge. */
export const crawl = (w: World, x: number, y: number, off: number, back = false) => {
  let way = off < 0 ? -1 : 1
  let left = Math.abs(off)
  let fell = 0
  for (let edges = 0; ; edges++) {
    const ledge = y > 0 ? ledgeBelow(w, x, y) : null
    const end = way > 0 ? ledge?.right : ledge?.left
    if (end === undefined || edges > MOST_EDGES || left <= Math.abs(end - x)) return { x: x + way * left, y, hangs: false, way, fell }
    left -= Math.abs(end - x)
    const over = end + way
    const below = floorAt(w, over, y - 1)
    const side = (y - below) * DOWNHILL
    if (left < side) return { x: over, y: y - left / DOWNHILL, hangs: true, way, fell }
    left -= side
    fell += y - below
    x = over
    y = below
    if (back) way = -way
  }
}

/** Whether someone stands in one of these patches, or up to `high` above it. */
export const stoodIn = (patches: readonly Patch[], x: number, y: number, high: number, room = 10) => patches.some((patch) => x >= patch.from - room && x <= patch.to + room && y >= patch.y - 12 && y <= patch.y + high)
/** What a zone on the ground covers right now. */
export const covered = (w: World, zone: Pick<Zone, 'x' | 'y' | 'w'>) => spread(w, zone.x, zone.y, zone.w)
export const caught = (patches: readonly Patch[], zone: Pick<Zone, 'h'>, foe: Pick<Foe, 'x' | 'y'>) => stoodIn(patches, foe.x, foe.y, zone.h)
