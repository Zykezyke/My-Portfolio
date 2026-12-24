import { combine, createCloth, type Look, type Pair, type Pose } from './figure'
import { stand } from './poses'

/** The same direction as `angle`, by the shortest way from `now`. */
const nearest = (angle: number, now: number) => now + ((((angle - now) % 360) + 540) % 360) - 180

/**
 * One fighter's body, drawn afresh for every frame. It follows its moves exactly, and lets the difference
 * to what was shown before die away by itself, so a new move starts at once without a jump into it.
 */
export const createBody = (look: Look) => {
  const cloth = createCloth(look)
  let shown: Pose = stand
  let was = ''
  let gap: Pose | null = null
  let gone = 0
  let lasts = 0
  return {
    /** `move` names what is being done: whenever it changes, the old pose fades out over `settles` seconds. */
    follow: (target: Pose, move: string, settles: number, dt: number): Pose => {
      if (move !== was) {
        gap = was ? combine(shown, target, (from, to, angle) => (angle ? nearest(from, to) - to : from - to)) : null
        gone = 0
        lasts = settles
        was = move
      }
      gone += dt
      if (gap && gone < lasts) {
        const left = (1 - gone / lasts) ** 2 * (1 + (2 * gone) / lasts)
        shown = combine(target, gap, (to, off) => to + off * left)
      } else [gap, shown] = [null, target]
      return shown
    },
    /** `air` streams past in units a second, forwards and down positive. */
    dress: (pose: Pose, dt: number, air: Pair) => cloth.step(pose, dt, air),
    mirror: cloth.mirror,
  }
}
