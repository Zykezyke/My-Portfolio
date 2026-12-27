import { FLURRY, type DrawStyle } from '../rules/charge'
import { DRAW } from '../sim/player'
import { blend, type Pose } from './figure'
import { p, ready } from './poses'
import { along, type Track } from './tracks'

/* The charged attack, of which there are three. From the hip, the sword goes home into the scabbard while the body sinks
   lower and lower, and comes out in one long cut. Held out in front, sheathed, what follows is already over: the body is
   far behind the enemy, low, with the blade trailing. And the short blade is drawn back
   level with the eyes, its point at the enemy, flies there ahead of the body, and stabs again and again from there. */

const hip = {
  /** Reaching out, with the point at the mouth of the scabbard. */
  start: p({ lean: 34, shift: 0, front: [60, -8], back: [-42, -64], arm: [40, 90], off: [-26, 44], blade: -82, spin: 4, nod: -18, wind: 0.2, saya: -68 }),
  /** Home, and as low as it gets, the shoulder turned towards the enemy. */
  full: p({ lean: 44, shift: -5, front: [84, -12], back: [-56, -88], arm: [-30, 72], off: [-40, 40], blade: -97, spin: -14, nod: -32, wind: 0.75, saya: -84 }),
}
const front = {
  start: p({ lean: 12, shift: -1, front: [40, -4], back: [-34, -48], arm: [60, 100], off: [40, 72], blade: -40, nod: -4, wind: 0.3, out: 1 }),
  full: p({ lean: 30, shift: 3, front: [72, -10], back: [-52, -74], arm: [88, 104], off: [44, 66], blade: -52, spin: 8, nod: -20, wind: 0.9, sheath: 1, out: 1 }),
}
/** For the thrust: the blade level at the height of the eyes, the hilt drawn back past the shoulder, the other hand out along the steel. */
const aimed = {
  start: p({ lean: 4, shift: 0, front: [34, -6], back: [-26, -38], arm: [-50, 138], off: [56, 100], blade: 80, spin: -14, nod: -2, wind: 0.2 }),
  /** Drawn all the way back and low, the weight on the back leg. */
  full: p({ lean: -7, shift: -11, front: [72, 8], back: [-14, -74], arm: [-98, 142], off: [84, 106], blade: 78, spin: -30, nod: 6, wind: 0.75 }),
}

/** How much of the charge it takes until the sword is home in the scabbard. Koyoi's is never put away. */
export const housedAt: Record<DrawStyle, number> = { draw: 0.8, flash: 0.4, flurry: Infinity }

/** Gathering strength. `k` is how much of it there is, and it all trembles a little once there is no more to gather. */
export const gathering = (style: DrawStyle, k: number, clock: number): Pose => {
  const sink = 1 - (1 - k) ** 2
  const shiver = k === 1 ? Math.sin(clock * 52) * 0.7 : 0
  let pose: Pose
  if (style === 'flurry') pose = blend(aimed.start, aimed.full, sink)
  else if (style === 'draw') pose = { ...blend(hip.start, hip.full, sink), sheath: 0.2 + 0.8 * Math.min(1, k / housedAt.draw) }
  else {
    // Put away first, and then taken out of the belt with everything in it
    const [home, out] = [Math.min(1, k / housedAt.flash), Math.min(1, Math.max(0, (k - housedAt.flash) / 0.22))]
    const eased = out * out * (3 - 2 * out)
    pose = { ...blend(blend(hip.start, hip.full, home * 0.5), blend(front.start, front.full, sink), eased), sheath: 0.2 + 0.8 * home, out: eased }
  }
  return { ...pose, lean: pose.lean + shiver, arm: [pose.arm[0] + shiver, pose.arm[1] - shiver] }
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

const thrust = {
  /** On the way there: low behind the point, which goes first. */
  dash: p({ lean: 56, shift: 10, front: [84, -20], back: [-64, -88], arm: [70, 92], off: [-62, -76], blade: 90, spin: 6, nod: -40, wind: 1 }),
  /** Arm, blade and back leg in one line. */
  hit: p({ lean: 34, shift: 21, front: [72, 0], back: [-50, -64], arm: [89, 90], off: [-78, -92], blade: 101, spin: 26, nod: -22, wind: 1 }),
  /** Only the arm comes back in between. */
  back: p({ lean: 20, shift: 13, front: [76, 0], back: [-52, -68], arm: [-34, 104], off: [-40, -30], blade: 91, spin: -8, nod: -12, wind: 0.9 }),
  /** Before the last one everything does. */
  drawn: p({ lean: 0, shift: 4, front: [74, 4], back: [-34, -66], arm: [-94, 136], off: [74, 96], blade: 80, spin: -30, nod: 2, wind: 0.6 }),
  held: p({ lean: 38, shift: 25, front: [80, 0], back: [-58, -70], arm: [90, 90], off: [-96, -112], blade: 103, spin: 32, nod: -26, wind: 0.8 }),
}

/** The tick a thrust of the flurry lands on, since it was let go. */
export const stabs = (n: number) => DRAW.off + n * FLURRY.every
const last = stabs(FLURRY.cuts - 1)
/** How far up or down each thrust points, in degrees: never twice at the same height, and the first and the last straight ahead. */
export const slants = [0, 9, -8, 5, 0] as const
const slanted = (pose: Pose, n: number): Pose => ({ ...pose, arm: [pose.arm[0] + slants[n]!, pose.arm[1] + slants[n]!], blade: pose.blade + slants[n]! })
/** The body as a thrust lands. */
export const stabbing = (n: number) => (n === FLURRY.cuts - 1 ? thrust.held : slanted(thrust.hit, n))
export const flurryTrack: Track = [
  [0, aimed.full], [DRAW.off - 1, thrust.dash, 'in'],
  ...Array.from({ length: FLURRY.cuts - 1 }, (_, n) => [[stabs(n) + 0.4, slanted(thrust.hit, n), 'snap'], [stabs(n) + 1.6, slanted(thrust.hit, n)], [stabs(n + 1) - 1.4, n + 2 === FLURRY.cuts ? thrust.drawn : slanted(thrust.back, n + 1), 'glide']] as const).flat(),
  [last + 0.5, thrust.held, 'snap'], [last + 9, thrust.held],
]
export const cutTrack: Track = [[0, hip.full], [DRAW.off - 0.5, longCut.out, 'in'], [DRAW.off + 3, longCut.hit, 'snap'], [DRAW.off + 7, longCut.held, 'out']]
export const cutSweep = { from: 1.3, to: DRAW.off + 4 } as const

/** Letting go. `t` counts from there, and `after` from where it arrives, or is below 0 on the way. */
export const letGo = (style: DrawStyle, t: number, after: number): Pose => {
  if (style === 'flurry') return t < last + 9 ? along(flurryTrack, t) : along([[0, thrust.held], [DRAW.rests - 6, ready]], after - 5)
  if (style === 'draw') {
    if (after < 0) return along(cutTrack, t)
    return along([[0, longCut.held], [DRAW.again, longCut.held], [DRAW.rests + 6, ready]], after)
  }
  if (after < 0) return along([[0, front.full], [DRAW.off, flashCut.out, 'in'], [DRAW.off + 2, flashCut.hit, 'snap']], t)
  return along([[0, flashCut.hit], [6, flashCut.held], [DRAW.next + 8, flashCut.held], [DRAW.rests + 6, ready]], after)
}

/** The same without the ground, for whoever is in the air or no longer needs it. */
export const afloat = (pose: Pose, high: number): Pose => ({ ...pose, air: 1, hip: high, front: [pose.front[0] * 0.6, pose.front[1] - 34], back: [pose.back[0] * 0.5, pose.back[1]] })
