import { aimedSlashes, slashes } from '../sim/player'
import type { Player } from '../sim/types'
import { blend, type Pose } from './figure'
import { airCut, block, breathe, casting, crouch, cut1, cut2, cut3, dash, downCut, downed, fall, hurt, lowCut, plunge, rise, slide, stand, stride, upCut } from './poses'

/* How the player's figure moves from one key pose to the next. It is worked out for every frame
   drawn, so motion is as smooth as the screen allows, and nothing ever snaps between poses. */

/** A pose and the tick it is reached on. */
type Track = readonly (readonly [number, Pose])[]

const ease = (k: number) => k * k * (3 - 2 * k)
const along = (track: Track, t: number): Pose => {
  const next = track.findIndex(([at]) => at > t)
  if (next === 0) return track[0]![1]
  if (next < 0) return track.at(-1)![1]
  const [[from, a], [to, b]] = [track[next - 1]!, track[next]!]
  return blend(a, b, ease((t - from) / (to - from)))
}

const [first, second, third] = slashes
// Each one winds up, sweeps through, follows through, then settles back
const cuts: readonly Track[] = [
  [[0, blend(stand, cut1[0]!, 0.6)], [2.5, cut1[0]!], [first.from + 1.5, cut1[1]!], [first.to, cut1[2]!], [first.next + 1, cut1[2]!], [first.end, blend(cut1[2]!, stand, 0.6)]],
  [[0, blend(cut1[2]!, cut2[0]!, 0.6)], [2.5, cut2[0]!], [second.from + 1.5, cut2[1]!], [second.to, cut2[2]!], [second.next + 1, cut2[2]!], [second.end, blend(cut2[2]!, stand, 0.5)]],
  [[0, blend(cut2[2]!, cut3[0]!, 0.4)], [5, cut3[0]!], [third.from - 0.5, cut3[1]!], [third.from + 2, cut3[2]!], [third.to + 2, cut3[3]!], [third.next, cut3[3]!], [third.end, blend(cut3[3]!, stand, 0.6)]],
]
const airTrack: Track = [[0, blend(rise, airCut[0]!, 0.6)], [2.5, airCut[0]!], [4.5, airCut[1]!], [8, airCut[2]!], [13, airCut[2]!], [20, fall]]
const aimed = (poses: readonly Pose[], { from, to, end }: { from: number; to: number; end: number }, rest: Pose): Track => [
  [0, blend(rest, poses[0]!, 0.6)], [Math.min(2.5, from - 0.5), poses[0]!], [from + 1.5, poses[1]!], [to, poses[2]!], [end, blend(poses[2]!, rest, 0.6)],
]
const aimedTracks = { up: aimed(upCut, aimedSlashes.up, rise), sweep: aimed(lowCut, aimedSlashes.sweep, stand) }
const dashTrack: Track = [[0, blend(stand, dash[0]!, 0.5)], [2, dash[0]!], [9, dash[0]!], [13, blend(dash[0]!, stride[0]!, 0.6)]]
const slamTrack: Track = [[0, blend(rise, downCut[0]!, 0.7)], [4, downCut[0]!], [7, plunge[0]!]]
const slideTrack: Track = [[0, blend(crouch, slide[0]!, 0.5)], [3, slide[0]!], [7, slide[1]!], [26, slide[1]!], [36, crouch]]
const downTrack: Track = [[0, hurt[0]!], [8, downed[0]!], [24, downed[1]!]]

/** The three slashes one after another, then standing ready. For the start page. `t` is in ticks. */
export const flourish = (t: number): Pose => {
  let at = t
  for (const [i, { next, end }] of slashes.entries()) {
    const lasts = i < 2 ? next : end
    if (at < lasts) return along(cuts[i]!, at)
    at -= lasts
  }
  const ready = blend(stand, breathe, 0.5 - 0.5 * Math.cos((at / 60) * 2.6))
  return at < 14 ? blend(along(cuts[2]!, third.end), ready, ease(at / 14)) : ready
}

/** Where the player's figure is heading. `t` is the time in the current state, in ticks. */
export const aim = (p: Player, t: number, clock: number, windup: number, face: number, x: number): Pose => {
  switch (p.state) {
    case 'free': {
      if (p.y > 0 && Math.abs(p.vy) > 0.01) return blend(fall, rise, ease(Math.min(1, Math.max(0, (p.vy + 6) / 12))))
      const speed = Math.min(1, Math.abs(p.vx) / 4)
      const still = blend(stand, breathe, 0.5 - 0.5 * Math.cos(clock * 2.6))
      if (speed < 0.1) return still
      const at = ((x * face * 0.043) % 8 + 8) % 8
      const running = blend(stride[Math.floor(at)]!, stride[(Math.floor(at) + 1) % 8]!, at % 1)
      return speed > 0.9 ? (p.sprint ? { ...running, lean: running.lean + 14, wind: 1 } : running) : blend(still, running, speed)
    }
    case 'slash':
      return along(cuts[p.step]!, t)
    case 'air':
      return along(airTrack, t)
    case 'up':
    case 'sweep':
      return along(aimedTracks[p.state], t)
    case 'cast':
      return along([[0, blend(stand, casting[0]!, 0.5)], [Math.max(2, windup * 0.6), casting[0]!], [windup, casting[0]!], [windup + 3, casting[1]!]], t)
    case 'dash':
      return along(dashTrack, t)
    case 'dead':
      return along(downTrack, t)
    case 'plunge':
      return along(slamTrack, t)
    case 'crouch':
      return blend(crouch, { ...crouch, hip: crouch.hip - 1.5, arm: [32, 78] }, 0.5 - 0.5 * Math.cos(clock * 2.6))
    case 'slide':
      return along(slideTrack, t)
    case 'block':
      return block[0]!
    case 'hurt':
      return hurt[0]!
  }
}

/** The same direction as `angle`, by the shortest way from `now`. */
const nearest = (angle: number, now: number) => now + ((((angle - now) % 360) + 540) % 360) - 180

/** Turns a pose's sword and arms by whole circles, so blending into `to` never swings the long way round. */
const unwind = (from: Pose, to: Pose): Pose => {
  const pair = (a: Pose['arm'], b: Pose['arm']): Pose['arm'] => [nearest(a[0], b[0]), nearest(a[1], b[1])]
  return { ...from, blade: nearest(from.blade, to.blade), arm: pair(from.arm, to.arm), off: pair(from.off, to.off) }
}

/** Follows `aim` closely, and smooths over the moments where one move becomes another. */
export const createMover = () => {
  let shown: Pose = stand
  let was = ''
  return (p: Player, target: Pose, dt: number, smooth: boolean): Pose => {
    const move = `${p.state}${p.step}`
    if (!smooth) return (shown = target)
    if (move !== was) shown = unwind(shown, target)
    was = move
    // Attacks have to look as fast as they are
    const quick = p.state === 'free' || p.state === 'dead' ? 24 : 60
    const next = blend(shown, target, 1 - Math.exp(-dt * quick))
    // Cloth lags behind the body
    return (shown = { ...next, wind: shown.wind + (target.wind - shown.wind) * (1 - Math.exp(-dt * 9)) })
  }
}
