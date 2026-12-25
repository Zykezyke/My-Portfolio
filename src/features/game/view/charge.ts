import { FLURRY, type DrawStyle } from '../rules/charge'
import { DRAW } from '../sim/player'
import { blend, type Pose } from './figure'
import { cut1, cut2, p, ready } from './poses'
import { along, type Track } from './tracks'

/* The charged attack, of which there are three. From the hip, the sword goes home into the scabbard while the body sinks
   lower and lower, and comes out in one long cut. Held out in front, sheathed, what follows is already over: the body is
   far behind the enemy, low, with the blade trailing. And the short blade is wound up over the shoulder, and
   goes down, up and down again, faster than the feet, until both hands bring down the last cut. */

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
const wound = {
  start: p({ lean: 4, shift: -2, front: [40, -8], back: [-34, -48], arm: [112, 178], both: 1, blade: 214, spin: -10, nod: -4, wind: 0.2 }),
  /** Wound up as far as the body turns, all the weight on the back leg. */
  full: p({ lean: -24, shift: -12, front: [66, 14], back: [6, -66], arm: [158, 224], both: 1, blade: 292, spin: -38, nod: 14, wind: 0.7 }),
}

/** How much of the charge it takes until the sword is home in the scabbard. Koyoi's is never put away. */
export const housedAt: Record<DrawStyle, number> = { draw: 0.8, flash: 0.4, flurry: Infinity }

/** Gathering strength. `k` is how much of it there is, and it all trembles a little once there is no more to gather. */
export const gathering = (style: DrawStyle, k: number, clock: number): Pose => {
  const sink = 1 - (1 - k) ** 2
  const shiver = k === 1 ? Math.sin(clock * 52) * (style === 'flurry' ? 1.3 : 0.7) : 0
  let pose: Pose
  if (style === 'flurry') pose = blend(wound.start, wound.full, sink)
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

const blow = {
  up: p({ lean: 4, shift: 6, front: [74, -18], back: [-20, -72], arm: [150, 196], both: 1, blade: 236, spin: -20, nod: 0, lift: 8, wind: 0.8 }),
  hit: p({ lean: 42, shift: 20, front: [88, 2], back: [-56, -82], arm: [82, 84], both: 1, blade: 84, spin: 6, nod: -20, wind: 1 }),
  through: p({ lean: 60, shift: 24, front: [96, -6], back: [-58, -98], arm: [22, 6], both: 1, blade: 2, spin: 24, nod: -30, wind: 1 }),
  held: p({ lean: 56, shift: 23, front: [94, -6], back: [-56, -96], arm: [14, -8], both: 1, blade: -26, spin: 26, nod: -26, wind: 0.5 }),
}

/** The tick a cut of the flurry lands on, since it was let go. */
export const lands = (n: number) => DRAW.off + n * FLURRY.every
const last = lands(FLURRY.cuts - 1)
/** Down and up by turns, further forward than the slashes they come from, and stepping with each. */
const [down, up] = ([cut1, cut2] as const).map(({ hit, through }, i) =>
  [hit, through].map((pose): Pose => ({ ...pose, lean: 30 + pose.lean * 0.4, shift: pose.shift + 4, front: i ? [78, -14] : [56, -10], back: i ? [-30, -82] : [-58, -70], wind: 1 })),
)
export const flurryTrack: Track = [
  [0, wound.full],
  ...Array.from({ length: FLURRY.cuts - 1 }, (_, n) => {
    const [hit, through] = (n % 2 ? up : down)!
    return [[lands(n) - 0.2, hit!, n ? 'in' : 'snap'], [lands(n) + 1.8, through!, 'out']] as const
  }).flat(),
  [last - 1.4, blow.up, 'out'], [last + 0.6, blow.hit, 'snap'], [last + 3.5, blow.through, 'out'], [last + 9, blow.held, 'out'],
]
/** The part of the track in which a cut leaves its trail. */
export const flurrySweep = (n: number) => (n === FLURRY.cuts - 1 ? { from: last - 1.2, to: last + 3.5 } : { from: lands(n) - 1.6, to: lands(n) + 1.8 })
export const cutTrack: Track = [[0, hip.full], [DRAW.off - 0.5, longCut.out, 'in'], [DRAW.off + 3, longCut.hit, 'snap'], [DRAW.off + 7, longCut.held, 'out']]
export const cutSweep = { from: 1.3, to: DRAW.off + 4 } as const

/** Letting go. `t` counts from there, and `after` from where it arrives, or is below 0 on the way. */
export const letGo = (style: DrawStyle, t: number, after: number): Pose => {
  if (style === 'flurry') return t < last + 9 ? along(flurryTrack, t) : along([[0, blow.held], [DRAW.rests - 6, ready]], after - 5)
  if (style === 'draw') {
    if (after < 0) return along(cutTrack, t)
    return along([[0, longCut.held], [DRAW.again, longCut.held], [DRAW.rests + 6, ready]], after)
  }
  if (after < 0) return along([[0, front.full], [DRAW.off, flashCut.out, 'in'], [DRAW.off + 2, flashCut.hit, 'snap']], t)
  return along([[0, flashCut.hit], [6, flashCut.held], [DRAW.next + 8, flashCut.held], [DRAW.rests + 6, ready]], after)
}

/** The same without the ground, for whoever is in the air or no longer needs it. */
export const afloat = (pose: Pose, high: number): Pose => ({ ...pose, air: 1, hip: high, front: [pose.front[0] * 0.6, pose.front[1] - 34], back: [pose.back[0] * 0.5, pose.back[1]] })
