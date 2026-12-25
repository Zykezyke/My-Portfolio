import { blend, type Pose } from './figure'

/* Motion as a list of key poses and when each is reached. How a pose is reached matters as much as
   the pose: a blow leaves slowly and lands fast, and the body arrives before it settles. */

const eases = {
  /** Starts and stops gently. */
  glide: (k: number) => k * k * (3 - 2 * k),
  /** Off at once, then slows down: following through, landing. */
  out: (k: number) => 1 - (1 - k) ** 3,
  /** Gathers speed all the way: the start of a blow. */
  in: (k: number) => k * k,
  /** Nearly there at once, for cuts. */
  snap: (k: number) => 1 - (1 - k) ** 4,
  /** A little too far, then back. */
  over: (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2,
  even: (k: number) => k,
}
export type Ease = keyof typeof eases

/** When it is reached, the pose, and how it is approached from the one before. */
export type Track = readonly (readonly [at: number, pose: Pose, ease?: Ease])[]

export const along = (track: Track, t: number): Pose => {
  const next = track.findIndex(([at]) => at > t)
  if (next === 0) return track[0]![1]
  if (next < 0) return track.at(-1)![1]
  const [from, a] = track[next - 1]!
  const [to, b, ease = 'glide'] = track[next]!
  return blend(a, b, Math.min(1.15, eases[ease]((t - from) / (to - from))))
}

/** The same poses at other times. */
export const retimed = (track: Track, when: (at: number) => number): Track => track.map(([at, pose, ease]) => [when(at), pose, ease] as const)
