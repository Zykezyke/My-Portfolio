import { blend, type Pose } from './figure'

/* Key poses. moves.ts blends the player's; enemies get strips of frames made from theirs. */

export const stand: Pose = { hip: 43, shift: 0, lean: 6, front: [16, -4], back: [-14, -20], arm: [18, 62], off: [-14, 22], blade: 64, wind: 0.12 }
const p = (change: Partial<Pose>): Pose => ({ ...stand, ...change })

export const breathe = p({ hip: 41.5, lean: 8, arm: [20, 66], blade: 66, wind: 0.2 })

const runs: Pose[] = [
  p({ hip: 42, lean: 20, front: [48, 14], back: [-34, -58], arm: [-30, 10], off: [36, 92], blade: -62, wind: 0.8 }),
  p({ hip: 40, lean: 21, front: [30, 4], back: [-12, -84], arm: [-26, 14], off: [24, 84], blade: -60, wind: 0.9 }),
  p({ hip: 43, lean: 20, front: [-2, -14], back: [22, -52], arm: [-20, 20], off: [4, 64], blade: -58, wind: 0.85 }),
  p({ hip: 45, lean: 19, front: [-26, -42], back: [46, -8], arm: [-24, 16], off: [-16, 44], blade: -60, wind: 0.75 }),
]
// The second half of the stride is the first with the legs swapped
export const stride = [...runs, ...runs.map((pose) => ({ ...pose, front: pose.back, back: pose.front }))]

export const rise = p({ hip: 47, lean: 10, front: [56, -22], back: [-16, -46], arm: [-40, -10], off: [40, 100], blade: -70, wind: 0.45 })
export const fall = p({ hip: 46, lean: 4, front: [36, -10], back: [-26, -50], arm: [60, 110], off: [-60, -100], blade: 120, wind: 0.7 })

export const cut1 = [
  p({ hip: 41, lean: -4, front: [22, 0], back: [-24, -30], arm: [150, 196], off: [60, 110], blade: 236, wind: 0.2 }),
  p({ hip: 37, shift: 8, lean: 22, front: [46, 4], back: [-38, -46], arm: [92, 96], off: [-30, -10], blade: 100, wind: 0.8 }),
  p({ hip: 36, shift: 9, lean: 26, front: [48, 4], back: [-40, -48], arm: [40, 24], off: [-50, -40], blade: 8, wind: 0.9 }),
]
export const cut2 = [
  p({ hip: 37, shift: 6, lean: 20, front: [42, 4], back: [-34, -44], arm: [10, -20], off: [-30, 0], blade: -40, wind: 0.5 }),
  p({ hip: 38, shift: 10, lean: 16, front: [48, 6], back: [-36, -48], arm: [84, 100], off: [-50, -60], blade: 84, wind: 0.8 }),
  p({ hip: 40, shift: 10, lean: 4, front: [46, 6], back: [-32, -44], arm: [130, 150], off: [-60, -80], blade: 168, wind: 0.8 }),
]
export const cut3 = [
  p({ hip: 46, lean: -14, front: [30, -6], back: [-14, -30], arm: [170, 220], off: [150, 200], blade: 262, wind: 0.3 }),
  p({ hip: 44, shift: 6, lean: -4, front: [44, 0], back: [-26, -40], arm: [150, 180], off: [130, 160], blade: 200, wind: 0.5 }),
  p({ hip: 30, shift: 16, lean: 36, front: [70, 2], back: [-52, -66], arm: [74, 66], off: [60, 50], blade: 70, wind: 1 }),
  p({ hip: 29, shift: 17, lean: 40, front: [72, 2], back: [-54, -68], arm: [50, 40], off: [40, 30], blade: 40, wind: 0.8 }),
]
export const airCut = [
  p({ ...rise, arm: [160, 210], blade: 250 }),
  p({ ...fall, lean: 26, arm: [84, 86], off: [-40, -60], blade: 86, wind: 0.9 }),
  p({ ...fall, lean: 30, arm: [30, 10], off: [-50, -70], blade: 0, wind: 0.9 }),
]
/** Slashes aimed another way than ahead: straight up, straight down in the air, and low along the ground. */
export const upCut = [
  p({ hip: 36, lean: 14, front: [38, 6], back: [-30, -40], arm: [10, -16], off: [-20, 10], blade: -30, wind: 0.2 }),
  p({ hip: 46, lean: -6, front: [26, 0], back: [-18, -28], arm: [130, 160], off: [-40, -50], blade: 150, wind: 0.5 }),
  p({ hip: 47, lean: -14, front: [24, -2], back: [-16, -26], arm: [186, 210], off: [-46, -60], blade: 214, wind: 0.6 }),
]
export const downCut = [
  p({ ...rise, hip: 48, arm: [150, 190], off: [60, 110], blade: 230, wind: 0.3 }),
  p({ ...rise, hip: 50, lean: 24, front: [70, -60], back: [30, -80], arm: [50, 20], off: [-60, -90], blade: 10, wind: 0 }),
  p({ ...rise, hip: 50, lean: 28, front: [72, -64], back: [34, -84], arm: [-10, -40], off: [-70, -100], blade: -40, wind: 0 }),
]
export const lowCut = [
  p({ hip: 27, shift: -4, lean: 30, front: [76, -10], back: [-20, -96], arm: [-60, -80], off: [40, 90], blade: -86, wind: 0.5 }),
  p({ hip: 24, shift: 6, lean: 34, front: [84, -6], back: [-34, -92], arm: [70, 80], off: [-60, -80], blade: 82, wind: 1 }),
  p({ hip: 25, shift: 6, lean: 26, front: [82, -6], back: [-30, -92], arm: [120, 130], off: [-70, -100], blade: 128, wind: 0.8 }),
]
export const plunge = [p({ ...rise, hip: 50, front: [40, -70], back: [10, -80], arm: [100, 40], off: [80, 40], blade: 2, wind: 0 })]
/** Down low: waiting, and sliding with the sword trailing behind. */
export const crouch = p({ hip: 23, shift: -2, lean: 34, front: [84, 4], back: [-24, -104], arm: [30, 74], off: [30, 80], blade: 78, wind: 0.15 })
export const slide = [
  p({ hip: 24, shift: 4, lean: 20, front: [82, 20], back: [-20, -96], arm: [-30, -50], off: [50, 90], blade: -70, wind: 0.8 }),
  p({ hip: 15, shift: 10, lean: -38, front: [86, 80], back: [44, -46], arm: [-60, -80], off: [-20, 10], blade: -88, wind: 1 }),
]
export const casting = [
  p({ hip: 38, lean: 12, front: [38, 4], back: [-32, -42], arm: [-30, -60], off: [70, 100], blade: -84, wind: 0.5 }),
  p({ hip: 38, shift: 4, lean: 6, front: [40, 2], back: [-34, -40], arm: [96, 92], off: [-50, -70], blade: 92, wind: 1 }),
]
export const dash = [p({ hip: 30, shift: 10, lean: 56, front: [66, -8], back: [-60, -80], arm: [-50, -60], off: [-30, -40], blade: -84, wind: 1 })]
export const block = [p({ hip: 37, shift: -3, lean: 2, front: [34, 6], back: [-30, -38], arm: [62, 118], off: [40, 108], blade: 176, wind: 0.3 })]
export const hurt = [p({ hip: 40, lean: -26, front: [34, 14], back: [-4, -26], arm: [60, 100], off: [50, 90], blade: 130, wind: 0.1 })]
export const downed = [
  p({ hip: 34, lean: -30, front: [50, 0], back: [10, -40], arm: [80, 120], off: [70, 100], blade: 150, wind: 0.2, turn: -20 }),
  p({ hip: 26, lean: -30, front: [70, 60], back: [40, 20], arm: [120, 150], off: [100, 130], blade: 170, wind: 0.2, turn: -66 }),
]

const loop = (poses: readonly Pose[], between: number) =>
  poses.flatMap((pose, i) => Array.from({ length: between }, (_, j) => blend(pose, poses[(i + 1) % poses.length]!, j / between)))

/* Enemies need fewer. Each weapon has its own way to wind up and strike. */
const guardUp = p({ hip: 40, lean: 10, front: [24, 0], back: [-22, -28], arm: [40, 96], off: [20, 70], blade: 130, wind: 0.1 })
const thrust = {
  windup: p({ hip: 37, shift: -6, lean: 4, front: [34, 8], back: [-34, -36], arm: [-50, 40], off: [30, 80], blade: 88, wind: 0.2 }),
  strike: p({ hip: 34, shift: 14, lean: 30, front: [60, 4], back: [-48, -58], arm: [84, 90], off: [60, 80], blade: 90, wind: 0.8 }),
}
const chop = { windup: cut3[0]!, strike: cut3[2]! }
const aim = {
  windup: p({ hip: 40, lean: -2, front: [28, 4], back: [-26, -26], arm: [92, 90], off: [84, 130], blade: 90, wind: 0.1 }),
  strike: p({ hip: 40, lean: -6, front: [28, 4], back: [-26, -26], arm: [92, 90], off: [-70, -60], blade: 90, wind: 0.4 }),
}
const raise = {
  windup: p({ hip: 44, lean: -10, front: [22, 0], back: [-20, -26], arm: [160, 176], off: [140, 170], blade: 176, wind: 0.2 }),
  strike: p({ hip: 35, shift: 6, lean: 26, front: [44, 0], back: [-36, -44], arm: [70, 60], off: [50, 60], blade: 66, wind: 0.8 }),
}

export type FoeStrip = 'idle' | 'walk' | 'windup' | 'strike' | 'hurt' | 'down'
export type Manner = 'chop' | 'thrust' | 'aim' | 'raise' | 'lunge' | 'bear' | 'command'
/** Low and forward, both hands trailing. */
const lunge = { windup: lowCut[0]!, strike: dash[0]! }
/** The pole stays upright whatever the arms do. */
const bear = {
  windup: p({ hip: 42, lean: -6, front: [26, 2], back: [-22, -28], arm: [120, 150], off: [40, 90], blade: 178, wind: 0.4 }),
  strike: p({ hip: 38, shift: 6, lean: 16, front: [44, 2], back: [-32, -40], arm: [80, 110], off: [60, 90], blade: 120, wind: 0.9 }),
}
/** Nothing in the hands: they only point. */
const command = {
  windup: p({ hip: 44, lean: -4, front: [12, 0], back: [-12, -16], arm: [60, 150], off: [50, 140], blade: 90, wind: 0.6 }),
  strike: p({ hip: 43, shift: 2, lean: 8, front: [22, 0], back: [-18, -22], arm: [92, 88], off: [70, 96], blade: 90, wind: 1 }),
}
const manners: Record<Manner, { windup: Pose; strike: Pose }> = { chop, thrust, aim, raise, lunge, bear, command }

const steps: Pose[] = [
  p({ hip: 42, lean: 12, front: [30, 8], back: [-26, -38], arm: [16, 60], off: [-10, 20], blade: 62, wind: 0.3 }),
  p({ hip: 44, lean: 12, front: [4, -8], back: [6, -40], arm: [18, 64], off: [0, 30], blade: 66, wind: 0.35 }),
]
const walk = [...steps, ...steps.map((pose) => ({ ...pose, front: pose.back, back: pose.front }))]

export const foeStrips = (manner: Manner): Record<FoeStrip, readonly Pose[]> => {
  const { windup, strike } = manners[manner]
  const hold = manner === 'aim' ? 90 : manner === 'thrust' ? 76 : manner === 'bear' ? 176 : undefined
  const carry = (pose: Pose) => (hold === undefined ? pose : { ...pose, blade: hold })
  return {
    idle: [carry(stand), carry(breathe)],
    walk: loop(walk, 2).map(carry),
    windup: [blend(carry(guardUp), windup, 0.5), windup],
    strike: [strike],
    hurt,
    down: downed,
  }
}
