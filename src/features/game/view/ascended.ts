import type { Aim } from '../sim/types'
import type { Moment } from './moves'
import { castTimes, ECLOSION } from '../rules/pool'
import { SHEATHING } from '../rules/sheathing'
import { aimedSlashes, airSlashes, DRAW, finalSlashes, REND_AFTER } from '../sim/player'
import { blend, type Pose } from './figure'
import { p } from './poses'
import { along, type Track } from './tracks'

/* Magatsumi's final form. The feet never touch the ground again, and nothing takes effort any more: the
   body drifts, and what it does with the sword is short and straight. */

const [first, second, third] = finalSlashes
/** How high it floats. */
const HIGH = 60
const f = (change: Partial<Pose>) => p({ air: 1, hip: HIGH, front: [16, -14], back: [-8, -46], off: [-34, -14], wind: 0.35, ...change })

const idle = f({ lean: -5, arm: [34, 22], blade: 14, off: [-40, -26], nod: 8 })
const idleHigh = f({ lean: -3, hip: HIGH + 6, front: [20, -20], back: [-12, -54], arm: [40, 28], blade: 20, off: [-46, -34], nod: 6 })
const glide = f({ lean: 42, hip: HIGH - 4, front: [-8, -44], back: [-34, -66], arm: [-46, -58], off: [-62, -78], blade: -74, nod: -30, wind: 1 })
const rush = f({ lean: 66, hip: HIGH - 10, front: [-40, -62], back: [-58, -76], arm: [-70, -80], off: [-74, -88], blade: -88, nod: -48, wind: 1 })
const drift = f({ lean: -20, front: [40, 10], back: [14, -22], arm: [62, 74], off: [58, 86], blade: 66, nod: 14, wind: 0.1 })
const soar = f({ lean: 8, hip: HIGH + 2, front: [6, -10], back: [-10, -26], arm: [-30, -36], off: [-34, -40], blade: -28, nod: -18, wind: 0.2 })
const sink = f({ lean: -8, front: [34, -30], back: [6, -60], arm: [96, 128], off: [-100, -128], blade: 150, nod: 14, wind: 0.8 })

/* Straight at whoever is there: a cut across behind the whole weight of the body, the same way back, and one from overhead with both hands. */
const one = {
  coil: f({ lean: 26, shift: -2, front: [40, -30], back: [-20, -60], arm: [-62, -92], off: [58, 88], blade: -112, spin: -26, nod: -16, wind: 0.8 }),
  hit: f({ lean: 38, shift: 18, front: [30, -30], back: [-46, -72], arm: [84, 88], off: [-78, -90], blade: 90, nod: -24, wind: 1 }),
  through: f({ lean: 42, shift: 22, front: [34, -28], back: [-50, -76], arm: [118, 130], off: [-88, -102], blade: 142, spin: 24, nod: -26, wind: 1 }),
  held: f({ lean: 34, shift: 18, front: [30, -30], back: [-40, -68], arm: [124, 138], off: [-82, -94], blade: 152, spin: 26, nod: -20, wind: 0.7 }),
}
const two = {
  coil: f({ lean: 34, shift: 8, front: [22, -40], back: [-34, -70], arm: [128, 146], off: [-70, -80], blade: 168, spin: 30, nod: -20, wind: 0.8 }),
  hit: f({ lean: 38, shift: 22, front: [36, -26], back: [-50, -76], arm: [90, 88], off: [44, 80], blade: 84, spin: 4, nod: -24, wind: 1 }),
  through: f({ lean: 34, shift: 24, front: [38, -24], back: [-48, -74], arm: [-8, -34], off: [66, 98], blade: -52, spin: -22, nod: -22, wind: 1 }),
  held: f({ lean: 30, shift: 20, front: [34, -28], back: [-40, -68], arm: [-20, -46], off: [60, 92], blade: -66, spin: -24, nod: -18, wind: 0.7 }),
}
const three = {
  coil: f({ lean: -20, shift: 4, hip: HIGH + 16, front: [44, -30], back: [-6, -64], arm: [164, 204], both: 1, blade: 246, nod: -4, wind: 0.4 }),
  hit: f({ lean: 46, shift: 24, hip: HIGH - 6, front: [28, -40], back: [-54, -80], arm: [84, 86], both: 1, blade: 90, nod: -20, wind: 1 }),
  through: f({ lean: 62, shift: 28, hip: HIGH - 18, front: [16, -50], back: [-64, -90], arm: [32, 20], both: 1, blade: 14, nod: -30, wind: 1 }),
  held: f({ lean: 52, shift: 25, hip: HIGH - 15, front: [20, -48], back: [-54, -84], arm: [30, 16], both: 1, blade: 6, nod: -22, wind: 0.6 }),
}
const ascendedCuts: readonly Track[] = [
  [[0, blend(idle, one.coil, 0.6)], [first.from - 1.2, one.coil, 'out'], [first.from + 1.4, one.hit, 'in'], [first.to, one.through, 'out'], [first.next + 1, one.held], [first.end + 6, idle]],
  [[0, blend(one.held, two.coil, 0.6)], [second.from - 1.2, two.coil, 'out'], [second.from + 1.4, two.hit, 'in'], [second.to, two.through, 'out'], [second.next + 1, two.held], [second.end + 6, idle]],
  [[0, blend(two.held, three.coil, 0.5)], [third.from - 1, three.coil, 'out'], [third.from + 1.8, three.hit, 'in'], [third.to, three.through, 'out'], [third.next, three.held], [third.end + 7, idle]],
]

/** In the air the same calm, wider: across with one arm out like a wing, back up with the body arched, and straight down from above. */
const wide = {
  coil: f({ lean: -8, shift: -4, front: [30, -20], back: [4, -44], arm: [148, 204], off: [70, 104], blade: 238, spin: -40, nod: 6 }),
  hit: f({ lean: 20, shift: 12, front: [2, -30], back: [-30, -56], arm: [88, 92], off: [-88, -94], blade: 94, spin: 0, wind: 1 }),
  through: f({ lean: 30, shift: 16, front: [-8, -36], back: [-44, -66], arm: [28, 4], off: [-108, -122], blade: -26, spin: 30, nod: -12, wind: 1 }),
}
const arched = {
  coil: f({ lean: 34, shift: 4, hip: HIGH - 8, front: [20, -58], back: [-6, -82], arm: [-34, -44], off: [60, 96], blade: -82, spin: -30, nod: -14, wind: 0.6 }),
  hit: f({ lean: 6, shift: 12, front: [4, -26], back: [-26, -44], arm: [84, 92], off: [-70, -84], blade: 86, spin: 0, wind: 0.9 }),
  through: f({ lean: -30, shift: 10, hip: HIGH + 10, front: [22, 0], back: [-10, -22], arm: [154, 172], off: [-116, -128], blade: 188, spin: 24, nod: -26, wind: 0.5 }),
}
const falling = { coil: f({ ...three.coil, spin: 0 }), hit: f({ ...three.hit, spin: 0 }), through: f({ ...three.through, spin: 0 }) }
const airTracks: readonly Track[] = [wide, arched, falling].map(({ coil, hit, through }, i, all) => {
  const { from, to, end } = airSlashes[i]!
  return [[0, blend(i ? all[i - 1]!.through : idle, coil, 0.5)], [from - (i === 2 ? 0.6 : 1), coil, 'out'], [from + 1.6, hit, i === 1 ? 'even' : 'in'], [to - 0.5, through, 'out'], [end - 2, blend(through, soar, 0.25)], [end + 6, soar]]
})
const { up, sweep, launch } = aimedSlashes
/** Upwards without leaving its place: the sword goes, the body only follows it with a look. */
const raised: readonly Track[] = [0, 1].map((i) => [
  [0, f({ lean: 14, hip: HIGH - 8, arm: [-10, -20], blade: -40, spin: i ? -60 : 0 })],
  [launch.from - 1, f({ lean: 26, hip: HIGH - 14, front: [36, -46], back: [6, -70], arm: [-30, -44], off: [50, 90], blade: -76, spin: i ? -90 : -24, nod: -10 }), 'out'],
  [launch.from + 1.6, f({ lean: 4, shift: 10, front: [12, -24], back: [-20, -44], arm: [92, 102], off: [-60, -70], blade: 98, spin: 0, wind: 0.8 }), 'in'],
  [launch.from + 4.4, f({ lean: -22, shift: 8, hip: HIGH + 12, front: [20, -4], back: [-12, -26], arm: [172, 184], off: [-100, -114], blade: 194, spin: 16, nod: -26, wind: 0.4 }), 'out'],
  [launch.end + 6, idle],
])
/** Rises like a drill. */
const upTrack: Track = [[0, f({ lean: 20, hip: HIGH - 20, front: [60, -60], back: [30, -80], arm: [-20, -40], blade: -56 })], [1.6, f({ lean: 24, hip: HIGH - 22, front: [64, -64], back: [34, -84], arm: [-26, -48], blade: -66, spin: -90 }), 'out'], [up.from + 3, f({ lean: -4, front: [6, -6], back: [-4, -14], arm: [120, 140], off: [-30, -20], blade: 140, spin: 180 }), 'in'], [up.from + 7, f({ lean: -10, hip: HIGH + 10, front: [4, -8], back: [-6, -16], arm: [176, 182], off: [-24, -12], blade: 184, spin: 540, nod: -26 }), 'out'], [up.end + 5, { ...soar, spin: 720 }]]
/** Lies flat above the ground and spins. */
const lowTrack: Track = [[0, f({ lean: 50, hip: 34, arm: [40, 60], blade: 70 })], [3.6, f({ lean: 66, hip: 28, front: [-40, -60], back: [-56, -80], arm: [58, 72], off: [-60, -80], blade: 84, spin: -120, nod: -40 }), 'out'], [sweep.from + 2, f({ lean: 66, hip: 28, front: [-40, -60], back: [-56, -80], arm: [66, 76], off: [-70, -90], blade: 86, spin: 200, nod: -40, wind: 1 }), 'even'], [sweep.to + 1, f({ lean: 58, hip: 32, front: [-36, -56], back: [-52, -78], arm: [80, 88], off: [-76, -92], blade: 94, spin: 480, nod: -36, wind: 1 }), 'out'], [sweep.end + 4, { ...glide, spin: 720 }]]
/** Straight down, head first, turning round the blade. */
const diveTrack: Track = [[0, soar], [4, f({ lean: -10, hip: HIGH + 14, front: [50, -40], back: [30, -60], arm: [168, 180], both: 1, blade: 186, flip: 60 }), 'out'], [8, f({ lean: 0, front: [4, 0], back: [-6, -8], arm: [176, 180], both: 1, blade: 180, flip: 172, wind: 1 }), 'in'], [999, f({ lean: 0, front: [4, 0], back: [-6, -8], arm: [176, 180], both: 1, blade: 180, flip: 176, wind: 1 })]]
/** Flat as an arrow, once round its own axis. */
const dashTrack: Track = [[0, f({ lean: 50, hip: 48, arm: [-30, -40], blade: -60 })], [3, { ...rush, hip: 44, lean: 80, spin: 60 }, 'snap'], [9, { ...rush, hip: 44, lean: 82, spin: 360 }], [14, { ...glide, spin: 360 }]]
const slideTrack: Track = [[0, glide], [4, { ...rush, hip: 30, lean: 84 }, 'out'], [28, { ...rush, hip: 32, lean: 78 }], [36, f({ lean: 30, hip: 40 })]]
/** One open hand is enough. The sword waits behind the back. */
const palm = f({ lean: -8, shift: -4, front: [22, -10], back: [-10, -46], arm: [-50, -34], off: [86, 96], blade: -140, nod: 4 })
const blockTrack: Track = [[0, f({ off: [40, 140], arm: [-30, -20], blade: -100 })], [6, palm, 'over']]
const struck = f({ lean: -30, shift: -8, front: [58, 30], back: [26, -10], arm: [70, 110], off: [90, 120], blade: 130, spin: -30, nod: -24, wind: 0 })
const hurtTrack: Track = [[0, struck], [6, struck], [26, idle]]
const deadTrack: Track = [[0, struck], [14, f({ lean: -30, hip: HIGH + 16, front: [30, 0], back: [6, -20], arm: [100, 120], off: [-100, -120], blade: 130, nod: -34 }), 'out'], [31, p({ hip: 24, lean: -6, front: [34, -14], back: [2, 4], arm: [140, 160], off: [112, 140], blade: 176, turn: -82, air: 1, wind: 0.1 }), 'in']]

/** Sends out what already obeys: the hand points, or closes, and the sword circles by itself. */
const casts: readonly (readonly (readonly [number, Pose])[])[] = [
  [
    [0.7, f({ lean: -14, shift: -8, arm: [-70, -90], off: [30, 150], blade: -110, spin: -40, nod: 6 })],
    [1.1, f({ lean: 14, shift: 10, front: [4, -26], back: [-26, -54], arm: [-60, -70], off: [90, 90], blade: -84, nod: -8, wind: 1 })],
    [1.8, f({ lean: 8, shift: 8, arm: [-50, -56], off: [94, 100], blade: -70, nod: -4, wind: 0.6 })],
  ],
  [
    [0.75, f({ lean: 30, hip: HIGH - 10, front: [80, -30], back: [60, -56], arm: [30, 120], off: [44, 134], blade: 200, spin: 180, nod: 24 })],
    [1.2, f({ lean: -16, hip: HIGH + 18, front: [14, -4], back: [-14, -34], arm: [112, 130], off: [-112, -130], blade: 134, spin: 360, nod: -28, wind: 0.8 })],
    [1.8, f({ lean: -10, hip: HIGH + 14, arm: [104, 120], off: [-104, -120], blade: 126, spin: 360, nod: -20 })],
  ],
]
const castTrack = (slot: number, windup: number, lasts: number): Track => {
  const keys = casts[slot] ?? casts[1]!
  const after = Math.min(34, lasts - windup)
  const spun = keys.at(-1)![1].spin
  return [[0, idle], ...keys.map(([at, pose], i) => [at <= 1 ? at * windup : windup + (at - 1) * after, pose, i === 1 ? 'snap' : 'out'] as const), [windup + after, { ...idle, spin: spun }]]
}

const share = (v: number, from: number, to: number) => Math.min(1, Math.max(0, (v - from) / (to - from)))

/* The charged attack. It curls up in the air around the sheathed sword, crosses the field turning about itself with the
   blade out flat, and only then looks back: one hand goes up, and everything it passed is cut again. */

const curled = f({ lean: 26, shift: -4, hip: HIGH - 4, front: [58, -52], back: [22, -84], nod: 10, wind: 0.6 })
/** Gathering strength. The arms and the scabbard are as in `pose`, which is the way everyone else does it. */
export const coiled = (pose: Pose, k: number, clock: number): Pose => ({ ...pose, air: 1, hip: curled.hip + Math.sin(clock * 2.3) * 3 + k * 6, lean: curled.lean + k * 6, shift: curled.shift, front: curled.front, back: [curled.back[0] - k * 14, curled.back[1]], nod: curled.nod - k * 16, wind: curled.wind })

const spun = (spin: number, change: Partial<Pose> = {}) => f({ lean: 34, shift: 8, hip: HIGH - 2, front: [-6, -40], back: [-34, -62], arm: [88, 90], off: [-84, -92], blade: 92, nod: -22, wind: 1, spin, ...change })
/** Past everyone, with the back to them and the blade low. */
const passed = f({ lean: 12, shift: 12, front: [30, -34], back: [-14, -58], arm: [-40, -52], off: [44, 80], blade: -70, spin: 580, nod: -14, wind: 0.7 })
/** Opens up: the sword sweeps overhead, and the other hand closes. */
const again = f({ lean: -18, shift: 6, hip: HIGH + 16, front: [22, -6], back: [-14, -30], arm: [146, 166], off: [-112, -128], blade: 176, spin: 720, nod: -18, wind: 1 })
const over = f({ lean: -10, shift: 4, hip: HIGH + 12, front: [18, -10], back: [-12, -38], arm: [152, 172], off: [-104, -118], blade: 186, spin: 720, nod: -10, wind: 0.5 })
const flight: Track = [[0, { ...curled, arm: [-30, 40], blade: -90, spin: -40 }], [DRAW.off, spun(60), 'snap'], [DRAW.off + 12, spun(540)], [DRAW.off + 24, spun(900)]]
const closing: Track = [[0, spun(540)], [REND_AFTER - 3, passed, 'out'], [REND_AFTER + 1, again, 'snap'], [REND_AFTER + 9, over, 'out'], [DRAW.rests + 8, { ...idle, spin: 720 }]]
/** Up, down or slantwise it goes as an arrow does: point first, one line from the blade to the feet, boring its way through. */
const arrow = f({ lean: 0, shift: 0, hip: HIGH, front: [6, -4], back: [-8, -22], arm: [174, 178], both: 1, blade: 180, nod: -14, wind: 1 })
/** Letting go, in the ticks since, and since it arrived, or below 0 on the way. `up` is how far up it is aimed, in degrees. */
export const rending = (t: number, after: number, up: number): Pose => {
  const level = along(after < 0 ? flight : closing, after < 0 ? t : after)
  const aimed = share(Math.abs(up), 5, 30)
  if (aimed === 0) return level
  const bored = { ...arrow, flip: 90 - up, spin: level.spin }
  if (after < 0) return blend(level, bored, aimed * share(t, 0, 2))
  // Rights itself in the air, the shorter way round, before it looks back
  return blend(level, bored, aimed * (1 - share(after, 0, REND_AFTER - 2)))
}

/** The part of each swing in which the blade cuts. */
export const ascendedSweeps = (aim: Aim, step: number, turn: number): { track: Track; from: number; to: number } | null => {
  if (aim === 'side') {
    if (step > 2) {
      const { from, to } = airSlashes[step - 3]!
      return { track: airTracks[step - 3]!, from: from - 1, to: to - 0.5 }
    }
    const { from, to } = finalSlashes[step]!
    return { track: ascendedCuts[step]!, from: from - (step === 2 ? 0 : 1), to: to + 0.5 }
  }
  if (aim === 'up' && step === 1) return { track: raised[turn % 2]!, from: launch.from - 1, to: launch.from + 4.4 }
  if (aim === 'up') return { track: upTrack, from: 1.8, to: up.from + 6 }
  if (aim === 'low') return { track: lowTrack, from: 3.6, to: sweep.to + 1 }
  return null
}

/* Black Eclosion. Everything opens as the wings come out, closes over the sword as they are pressed into it, and
   then one cut goes from one side to the other without any effort at all. The back stays turned to all of it while the
   sword is slowly put away, and the head only comes up once it is home. */
const unfolded = f({ lean: -26, hip: HIGH + 14, front: [26, 4], back: [-6, -26], arm: [112, 124], off: [-108, -122], blade: 150, nod: -34, wind: 1 })
const drawnIn = f({ lean: 22, shift: -5, hip: HIGH - 2, front: [46, -40], back: [8, -70], arm: [-34, 34], off: [-20, 52], blade: -96, spin: -38, nod: 12, wind: 0.3 })
const severed = f({ lean: 14, shift: 14, hip: HIGH + 4, front: [30, -18], back: [-34, -58], arm: [98, 100], off: [-88, -100], blade: 102, spin: 22, nod: -10, wind: 1 })
/** The point at the mouth of the scabbard, and the guard against it, with the head bowed. */
const reaching = f({ lean: 6, shift: 4, hip: HIGH + 4, front: [20, -14], back: [-18, -48], arm: [70, 96], off: [-26, 44], blade: -80, nod: 14, wind: 0.25, sheath: 0.2, saya: -66 })
const home = f({ lean: 12, shift: 2, hip: HIGH + 2, front: [18, -16], back: [-14, -48], arm: [-20, 60], off: [-30, 42], blade: -80, nod: 28, wind: 0.15, sheath: 1, saya: -66 })
const severTrack: Track = [
  [0, idle],
  [8, f({ lean: 30, hip: HIGH - 8, front: [54, -50], back: [24, -78], arm: [10, 70], off: [20, 84], blade: 40, nod: 22, wind: 0.2 }), 'out'],
  [ECLOSION.open * 0.7, unfolded, 'over'],
  [ECLOSION.folds, { ...unfolded, lean: -22, hip: HIGH + 18 }],
  [ECLOSION.pressed, drawnIn, 'even'],
  [ECLOSION.cuts - 2, { ...drawnIn, lean: 26, spin: -50, arm: [-46, 22], blade: -112 }],
  [ECLOSION.cuts + 1, severed, 'snap'],
  [ECLOSION.cuts + SHEATHING.starts - 8, { ...severed, lean: 11, arm: [104, 108], off: [-82, -92], blade: 112, wind: 0.5 }],
  [ECLOSION.cuts + SHEATHING.starts + 12, reaching],
  [ECLOSION.cuts + SHEATHING.home - 6, { ...home, lean: 13, nod: 26, sheath: 0.9 }],
  [ECLOSION.cuts + SHEATHING.home, home, 'in'],
  [ECLOSION.lands, home],
  [ECLOSION.lands + 5, { ...home, lean: -4, nod: -10, wind: 1 }, 'out'],
  [ECLOSION.lasts - 14, { ...home, lean: -2, nod: -6, wind: 0.8 }],
  [ECLOSION.lasts + 4, idle],
]

/** Where the body is. `rolled` counts through the second jump's turn. */
export const hovering = ({ p: player, run, kit, t, turn, clock }: Moment, rolled: number): Pose => {
  const breath = 0.5 - 0.5 * Math.cos(clock * 1.9)
  const bob = Math.sin(clock * 2.3) * 3.5
  const afloat = (pose: Pose): Pose => ({ ...pose, hip: pose.hip + bob })
  const forward = player.vx * player.face
  switch (player.state) {
    case 'free': {
      if (player.y > 0 && Math.abs(player.vy) > 0.01) {
        const pose = blend(sink, soar, share(player.vy, -8, 6))
        return rolled < 1 ? { ...pose, spin: 360 * (1 - (1 - rolled) ** 2) } : pose
      }
      const still = blend(idle, idleHigh, breath)
      if (forward < 0) return afloat(blend(still, drift, share(-forward, 0.3, 3)))
      const gliding = blend(glide, rush, share(forward, 7, 10))
      return afloat(blend(still, gliding, share(forward, 0.3, 5)))
    }
    case 'slash':
      return afloat(along(ascendedCuts[player.step]!, t))
    case 'air':
      return along(airTracks[player.step]!, t)
    case 'up':
      return player.step === 1 ? afloat(along(raised[turn % 2]!, t)) : along(upTrack, t)
    case 'sweep':
      return along(lowTrack, t)
    case 'plunge':
      return along(diveTrack, t)
    case 'dash':
      return along(dashTrack, t)
    case 'slide':
      return along(slideTrack, t)
    case 'crouch':
      return { ...f({ lean: 34, hip: 38, front: [84, -20], back: [60, -44], arm: [20, 40], off: [40, 90], blade: 40, nod: -14 }), hip: 38 + bob * 0.6 }
    case 'block':
      return afloat(player.step === 1 ? along(blockTrack, t) : palm)
    case 'hurt':
      return along(hurtTrack, t)
    case 'dead':
      return along(deadTrack, t)
    case 'sever':
      return afloat(along(severTrack, t))
    // moves.ts has these for everyone
    case 'charge':
    case 'draw':
      return afloat(idle)
    case 'cast': {
      const { windup, lasts } = castTimes(run, kit, player.step as 0 | 1 | 2)
      return afloat(along(castTrack(player.step, windup, lasts), t))
    }
  }
}

/** For the start page, which has no fight: standing still, the three slashes one after another, and Black Eclosion. `t` is in ticks. */
export const hanging = (clock: number): Pose => {
  const still = blend(idle, idleHigh, 0.5 - 0.5 * Math.cos(clock * 1.9))
  return { ...still, hip: still.hip + Math.sin(clock * 2.3) * 3.5 }
}
export const ascendedFlourish = (t: number, clock: number): Pose => {
  let at = t
  for (const [i, { next, end }] of finalSlashes.entries()) {
    const lasts = i < 2 ? next : end
    if (at < lasts) return along(ascendedCuts[i]!, at)
    at -= lasts
  }
  return hanging(clock)
}
export const severing = (t: number): Pose => along(severTrack, t)
