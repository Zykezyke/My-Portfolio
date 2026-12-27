import { CLAIMS, RIFT_POURS, RIFT_WINDS, type Move, type MoveKind } from '../rules/foes'
import { SHEATHING } from '../rules/sheathing'
import { blend, type Pose } from './figure'
import { cut1, cut2, cut3, dash, lowCut, p, stand, stride } from './poses'
import { along, type Ease, type Track } from './tracks'

/* How everyone but the player moves. Each way of fighting has its own guard, walk and blows; bosses
   are worked out afresh for every frame, the others are drawn into strips from the same poses. */

/** How someone fights, which follows from what they carry. */
export type Manner = 'chop' | 'thrust' | 'aim' | 'raise' | 'lunge' | 'bear' | 'command' | 'heavy' | 'drum' | 'dance' | 'fan' | 'peerless' | 'armed'

/** A move in three parts, each from 0 to 1: drawing back, the blow, and getting over it. */
export interface Act {
  wind: Track
  hit: Track
  rest: Track
}

const guards: Record<Manner, Pose> = {
  chop: p({ lean: 13, front: [34, -8], back: [-26, -38], arm: [34, 88], off: [6, 60], blade: 112 }),
  thrust: p({ lean: 12, front: [36, -8], back: [-30, -40], arm: [-14, 72], both: 0, off: [50, 88], blade: 86 }),
  aim: p({ lean: 5, front: [24, -4], back: [-22, -26], arm: [44, 72], off: [10, 70], blade: 80 }),
  raise: p({ lean: 6, front: [20, -4], back: [-20, -24], arm: [48, 104], off: [-10, 40], blade: 176 }),
  lunge: p({ lean: 34, front: [58, -26], back: [-20, -72], arm: [-24, 30], off: [44, 98], blade: -40, nod: -20 }),
  bear: p({ lean: 2, front: [20, -2], back: [-20, -24], arm: [58, 118], off: [-30, 30], blade: 178 }),
  command: p({ lean: 2, front: [10, 0], back: [-12, -14], arm: [18, 118], off: [22, 124], blade: 90, wind: 0.3 }),
  heavy: p({ lean: 8, front: [32, -8], back: [-28, -32], arm: [58, 160], off: [-24, 30], blade: 236 }),
  drum: p({ lean: 6, front: [30, -6], back: [-28, -32], arm: [40, 130], off: [34, 100], blade: 150 }),
  dance: p({ lean: 4, front: [44, -30], back: [-12, -26], arm: [70, 118], off: [-60, -100], blade: 146, lift: 1 }),
  fan: p({ lean: -4, front: [36, -28], back: [-10, -20], arm: [60, 130], off: [-50, -80], blade: 130, lift: 2 }),
  // Hands behind his back. He doesn't stand on the ground so much as above it
  peerless: p({ lean: -3, front: [10, -6], back: [-8, -20], arm: [-34, 22], off: [-40, 10], blade: 90, nod: 4, lift: 9, wind: 0.35 }),
  armed: p({ lean: 4, front: [24, -8], back: [-20, -30], arm: [-20, -8], off: [-30, 20], blade: -24, nod: 4, lift: 5, wind: 0.4 }),
}

/** Waiting for an opening. `k` goes round from 0 to 1. */
export const idlePose = (manner: Manner, k: number): Pose => {
  const guard = guards[manner]
  const breath = 0.5 - 0.5 * Math.cos(k * Math.PI * 2)
  const floats = manner === 'peerless' || manner === 'armed'
  const sway = Math.sin(k * Math.PI * 2)
  if (floats) return { ...guard, lift: guard.lift + 4 * breath, nod: guard.nod - 3 * breath, front: [guard.front[0] + 4 * sway, guard.front[1] - 5 * breath], back: [guard.back[0] + 3 * sway, guard.back[1] - 4 * breath] }
  const deep = manner === 'lunge' || manner === 'heavy' ? 1.5 : 1
  return {
    ...guard, lean: guard.lean + 3 * breath * deep, shift: guard.shift + sway * 1.4, nod: guard.nod - 2 * breath,
    front: [guard.front[0] + 5 * breath * deep, guard.front[1] - 6 * breath * deep], back: [guard.back[0] - 3 * breath * deep, guard.back[1] - 6 * breath * deep],
    arm: [guard.arm[0] + 5 * breath, guard.arm[1] + 6 * breath], off: [guard.off[0] - 4 * breath, guard.off[1] + 5 * breath], blade: guard.blade + 5 * sway,
  }
}

const steps: Pose[] = [
  p({ front: [34, 6], back: [-24, -44], lift: 0 }),
  p({ front: [22, -10], back: [-6, -58], lift: 0 }),
  p({ front: [0, -10], back: [22, -46], lift: 2 }),
  p({ front: [-14, -24], back: [36, -8], lift: 2 }),
]
const walk = [...steps, ...steps.map((pose) => ({ ...pose, front: pose.back, back: pose.front }))]
/** The legs of someone walking. */
export const gait = (k: number) => {
  const at = (((k % 1) + 1) % 1) * 8
  return blend(walk[Math.floor(at)]!, walk[(Math.floor(at) + 1) % 8]!, at % 1)
}
export const walkPose = (manner: Manner, k: number, fast = false): Pose => {
  const at = (k * 8) % 8
  const guard = guards[manner]
  if (manner === 'peerless' || manner === 'armed')
    // Glides, robe behind him
    return { ...guard, lean: 13, front: [18, -26], back: [-14, -46], lift: guard.lift + 3 + 2 * Math.sin(k * Math.PI * 2), nod: -4, wind: 0.7 }
  const run = fast || manner === 'lunge'
  const cycle = run ? stride : walk
  const legs = blend(cycle[Math.floor(at)]!, cycle[(Math.floor(at) + 1) % 8]!, at % 1)
  const swing = Math.sin(k * Math.PI * 2)
  const heavy = manner === 'heavy' || manner === 'drum' ? 2 : 1
  return {
    ...guard, front: legs.front, back: legs.back, lift: legs.lift, lean: run ? Math.max(28, guard.lean) : guard.lean + 7 + Math.abs(swing) * 2 * heavy, nod: run ? -16 : -4, wind: run ? 0.8 : 0.35,
    shift: swing * 1.2 * heavy, arm: [guard.arm[0] + swing * 8, guard.arm[1] + swing * 10], off: [guard.off[0] - swing * 14, guard.off[1] - swing * 10], blade: guard.blade + swing * 6 * heavy,
  }
}

type Extra = { hold?: Pose; ease?: Ease }
/** Back quickly, a held breath in which it only draws tighter, then through. */
export const blowFrom = (guard: Pose, coil: Pose, hit: Pose, through: Pose, { hold, ease = 'even' }: Extra = {}): Act => ({
  wind: [[0, guard], [0.42, coil, 'out'], [0.88, hold ?? tight(coil), 'even'], [1, blend(hold ?? tight(coil), hit, 0.14), 'in']],
  hit: [[0, blend(hold ?? tight(coil), hit, 0.2)], [0.42, hit, ease], [1, through, 'out']],
  rest: [[0, through], [0.38, blend(through, guard, 0.08)], [1, unwound(guard, through), 'glide']],
})
const blow = (manner: Manner, ...rest: [coil: Pose, hit: Pose, through: Pose, extra?: Extra]) => blowFrom(guards[manner], ...rest)
const tight = (pose: Pose): Pose => ({ ...pose, lean: pose.lean * 1.18 - 2, shift: pose.shift - 2, front: [pose.front[0] + 6, pose.front[1] - 8], back: [pose.back[0], pose.back[1] - 9], blade: pose.blade + 9 })
/** The guard after as many turns as the blow left it with, so nobody unwinds. */
const unwound = (guard: Pose, from: Pose): Pose => ({ ...guard, spin: Math.round(from.spin / 360) * 360, flip: Math.round(from.flip / 360) * 360, blade: guard.blade + Math.round((from.blade - guard.blade) / 360) * 360 })

const flying = { air: 1 } as const
const thrustCoil = p({ lean: -4, shift: -10, front: [52, 10], back: [-44, -66], arm: [-62, 58], off: [64, 92], blade: 88, spin: -18, wind: 0.1 })
const thrustHit = p({ lean: 34, shift: 18, front: [76, 0], back: [-58, -70], arm: [80, 90], off: [20, 60], blade: 90, spin: 10, nod: -14, wind: 1 })
const heavyCoil = p({ lean: -24, shift: -6, front: [44, 8], back: [-34, -56], arm: [158, 206], both: 1, blade: 288, nod: 8, wind: 0.1 })
const heavyHit = p({ lean: 44, shift: 14, front: [78, -4], back: [-50, -76], arm: [66, 58], both: 1, blade: 74, nod: -18, wind: 1 })
const heavyDown = p({ lean: 58, shift: 16, front: [88, -10], back: [-52, -88], arm: [44, 30], both: 1, blade: 46, nod: -24, wind: 0.9 })

/** The first blow of each, and the one that follows it when there are several. */
const blows: Record<Manner, readonly Act[]> = {
  chop: [blow('chop', cut3.coil, cut1.hit, cut1.through, { hold: { ...cut1.coil, lift: 0 } }), blow('chop', cut2.coil, cut2.hit, cut2.through)],
  thrust: [blow('thrust', thrustCoil, thrustHit, { ...thrustHit, shift: 20, lean: 38 }, { ease: 'snap' }), blow('thrust', { ...lowCut.coil, blade: 86 }, { ...lowCut.hit, blade: 86 }, { ...lowCut.through, spin: 360 })],
  aim: [blow('aim', p({ lean: -4, front: [30, 4], back: [-28, -30], arm: [92, 90], off: [84, 130], blade: 90 }), cut1.hit, cut1.through)],
  raise: [
    blow('raise', p({ lean: -14, shift: -5, front: [34, 2], back: [-26, -42], arm: [150, 186], both: 0.8, blade: 236, wind: 0.2 }), p({ lean: 28, shift: 10, front: [58, 0], back: [-42, -56], arm: [84, 78], both: 0.8, blade: 84, wind: 0.9 }), p({ lean: 40, shift: 12, front: [64, 0], back: [-46, -62], arm: [54, 40], both: 0.8, blade: 40, wind: 0.8 })),
    blow('raise', { ...cut2.coil, both: 0.5 }, cut2.hit, cut2.through),
  ],
  lunge: [
    blow('lunge', p({ lean: -6, front: [50, -10], back: [-30, -60], arm: [140, 206], off: [120, 190], blade: 240, wind: 0.2 }), p({ lean: 34, shift: 12, front: [70, 0], back: [-52, -70], arm: [80, 84], off: [70, 60], blade: 88, wind: 1 }), p({ lean: 40, shift: 14, front: [72, 0], back: [-52, -72], arm: [10, -30], off: [-20, -50], blade: -50, spin: 20, wind: 0.9 })),
    blow('lunge', lowCut.coil, lowCut.hit, lowCut.through),
  ],
  bear: [blow('bear', p({ lean: -16, shift: -6, front: [36, 4], back: [-30, -46], arm: [140, 180], both: 0.7, blade: 232, wind: 0.3 }), p({ lean: 24, shift: 10, front: [58, 0], back: [-42, -52], arm: [84, 88], both: 0.7, blade: 92, wind: 1 }), p({ lean: 32, shift: 12, front: [60, 0], back: [-44, -56], arm: [52, 40], both: 0.7, blade: 46, wind: 0.8 }))],
  command: [blow('command', p({ lean: -12, shift: -5, front: [24, 4], back: [-26, -38], arm: [-10, 130], off: [-20, 110], blade: 120 }), p({ lean: 22, shift: 10, front: [52, 0], back: [-38, -48], arm: [90, 90], off: [84, 94], blade: 90, wind: 1 }), p({ lean: 20, shift: 10, front: [52, 0], back: [-38, -48], arm: [94, 98], off: [88, 102], blade: 90, wind: 0.8 }), { ease: 'snap' })],
  heavy: [
    blow('heavy', heavyCoil, heavyHit, heavyDown, { ease: 'in' }),
    // Swung flat, all the way round, with the weight pulling the body after it
    blow('heavy', p({ lean: 12, shift: -8, front: [44, -6], back: [-36, -48], arm: [70, 84], both: 1, blade: 90, spin: -150, wind: 0.2 }), p({ lean: 10, shift: 8, front: [58, 0], back: [-44, -50], arm: [84, 90], both: 1, blade: 92, spin: 0, wind: 1 }), p({ lean: 18, shift: 12, front: [56, 0], back: [-44, -54], arm: [80, 84], both: 1, blade: 84, spin: 120, wind: 0.9 })),
  ],
  drum: [blow('drum', p({ lean: -18, front: [40, 0], back: [-34, -40], arm: [160, 190], off: [40, 96], blade: 220, wind: 0.2 }), p({ lean: 34, shift: 10, front: [62, 0], back: [-46, -58], arm: [80, 70], off: [30, 80], blade: 80, wind: 0.9 }), p({ lean: 42, shift: 12, front: [66, -2], back: [-46, -62], arm: [44, 24], off: [26, 76], blade: 30, wind: 0.8 }))],
  dance: [
    blow('dance', p({ lean: -10, front: [96, -20], back: [-4, -10], arm: [130, 180], off: [-110, -150], blade: 214, spin: -120, lift: 2, wind: 0.5 }), p({ lean: 16, shift: 10, front: [60, 0], back: [-46, -56], arm: [90, 92], off: [80, 84], blade: 92, spin: 0, wind: 1 }), p({ lean: 12, shift: 12, front: [56, 0], back: [-60, -90], arm: [70, 50], off: [-86, -100], blade: 40, spin: 300, wind: 0.9 })),
    blow('dance', lowCut.coil, lowCut.hit, lowCut.through),
    blow('dance', p({ ...flying, hip: 62, lean: -10, front: [90, -40], back: [30, -80], arm: [160, 210], off: [140, 200], blade: 250, flip: -30, wind: 0.4 }), p({ lean: 34, shift: 14, front: [80, 0], back: [-50, -80], arm: [84, 80], off: [74, 70], blade: 86, wind: 1 }), p({ lean: 44, shift: 15, front: [86, -4], back: [-52, -88], arm: [30, 10], off: [16, -8], blade: 10, wind: 0.8 })),
  ],
  fan: [blow('fan', p({ lean: -12, front: [50, -40], back: [-6, -14], arm: [140, 190], off: [-90, -120], blade: 210, spin: -90, wind: 0.5 }), p({ lean: 14, shift: 8, front: [50, -10], back: [-40, -60], arm: [90, 92], off: [-80, -100], blade: 90, wind: 1 }), p({ lean: 6, shift: 8, front: [48, -8], back: [-36, -56], arm: [60, 40], off: [-90, -110], blade: 30, spin: 260, wind: 0.9 }))],
  // He never swings an arm he can point
  peerless: [
    blow('peerless', p({ lean: -10, front: [16, -10], back: [-10, -30], arm: [118, 168], off: [-46, 10], blade: 170, nod: 6, lift: 12, wind: 0.5 }), p({ lean: 4, front: [22, -8], back: [-14, -34], arm: [88, 84], off: [-50, 0], blade: 84, lift: 10, wind: 1 }), p({ lean: 6, front: [22, -8], back: [-14, -34], arm: [50, 28], off: [-52, -4], blade: 30, lift: 9, wind: 0.8 }), { ease: 'snap' }),
    blow('peerless', p({ lean: 4, front: [14, -8], back: [-12, -28], arm: [-20, -40], off: [-40, 16], blade: -40, spin: -50, lift: 10, wind: 0.5 }), p({ lean: -2, front: [18, -8], back: [-14, -32], arm: [92, 100], off: [-50, 0], blade: 100, lift: 12, wind: 1 }), p({ lean: -8, front: [18, -10], back: [-12, -34], arm: [140, 166], off: [-52, -6], blade: 170, spin: 24, nod: -8, lift: 13, wind: 0.8 }), { ease: 'snap' }),
  ],
  armed: [
    // From the hip and gone; back across; and once, only once, with both hands
    blow('armed', p({ lean: 34, shift: -8, front: [70, -26], back: [-34, -80], arm: [-34, 36], off: [6, 34], blade: 290, spin: -50, nod: -20, wind: 0.2 }), p({ lean: 20, shift: 18, front: [74, 0], back: [-56, -70], arm: [90, 92], off: [-64, -78], blade: 452, spin: 10, nod: -8, wind: 1 }), p({ lean: 14, shift: 20, front: [72, 0], back: [-56, -70], arm: [120, 138], off: [-80, -94], blade: 512, spin: 56, wind: 0.9 }), { ease: 'snap' }),
    blow('armed', cut2.coil, { ...cut2.hit, shift: 16 }, { ...cut2.through, shift: 18, spin: 90 }, { ease: 'snap' }),
    blow('armed', p({ ...flying, hip: 74, lean: -22, front: [84, -44], back: [-14, -84], arm: [166, 212], both: 1, blade: 284, nod: 10, wind: 0.1 }), cut3.hit, cut3.through, { ease: 'in' }),
    blow('armed', p({ lean: -12, shift: -12, front: [60, 16], back: [-46, -76], arm: [-66, 76], off: [92, 96], blade: 90, spin: -24, wind: 0 }), p({ lean: 42, shift: 26, front: [84, 0], back: [-68, -78], arm: [92, 90], off: [-72, -86], blade: 90, spin: 14, nod: -18, wind: 1 }), p({ lean: 38, shift: 25, front: [82, 0], back: [-66, -76], arm: [90, 89], off: [-68, -80], blade: 90, spin: 10, nod: -16, wind: 0.9 }), { ease: 'snap' }),
  ],
}

/** Runs through, low, with whatever they hold out in front or behind. */
const rushes = (manner: Manner): Act => {
  const low = manner === 'armed' || manner === 'dance' || manner === 'chop' ? -84 : 88
  if (manner === 'peerless') {
    const send = p({ lean: 16, shift: 8, front: [40, -10], back: [-30, -50], arm: [92, 90], off: [-60, -20], blade: 90, lift: 8, wind: 1 })
    return blow(manner, p({ lean: -14, front: [20, -10], back: [-16, -40], arm: [-70, 60], off: [70, 96], blade: 90, spin: -30, lift: 11, wind: 0.4 }), send, { ...send, arm: [98, 100] }, { ease: 'snap' })
  }
  if (manner === 'heavy') {
    // The whole weight behind the shoulder
    const shove = p({ lean: 50, shift: 12, front: [70, -10], back: [-56, -72], arm: [60, 96], both: 1, blade: 100, nod: -10, wind: 1 })
    return { ...blow(manner, p({ lean: -10, shift: -10, front: [56, 14], back: [-30, -70], arm: [40, 110], both: 1, blade: 130, nod: 14, wind: 0 }), shove, shove), hit: [[0, shove], [0.25, { ...shove, front: [-20, -60], back: [66, -10], lift: 4 }], [0.5, shove], [0.75, { ...shove, front: [-20, -60], back: [66, -10], lift: 4 }], [1, shove]] }
  }
  const through = { ...dash.through, blade: low, arm: low > 0 ? ([80, 86] as const) : dash.through.arm }
  const past = p({ lean: 18, shift: 6, front: [76, 10], back: [-30, -80], arm: low > 0 ? [70, 70] : [96, 104], off: [-70, -80], blade: low > 0 ? 80 : 110, wind: 0.8 })
  return {
    wind: [[0, guards[manner]], [0.45, p({ lean: 42, shift: -10, front: [80, -30], back: [-26, -100], arm: [-50, -64], off: [40, 90], blade: low > 0 ? 88 : -70, nod: -24, wind: 0.3 }), 'out'], [0.9, p({ lean: 48, shift: -13, front: [86, -38], back: [-24, -108], arm: [-58, -72], off: [36, 88], blade: low > 0 ? 88 : -78, nod: -28, wind: 0.2 }), 'even'], [1, blend(dash.push, through, 0.3), 'in']],
    hit: low > 0 || manner === 'lunge' ? [[0, dash.push], [0.14, through, 'snap'], [0.8, through], [1, past, 'out']] : [[0, dash.push], [0.14, through, 'snap'], [0.5, through], [0.72, { ...past, blade: 40 }, 'snap'], [1, past, 'out']],
    rest: [[0, past], [0.3, dash.brake, 'out'], [1, guards[manner]]],
  }
}

const jump = (manner: Manner): Act => {
  const top = manner === 'heavy' ? heavyCoil : { ...cut3.lifted, lift: 0 }
  const both = guards[manner].both || 1
  return {
    wind: [[0, guards[manner]], [0.5, p({ lean: 40, front: [88, -40], back: [10, -100], arm: [-30, -20], off: [-20, 10], blade: guards[manner].blade, nod: -20, wind: 0 }), 'out'], [0.92, p({ lean: 48, front: [96, -46], back: [12, -110], arm: [-44, -34], off: [-34, -4], blade: guards[manner].blade, nod: -28, wind: 0 })], [1, p({ lean: 6, front: [30, -4], back: [-20, -30], arm: [80, 140], blade: 200, wind: 0 }), 'in']],
    hit: [[0, p({ ...flying, hip: 48, lean: -4, front: [60, -30], back: [-24, -40], arm: [110, 170], both, blade: 220, wind: 0.1 })], [0.45, { ...top, ...flying, hip: 46, front: [86, -50], back: [30, -90] }, 'out'], [0.8, { ...top, ...flying, hip: 46, lean: 4, front: [70, -40], back: [10, -80] }], [1, { ...heavyDown, ...flying, hip: 46, arm: [70, 60], blade: 70 }, 'in']],
    rest: [[0, heavyDown], [0.45, { ...heavyDown, lean: 52 }], [1, guards[manner]]],
  }
}

const hopBack: Act = {
  wind: [[0, p({ lean: 30, front: [70, -30], back: [-6, -90] })], [1, p({ lean: 34, front: [76, -34], back: [-6, -96] })]],
  hit: [[0, p({ ...flying, hip: 46, lean: -14, front: [70, 10], back: [20, -60], arm: [70, 110], off: [60, 100], blade: 120, wind: 0 })], [0.6, p({ ...flying, hip: 44, lean: -24, front: [92, 0], back: [60, -40], arm: [84, 120], off: [70, 110], blade: 130, wind: 0 }), 'out'], [1, p({ ...flying, hip: 45, lean: 6, front: [60, -20], back: [-10, -70], arm: [50, 90], blade: 100, wind: 0.2 })]],
  rest: [[0, p({ lean: 34, front: [78, -20], back: [-20, -94], blade: 80 })], [1, stand]],
}

const drawBow: Act = {
  wind: [[0, guards.aim], [0.22, p({ lean: 10, front: [34, 0], back: [-28, -36], arm: [60, 70], off: [-40, -140], blade: 60, nod: -4 }), 'out'], [0.45, p({ lean: 0, front: [38, 2], back: [-34, -36], arm: [90, 90], off: [84, 92], blade: 90 }), 'out'], [0.94, p({ lean: -7, shift: -2, front: [40, 4], back: [-36, -38], arm: [93, 91], off: [58, 148], blade: 92, spin: -14 }), 'out'], [1, p({ lean: -7, shift: -2, front: [40, 4], back: [-36, -38], arm: [93, 91], off: [56, 150], blade: 92, spin: -14 })]],
  hit: [[0, p({ lean: -7, shift: -2, front: [40, 4], back: [-36, -38], arm: [93, 91], off: [50, 150], blade: 92, spin: -14 })], [0.5, p({ lean: -10, shift: -4, front: [40, 6], back: [-36, -38], arm: [96, 92], off: [-70, -60], blade: 98 }), 'snap'], [1, p({ lean: -8, shift: -3, front: [40, 6], back: [-36, -38], arm: [96, 92], off: [-86, -80], blade: 104 }), 'out']],
  rest: [[0, p({ lean: -8, shift: -3, front: [40, 6], back: [-36, -38], arm: [96, 92], off: [-86, -80], blade: 104 })], [1, guards.aim]],
}

/** What isn't struck but called up: from the ground, out of the air, or out of someone's own hands. */
const calls = (manner: Manner, kind: MoveKind): Act => {
  const held = guards[manner]
  const upward = kind === 'rain' || kind === 'lob' || kind === 'cheer' || kind === 'call'
  const earth = kind === 'wave' || kind === 'drum' || kind === 'tide' || kind === 'sigil' || kind === 'web'
  if (manner === 'peerless' || manner === 'armed') return wills(manner, kind)
  if (kind === 'blink' || kind === 'split') {
    // Turns about once, small, and is somewhere else
    const small = p({ ...held, lean: 30, front: [70, -34], back: [-10, -92], arm: [30, 120], off: [40, 130], spin: 150, nod: 14, wind: 0.5 })
    return blow(manner, small, p({ ...held, lean: 6, spin: 330, lift: 4, wind: 1 }), { ...held, spin: 360 })
  }
  if (manner === 'drum' && kind === 'drum')
    return {
      wind: [[0, held], [0.2, { ...held, lean: -8, arm: [150, 180], off: [30, 96], blade: 210 }, 'out'], [0.4, { ...held, lean: 12, arm: [50, 60], off: [36, 100], blade: 50 }, 'in'], [0.62, { ...held, lean: -12, arm: [158, 190], off: [30, 96], blade: 220 }, 'out'], [1, { ...held, lean: -20, arm: [168, 200], off: [30, 96], blade: 236, nod: -16 }]],
      hit: [[0, { ...held, lean: 0, arm: [120, 130], blade: 140 }], [1, { ...held, lean: 24, shift: 6, front: [52, 0], back: [-40, -50], arm: [48, 56], blade: 44 }, 'snap']],
      rest: Array.from({ length: 9 }, (_, i) => [i / 8, i === 8 ? held : i % 2 ? { ...held, lean: -4, arm: [140, 170] as const, blade: 200 } : { ...held, lean: 18, arm: [48, 58] as const, blade: 46 }, i % 2 ? 'out' : 'in'] as const),
    }
  if (earth) {
    const top = manner === 'heavy' ? heavyCoil : p({ ...held, lean: -16, front: [30, 0], back: [-26, -40], arm: [156, 172], both: 0.8, blade: held.blade > 150 ? 180 : 230, lift: 5, nod: -10, wind: 0.2 })
    const down = manner === 'heavy' ? heavyDown : p({ ...held, lean: 40, shift: 8, front: [80, -6], back: [-36, -90], arm: [70, 60], both: 0.8, blade: held.blade > 150 ? 176 : 30, nod: -14, wind: 0.9 })
    return blow(manner, top, blend(top, down, 0.7), down, { ease: 'in' })
  }
  if (upward) {
    const low = p({ ...held, lean: 30, shift: -4, front: [54, -20], back: [-20, -70], arm: [-30, -10], off: [-36, -20], nod: 4, wind: 0.2 })
    const high = p({ ...held, lean: -18, shift: 4, front: [30, 2], back: [-28, -36], arm: [156, 172], off: [140, 168], blade: held.blade > 150 ? 184 : 190, lift: 5, nod: -24, wind: 0.6 })
    return blow(manner, low, high, { ...high, arm: [164, 178], off: [150, 176] }, { ease: 'over' })
  }
  // Gathers it close, then sends it
  const gather = p({ ...held, lean: 14, shift: -6, front: [40, -6], back: [-32, -52], arm: [30, 134], off: [36, 128], nod: 14, wind: 0.6 })
  const drawn = p({ ...held, lean: -14, shift: -8, front: [44, 8], back: [-34, -50], arm: [-30, 116], off: [-20, 122], nod: -2, wind: 0.4 })
  const sent = p({ ...held, lean: 18, shift: 8, front: [50, 0], back: [-38, -48], arm: [92, 90], off: [82, 96], blade: held.blade > 150 ? 130 : 90, nod: -8, wind: 1 })
  return blow(manner, gather, sent, { ...sent, arm: [98, 100], off: [90, 106] }, { hold: drawn, ease: 'snap' })
}

/** The Peerless One's powers. He moves as little as he can, and never the same way for two of them. */
const wills = (manner: 'peerless' | 'armed', kind: MoveKind): Act => {
  const f = (change: Partial<Pose>) => p({ front: [14, -10], back: [-10, -34], blade: guards[manner].blade, arm: guards[manner].arm, off: guards[manner].off, lift: 11, wind: 0.6, ...change })
  switch (kind) {
    case 'needle':
    case 'storm':
      // Two fingers at the temple, and a flick
      return blow(manner, f({ lean: -6, off: [96, 176], nod: 6, spin: -16 }), f({ lean: 6, off: [92, 86], nod: -4, spin: 14, wind: 1 }), f({ lean: 5, off: [98, 104], nod: -2, spin: 10 }), { ease: 'snap' })
    case 'swarm':
      // Wrapped in his own sleeves, then thrown open
      return blow(manner, f({ lean: 24, front: [40, -50], back: [20, -70], arm: [40, 140], off: [50, 146], nod: 22, lift: 16, wind: 0.2 }), f({ lean: -20, front: [20, -20], back: [-26, -60], arm: [104, 112], off: [-102, -112], nod: -26, lift: 26, wind: 1 }), f({ lean: -16, arm: [98, 104], off: [-96, -104], nod: -20, lift: 22, wind: 0.8 }), { ease: 'over' })
    case 'web':
      // Something pressed flat under the palm
      return blow(manner, f({ lean: 0, off: [120, 150], nod: 4 }), f({ lean: 14, off: [58, 66], nod: 14, lift: 7 }), f({ lean: 12, off: [50, 60], nod: 12, lift: 7 }))
    case 'sigil':
      // An open hand, turned over and lifted
      return blow(manner, f({ lean: 10, off: [36, 80], nod: 14, lift: 8 }), f({ lean: -8, off: [110, 164], nod: -10, lift: 16, wind: 0.9 }), f({ lean: -6, off: [104, 172], nod: -8, lift: 14 }), { ease: 'out' })
    case 'garden':
      // Arms wide and low, as if smoothing a cloth over the ground
      return blow(manner, f({ lean: -10, arm: [120, 150], off: [-110, -140], nod: -16, lift: 20 }), f({ lean: 20, front: [44, -40], back: [-10, -60], arm: [56, 70], off: [-50, -66], nod: 16, lift: 6, wind: 1 }), f({ lean: 18, arm: [50, 62], off: [-44, -60], nod: 14, lift: 6 }), { ease: 'in' })
    case 'gale':
      return blow(manner, f({ lean: 6, arm: [-60, -80], off: [40, 120], spin: -80, nod: 4 }), f({ lean: 0, arm: [94, 98], off: [-70, -80], spin: 20, wind: 1 }), f({ lean: -6, arm: [130, 150], off: [-84, -96], spin: 60 }), { ease: 'snap' })
    case 'harvest':
      // Slowly, one hand across the whole field. Then a fist
      return blow(manner, f({ lean: -4, off: [-86, -92], nod: -10, lift: 18, wind: 0.8 }), f({ lean: 4, off: [96, 150], nod: 4, lift: 14, wind: 1 }), f({ lean: 6, off: [80, 160], nod: 8, lift: 12 }), { hold: f({ lean: 2, off: [90, 92], nod: -4, lift: 22, wind: 1 }), ease: 'snap' })
    case 'coil':
      // Folded in on himself while it tightens, and open to both sides as it lets go
      return blow(manner, f({ lean: 26, front: [46, -46], back: [14, -74], arm: [-24, 60], off: [10, 96], blade: -80, nod: 20, lift: 9, wind: 0.2 }), f({ lean: 6, front: [40, -14], back: [-34, -50], arm: [92, 94], off: [-90, -98], blade: 94, spin: 360, nod: -8, lift: 12, wind: 1 }), f({ lean: 4, front: [36, -14], back: [-30, -48], arm: [96, 104], off: [-92, -102], blade: 108, spin: 360, nod: -6, lift: 12, wind: 0.8 }), { ease: 'snap' })
    case 'crimson':
      // Offers it the back of his hand, and it is gone
      return blow(manner, f({ lean: -8, off: [74, 128], nod: 10, spin: -14, lift: 12 }), f({ lean: 10, off: [98, 92], nod: -8, spin: 18, lift: 13, wind: 1 }), f({ lean: 6, off: [118, 146], nod: -18, spin: 10, lift: 12, wind: 0.7 }), { ease: 'snap' })
    case 'rift': {
      const cut = f({ lean: 14, shift: 14, front: [30, -18], back: [-34, -58], arm: [98, 100], off: [-88, -100], blade: 102, spin: 22, nod: -10, lift: 24, wind: 1 })
      // Then it goes back into its scabbard, slowly, with his head bowed over it
      const home = f({ lean: 12, shift: 2, front: [20, -14], back: [-16, -44], arm: [-20, 60], off: [-30, 42], blade: -80, nod: 28, lift: 14, wind: 0.15, sheath: 1, saya: -66 })
      const all = RIFT_WINDS + SHEATHING.lands
      const [before, after] = [(k: number) => (k * RIFT_WINDS) / all, (ticks: number) => (RIFT_WINDS + ticks) / all]
      return {
        wind: [
          [0, guards[manner]],
          [before(0.1), f({ lean: 26, front: [44, -44], back: [16, -70], arm: [10, 70], off: [20, 84], blade: 40, nod: 22, lift: 12, wind: 0.2 }), 'out'],
          [before(0.3), f({ lean: -24, front: [24, 0], back: [-14, -34], arm: [112, 124], off: [-108, -122], blade: 150, nod: -32, lift: 30, wind: 1 }), 'over'],
          [before(RIFT_POURS[0]), f({ lean: -20, front: [24, -2], back: [-14, -36], arm: [110, 122], off: [-106, -120], blade: 148, nod: -28, lift: 34, wind: 1 })],
          [before(RIFT_POURS[1]), f({ lean: 22, shift: -5, front: [46, -40], back: [8, -70], arm: [-34, 34], off: [-20, 52], blade: -96, spin: -38, nod: 12, lift: 22, wind: 0.3 }), 'even'],
          [before(0.98), f({ lean: 26, shift: -6, front: [46, -40], back: [8, -72], arm: [-46, 22], off: [-24, 48], blade: -112, spin: -50, nod: 12, lift: 22, wind: 0.2 })],
          [after(1), cut, 'snap'],
          [after(SHEATHING.starts - 8), { ...cut, lean: 11, arm: [104, 108], off: [-82, -92], blade: 112, lift: 22, wind: 0.5 }],
          [after(SHEATHING.starts + 12), f({ lean: 6, shift: 4, front: [24, -14], back: [-20, -46], arm: [70, 96], off: [-26, 44], blade: -80, nod: 14, lift: 16, wind: 0.25, sheath: 0.2, saya: -66 })],
          [after(SHEATHING.home - 6), { ...home, lean: 13, nod: 26, sheath: 0.9 }],
          [after(SHEATHING.home), home, 'in'],
          [1, home],
        ],
        hit: [[0, home], [1, home]],
        // It is out again before he looks up
        rest: [[0, home], [0.12, { ...home, lean: -4, nod: -10, wind: 1 }, 'out'], [0.6, { ...home, lean: -2, nod: -6, wind: 0.6 }], [1, guards[manner]]],
      }
    }
    case 'stance':
      return blow(manner, f({ lean: -6, arm: [-36, 30], off: [-42, 16], nod: 10, lift: 5, wind: 0.2 }), f({ lean: -6, arm: [-36, 30], off: [-42, 16], nod: 12, lift: 5, wind: 0.1 }), f({ lean: -4, nod: 8, lift: 5, wind: 0.2 }))
    default:
      // Turned about once inside the robe, and no longer there
      return blow(manner, f({ lean: 8, arm: [30, 130], off: [36, 136], spin: 180, nod: 10, wind: 0.8 }), f({ lean: 0, arm: [40, 60], off: [-40, -50], spin: 360, wind: 1 }), f({ lean: 0, spin: 360 }))
  }
}

const waits = (manner: Manner): Act => {
  const low = p({ lean: 30, shift: -4, front: [66, -22], back: [-34, -78], arm: [-24, 44], off: [8, 40], blade: 288, spin: -34, nod: -16, wind: 0.1 })
  return { wind: [[0, guards[manner]], [1, low, 'out']], hit: [[0, low], [0.5, { ...low, lean: 32, nod: -18 }], [1, low]], rest: [[0, low], [1, { ...guards[manner], blade: guards[manner].blade + 360 }]] }
}

/** Which of its blows a move is: moves of one kind take turns, so a string of cuts is never one cut repeated. */
export const actOf = (manner: Manner, moves: readonly Move[], move: number): Act => {
  const { kind } = moves[move]!
  switch (kind) {
    case 'cut': {
      const own = blows[manner]
      const nth = moves.slice(0, move).filter((other) => other.kind === 'cut').length
      return own[nth % own.length]!
    }
    case 'rush':
      return rushes(manner)
    case 'leap':
      return jump(manner)
    case 'hop':
      return hopBack
    case 'shoot':
      return manner === 'aim' ? drawBow : manner === 'dance' || manner === 'fan' ? blows[manner][0]! : calls(manner, kind)
    case 'stance':
      return manner === 'peerless' || manner === 'armed' ? wills(manner, kind) : waits(manner)
    default:
      return calls(manner, kind)
  }
}

export const hurtTrack = (manner: Manner): Track =>
  manner === 'peerless' || manner === 'armed'
    ? [[0, p({ lean: -16, shift: -4, front: [24, 0], back: [-6, -30], arm: [50, 90], off: [40, 80], blade: guards[manner].blade, nod: -14, lift: 6, wind: 0 })], [1, guards[manner]]]
    : [[0, p({ lean: -36, shift: -5, front: [50, 20], back: [4, -26], arm: [90, 130], off: [90, 130], blade: guards[manner].blade + 30, spin: -20, nod: -28, wind: 0 })], [0.35, p({ lean: -28, shift: -6, front: [44, 10], back: [-10, -34], arm: [60, 100], off: [70, 110], blade: guards[manner].blade + 20, nod: 10, wind: 0 }), 'out'], [1, guards[manner]]]

/** Knocked off their feet, down on their back, and still. */
export const downTrack: Track = [
  [0, p({ lean: -34, shift: -4, front: [56, 24], back: [16, -20], arm: [100, 140], off: [110, 150], blade: 150, turn: -10, lift: 6, nod: -26, wind: 0 })],
  [0.34, p({ lean: -28, shift: -8, front: [92, 40], back: [50, -6], arm: [130, 160], off: [130, 170], blade: 190, turn: -48, lift: 18, nod: -20, wind: 0 }), 'out'],
  [0.72, p({ hip: 25, lean: -8, front: [44, 0], back: [16, 6], arm: [140, 160], off: [110, 140], blade: 176, turn: -84, air: 1, wind: 0 }), 'in'],
  [0.86, p({ hip: 30, lean: -14, front: [58, -4], back: [30, 0], arm: [130, 150], off: [104, 130], blade: 172, turn: -78, air: 1, wind: 0 }), 'out'],
  [1, p({ hip: 24, lean: -6, front: [34, -14], back: [2, 4], arm: [146, 160], off: [114, 140], blade: 178, turn: -84, air: 1, wind: 0 }), 'in'],
]
/** From flat on the back, over one hand and a low crouch, to standing. */
export const upTrack = (manner: Manner): Track => {
  const [, lying] = downTrack.at(-1)!
  return [
    [0, lying],
    [0.34, lying],
    [0.58, p({ hip: 30, lean: 6, front: [78, -8], back: [58, -40], arm: [60, 90], off: [-50, -20], blade: 100, turn: -26, nod: 6, wind: 0.2 }), 'out'],
    [0.78, p({ shift: -2, lean: 34, front: [88, -10], back: [-12, -100], arm: [30, 60], off: [30, 70], blade: 80, nod: -14, wind: 0.2 }), 'out'],
    [1, guards[manner]],
  ]
}
/** The Peerless One's last time: up from his knee with a hand out for the blade, and all the way up with it. His cut begins from there. */
export const claimTrack: Track = (() => {
  const [takes, kneels] = [CLAIMS.at / CLAIMS.cuts, p({ lean: 54, front: [90, -10], back: [-20, -102], arm: [44, 26], off: [24, 6], blade: 24, nod: 16, wind: 0.3 })]
  const reaches = p({ lean: 8, front: [34, -12], back: [-24, -48], arm: [84, 96], off: [-34, -20], blade: 24, nod: -8, lift: 8, wind: 0.8 })
  return [
    [0, along(hurtTrack('armed'), 0)],
    [0.12, { ...kneels, lean: 58, lift: 0, wind: 0.1 }, 'in'],
    [0.4, kneels],
    [takes - 0.1, { ...reaches, lean: 14, arm: [66, 82], lift: 5 }, 'out'],
    [takes, reaches],
    [1, p({ lean: -12, front: [24, -4], back: [-18, -38], arm: [128, 142], off: [-84, -96], blade: 162, nod: -22, lift: 18, wind: 1 }), 'over'],
  ]
})()
/** Down on one knee, and slowly up again to show it isn't over: a boss with more to give. */
export const riseTrack = (manner: Manner, roar?: Pose, guard = guards[manner]): Track => [
  [0, along(hurtTrack(manner), 0)],
  [0.12, p({ lean: 58, front: [92, -10], back: [-20, -104], arm: [40, 20], off: [20, 0], blade: 20, nod: 20, lift: 0, wind: 0.1 }), 'in'],
  [0.42, p({ lean: 54, front: [90, -10], back: [-20, -102], arm: [44, 26], off: [24, 6], blade: 24, nod: 16, wind: 0.3 })],
  [0.6, p({ lean: 14, front: [40, -10], back: [-24, -50], arm: [10, 20], off: [-10, 0], blade: 60, nod: 4, lift: 4, wind: 0.7 })],
  [0.76, roar ?? p({ lean: -22, front: [20, -6], back: [-22, -40], arm: [118, 130], off: [-112, -124], blade: 130, nod: -30, lift: 16, wind: 1 }), 'over'],
  [1, guard],
]
