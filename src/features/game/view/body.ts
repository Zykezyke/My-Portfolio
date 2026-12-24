import { combine, createCloth, type Look, type Pair, type Pose } from './figure'
import { stand } from './poses'

/** The same direction as `angle`, by the shortest way from `now`. */
const nearest = (angle: number, now: number) => now + ((((angle - now) % 360) + 540) % 360) - 180

/** What the legs stand on settles first. The arms, the head and the blade swing out a little longer. */
const LOOSE = new Set<keyof Pose>(['arm', 'off', 'blade', 'nod', 'lean'])
/** The most of its speed a joint takes along into the next move, in degrees or units a second. */
const FASTEST = 700
/** How much of it that is. */
const KEPT = 0.8
const clamp = (v: number) => Math.max(-FASTEST, Math.min(FASTEST, v))

/** A pose as it looks to someone facing the other way: the leg in front is now the one behind. */
const mirrored = (pose: Pose): Pose => {
  const other = ([a, b]: Pair): Pair => [-a, -b]
  return { ...pose, shift: -pose.shift, lean: -pose.lean, front: other(pose.back), back: other(pose.front), arm: other(pose.arm), off: other(pose.off), blade: -pose.blade, nod: -pose.nod }
}

/**
 * One fighter's body, drawn afresh for every frame. It follows its moves exactly, and carries what it was
 * doing over into the next one: the difference to it dies away like a spring that never overshoots by much,
 * starting with the speed every joint already had. So a new move starts at once, without a jump or a stop.
 */
export const createBody = (look: Look) => {
  const cloth = createCloth(look)
  let shown: Pose = stand
  let was = ''
  /** How far each part is from where the move wants it, and how fast that changes, in units a second. */
  let gap: Pose | null = null
  let pace: Pose | null = null
  let speed: Pose | null = null
  let wanted: Pose = stand
  let gone = 0
  let lasts = 0
  return {
    /** `move` names what is being done: whenever it changes, the old one runs out over `settles` seconds, and `loose` times that for the upper body. */
    follow: (target: Pose, move: string, settles: number, dt: number, loose = 1): Pose => {
      const before = shown
      gone += dt
      if (move !== was) {
        // One more moment the way it was going, and from there over to the new move
        gap = was ? combine(speed ? combine(shown, speed, (at, v) => at + v * dt) : shown, target, (from, to, angle) => (angle ? nearest(from, to) - to : from - to)) : null
        pace = null
        gone = 0
        lasts = settles
        was = move
        shown = gap ? combine(target, gap, (to, off) => to + off) : target
      } else if (gap && gone < lasts * 1.6 * loose) {
        const stiff = (key: keyof Pose) => 5.6 / (lasts * (LOOSE.has(key) ? loose : 1))
        // What it still has beyond the speed of the new move itself
        const rush = pace ?? combine(speed ?? combine(gap, gap, () => 0), combine(target, wanted, (to, from, angle) => (dt > 0.001 ? (angle ? to - nearest(from, to) : to - from) / dt : 0)), (v, own) => clamp(v - own) * KEPT)
        // Critically damped, so it is the same at any frame rate
        pace = combine(gap, rush, (off, v, _, key) => (v - stiff(key) * (v + stiff(key) * off) * dt) * Math.exp(-stiff(key) * dt))
        gap = combine(gap, rush, (off, v, _, key) => (off + (v + stiff(key) * off) * dt) * Math.exp(-stiff(key) * dt))
        shown = combine(target, gap, (to, off) => to + off)
      } else [gap, pace, shown] = [null, null, target]
      wanted = target
      if (dt > 0.001) speed = combine(shown, before, (now, then, angle) => clamp((angle ? now - nearest(then, now) : now - then) / dt))
      return shown
    },
    /** `air` streams past in units a second, forwards and down positive. */
    dress: (pose: Pose, dt: number, air: Pair) => cloth.step(pose, dt, air),
    /** The fighter turns round. On the screen everything stays where it was, and goes on from there. */
    mirror: () => {
      cloth.mirror()
      shown = mirrored(shown)
      if (speed) speed = mirrored(speed)
      // Forgets the move, so that the next one takes over from here
      if (was) was = 'turned'
    },
  }
}
