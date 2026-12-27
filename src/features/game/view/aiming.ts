import { blend, type Pair, type Pose } from './figure'

/* Charged attacks that go up, down or slantwise. The body never just tips over: the arms and the blade turn to where
   it goes, and everything below them does what a body does on the way there. */

/** Stretched out below the blade, one knee a little higher, the eyes on what is above. */
const rising: Partial<Pose> = { hip: 52, lean: 1, shift: 1, front: [26, -30], back: [-8, -30], nod: -30, wind: 0.5 }
/** Knees drawn up over the blade, looking down along it. */
const dropping: Partial<Pose> = { hip: 50, lean: 16, shift: 0, front: [88, -46], back: [48, -78], nod: 26, wind: 0.1 }
/** Halfway up the front knee leads and the other leg trails, and halfway down it is a leap with one leg out ahead. */
const climbing: Partial<Pose> = { hip: 49, lean: 24, shift: 6, front: [70, -44], back: [-34, -58], nod: -26, wind: 0.9 }
const leaping: Partial<Pose> = { hip: 49, lean: 34, shift: 6, front: [72, 18], back: [-28, -92], nod: 0, wind: 0.7 }

const turnedBy = ([a, b]: Pair, by: number): Pair => [a + by, b + by]

/** `pose`, which goes level, going `up` degrees upwards instead, or downwards below 0. */
export const bearing = (pose: Pose, up: number): Pose => {
  if (Math.abs(up) < 0.5) return pose
  const steep = Math.min(1, Math.abs(up) / 90)
  const [half, whole] = up > 0 ? [climbing, rising] : [leaping, dropping]
  const [slant, straight] = [{ ...pose, ...half }, { ...pose, ...whole }]
  const body = steep < 0.5 ? blend({ ...pose, air: 1 }, slant, steep * 2) : blend(slant, straight, steep * 2 - 1)
  return {
    ...body,
    air: 1,
    arm: turnedBy(pose.arm, up),
    // The free arm balances, and never has to go the whole way round
    off: turnedBy(pose.off, up * 0.6),
    blade: pose.blade + up,
    spin: pose.spin * (1 - steep * 0.7),
  }
}

/** Gathering strength for it: the blade already points there as far as it is `out`, and the eyes and the shoulders do in any case. */
export const eyeing = (pose: Pose, up: number, out: number): Pose => {
  const share = up / 90
  const seen = { ...pose, lean: pose.lean - share * (share > 0 ? 9 : 5), nod: pose.nod - share * 26 }
  return { ...seen, arm: turnedBy(pose.arm, up * 0.7 * out), off: turnedBy(pose.off, up * 0.55 * out), blade: pose.blade + up * 0.8 * out }
}
