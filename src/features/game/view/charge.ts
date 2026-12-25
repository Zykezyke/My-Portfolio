import type { DrawStyle } from '../rules/charge'
import { DRAW } from '../sim/player'
import { blend, type Pose } from './figure'
import { p, ready } from './poses'
import { along, type Track } from './tracks'

/* The charged attack. One way, the sword goes home into the scabbard at the hip while the body sinks lower and
   lower, and comes out in one long cut. The other way, the sheathed sword is held out in front, and what follows is
   already over: the body is far behind the enemy, low, with the blade trailing. */

const hip = {
  /** Reaching for the scabbard. */
  start: p({ lean: 22, shift: -2, front: [52, -8], back: [-38, -58], arm: [-14, 66], off: [-26, 44], blade: -82, nod: -12, wind: 0.2 }),
  /** As low as it gets, the shoulder turned towards the enemy. */
  full: p({ lean: 44, shift: -5, front: [84, -12], back: [-56, -88], arm: [-30, 72], off: [-40, 40], blade: -97, spin: -18, nod: -32, wind: 0.75, sheath: 1 }),
}
const front = {
  start: p({ lean: 8, shift: -1, front: [36, -4], back: [-32, -44], arm: [74, 108], off: [40, 72], blade: -30, nod: -2, wind: 0.2, sheath: 0.6 }),
  full: p({ lean: 30, shift: 3, front: [72, -10], back: [-52, -74], arm: [88, 104], off: [44, 66], blade: -52, spin: 8, nod: -20, wind: 0.9, sheath: 1 }),
}
const stances = { draw: hip, flash: front } as const

/** Gathering strength. `k` is how much of it there is, and it all trembles a little once there is no more to gather. */
export const gathering = (style: DrawStyle, k: number, clock: number): Pose => {
  const { start, full } = stances[style]
  const sink = 1 - (1 - k) ** 2
  const shiver = k === 1 ? Math.sin(clock * 52) * 0.7 : 0
  const pose = blend(start, full, sink)
  return { ...pose, sheath: style === 'draw' ? k : Math.min(1, 0.4 + k * 4), lean: pose.lean + shiver, arm: [pose.arm[0] + shiver, pose.arm[1] - shiver] }
}

/** Out of the scabbard and up in one arc, then held there while the rest of the body catches up. */
export const longCut = {
  out: p({ lean: 40, shift: 8, front: [82, -4], back: [-54, -80], arm: [62, 76], off: [-50, -30], blade: 70, spin: 6, nod: -24, wind: 1 }),
  hit: p({ lean: 34, shift: 16, front: [84, 2], back: [-58, -76], arm: [92, 98], off: [-72, -84], blade: 104, spin: 26, nod: -18, wind: 1 }),
  held: p({ lean: 28, shift: 16, front: [80, 2], back: [-56, -70], arm: [102, 112], off: [-76, -90], blade: 122, spin: 34, nod: -14, wind: 0.7 }),
}
const flashCut = {
  out: p({ lean: 58, shift: 8, front: [86, -16], back: [-64, -84], arm: [76, 88], off: [20, 40], blade: 70, nod: -40, wind: 1 }),
  /** Long past everyone, with the blade out behind. */
  hit: p({ lean: 50, shift: 14, front: [94, -8], back: [-58, -94], arm: [-62, -70], off: [48, 78], blade: -84, nod: -36, wind: 1 }),
  held: p({ lean: 42, shift: 12, front: [90, -8], back: [-52, -92], arm: [-54, -60], off: [40, 72], blade: -74, nod: -30, wind: 0.5 }),
}

/** The part of the cut that leaves a trail, in ticks since it was let go. */
export const cutTrack: Track = [[0, hip.full], [DRAW.off - 0.5, longCut.out, 'in'], [DRAW.off + 3, longCut.hit, 'snap'], [DRAW.off + 7, longCut.held, 'out']]
export const cutSweep = { from: 1.3, to: DRAW.off + 4 } as const

/** Letting go. `t` counts from there, and `after` from where it arrives, or is below 0 on the way. */
export const letGo = (style: DrawStyle, t: number, after: number): Pose => {
  if (style === 'draw') {
    if (after < 0) return along(cutTrack, t)
    return along([[0, longCut.held], [DRAW.again, longCut.held], [DRAW.rests + 6, ready]], after)
  }
  if (after < 0) return along([[0, front.full], [DRAW.off, flashCut.out, 'in'], [DRAW.off + 2, flashCut.hit, 'snap']], t)
  return along([[0, flashCut.hit], [6, flashCut.held], [DRAW.next + 8, flashCut.held], [DRAW.rests + 6, ready]], after)
}

/** The same without the ground, for whoever is in the air or no longer needs it. */
export const afloat = (pose: Pose, high: number): Pose => ({ ...pose, air: 1, hip: high, front: [pose.front[0] * 0.6, pose.front[1] - 34], back: [pose.back[0] * 0.5, pose.back[1]] })
