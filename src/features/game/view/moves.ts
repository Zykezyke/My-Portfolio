import type { Kit } from '../rules/blades'
import type { Slot } from '../rules/realms'
import { aimedSlashes, slashes } from '../sim/player'
import type { Aim, Player, Run } from '../sim/types'
import { castTrack } from './casts'
import { createBody } from './body'
import { blend, type Cloth, type Look, type Pose } from './figure'
import { beaten, block, breathe, crouch, crouched, cut1, cut2, cut3, dash, fall, float, hurt, kneel, lowCut, plunge, ready, readyBreath, rise, shoulder, skid, slide, sprinting, stand, stride, tuck, upCut, wheel, whirl } from './poses'
import { along, type Track } from './tracks'

/* How the player's figure moves from one key pose to the next. It is worked out for every frame
   drawn, so motion is as smooth as the screen allows, and nothing ever snaps between poses. */

const ease = (k: number) => k * k * (3 - 2 * k)
const share = (v: number, from: number, to: number) => Math.min(1, Math.max(0, (v - from) / (to - from)))

const [first, second, third] = slashes
// Each one winds up, sweeps through, follows through, then settles back
const cuts: readonly Track[] = [
  [[0, blend(stand, cut1.coil, 0.4)], [2.6, cut1.coil, 'out'], [first.from + 1.8, cut1.hit, 'in'], [first.to, cut1.through, 'out'], [first.next + 2, cut1.held], [first.end + 6, ready]],
  [[0, blend(cut1.held, cut2.coil, 0.3)], [3, cut2.coil, 'out'], [second.from + 2, cut2.hit, 'even'], [second.to, cut2.through, 'out'], [second.next + 2, cut2.held], [second.end + 6, ready]],
  [[0, blend(cut2.held, cut3.coil, 0.4)], [2.6, cut3.coil, 'out'], [6.6, cut3.lifted, 'out'], [third.from + 0.6, blend(cut3.lifted, cut3.hit, 0.12)], [third.from + 2.4, cut3.hit, 'in'], [third.to, cut3.through, 'out'], [third.next, cut3.held], [third.end + 7, ready]],
]
const wheelTrack: Track = [[0, blend(rise, wheel.coil, 0.5)], [2.4, wheel.coil, 'out'], [8, wheel.round, 'even'], [13, wheel.done, 'out'], [20, { ...fall, flip: 360 }]]
const whirlTrack: Track = [[0, blend(rise, whirl.coil, 0.4)], [2.4, whirl.coil, 'out'], [6.5, whirl.round, 'even'], [13, whirl.done, 'out'], [20, { ...fall, spin: 360 }]]
const upTrack: Track = [[0, upCut.coil], [1.6, upCut.coil], [aimedSlashes.up.from + 2, upCut.hit, 'in'], [aimedSlashes.up.from + 5, upCut.through, 'out'], [aimedSlashes.up.end - 1, upCut.round], [aimedSlashes.up.end + 6, { ...float, spin: 360 }]]
const sweepTrack: Track = [[0, blend(crouch, lowCut.coil, 0.5)], [3.6, lowCut.coil, 'out'], [aimedSlashes.sweep.from + 2, lowCut.hit, 'even'], [aimedSlashes.sweep.to + 1, lowCut.through, 'out'], [aimedSlashes.sweep.end + 4, { ...crouch, spin: 360 }]]
const slamTrack: Track = [[0, blend(rise, plunge.coil, 0.5)], [3.5, plunge.coil, 'out'], [6, plunge.down, 'in']]
const dashTrack: Track = [[0, dash.push], [2, dash.push], [4, dash.through, 'snap'], [9, dash.through], [13, blend(dash.through, stride[0]!, 0.6)]]
const slideTrack: Track = [[0, blend(crouch, slide[0]!, 0.5)], [3, slide[0]!, 'out'], [8, slide[1]!, 'out'], [26, slide[1]!], [36, crouch]]
const blockTrack: Track = [[0, block.flick], [3, block.flick], [8, block.hold, 'over']]
const hurtTrack: Track = [[0, hurt.struck], [5, hurt.struck], [15, hurt.reel], [26, ready]]
const beatenTrack: Track = [[0, hurt.struck], [7, beaten.flung, 'out'], [19, beaten.down, 'in'], [24, { ...beaten.down, hip: 32, turn: -72 }, 'out'], [31, beaten.still, 'in']]

/** The three slashes one after another, then standing ready. For the start page. `t` is in ticks. */
export const flourish = (t: number): Pose => {
  let at = t
  for (const [i, { next, end }] of slashes.entries()) {
    const lasts = i < 2 ? next : end
    if (at < lasts) return along(cuts[i]!, at)
    at -= lasts
  }
  const still = blend(stand, breathe, 0.5 - 0.5 * Math.cos((at / 60) * 2.6))
  return at < 34 ? blend(along(cuts[2]!, third.end), still, ease(at / 34)) : still
}

/** The part of a swing in which the blade cuts, for the trail behind it. In the ticks of its state. */
export const sweepOf = (aim: Aim, step: number, turn: number): { track: Track; from: number; to: number } | null => {
  if (aim === 'side') {
    if (step === 3) return { track: turn % 2 ? whirlTrack : wheelTrack, from: 2.4, to: 10 }
    const { from, to } = slashes[step]!
    return { track: cuts[step]!, from: step === 2 ? from + 0.6 : from - 1, to: to + 0.5 }
  }
  if (aim === 'up') return { track: upTrack, from: 1.8, to: aimedSlashes.up.from + 5 }
  if (aim === 'low') return { track: sweepTrack, from: 3.6, to: aimedSlashes.sweep.to + 1 }
  return null
}

/** What the mover needs to know about the moment. */
export interface Moment {
  p: Player
  run: Run
  kit: Kit
  /** Ticks in the current state, with the part of the next one that has passed. */
  t: number
  /** Which slash in the air this is, since they take turns. */
  turn: number
  /** Counts up whenever the player starts something, even the same thing again. */
  round: number
  x: number
  clock: number
  /** Whether anyone is left to fight. */
  tense: boolean
}

const running = (p: Player, x: number): Pose => {
  const at = ((x * p.face * 0.043) % 8 + 8) % 8
  const pose = blend(stride[Math.floor(at)]!, stride[(Math.floor(at) + 1) % 8]!, at % 1)
  return p.sprint ? { ...pose, ...sprinting } : pose
}

/** Puts running legs under a body that is busy with something else. */
const carried = (pose: Pose, p: Player, x: number): Pose => {
  const speed = share(Math.abs(p.vx), 2.6, 4.4) * (p.vx * p.face > 0 ? 1 : 0.6)
  if (speed <= 0 || p.y > 0) return pose
  const { front, back, lift } = running(p, x)
  const legs = blend(pose, { ...pose, front, back, lift: pose.lift + lift }, speed)
  return { ...legs, shift: pose.shift * (1 - speed * 0.6) }
}

const wait = (clock: number, tense: boolean, since: number): Pose => {
  const breath = 0.5 - 0.5 * Math.cos(clock * (tense ? 3.4 : 2.4))
  const still = tense ? blend(ready, readyBreath, breath) : blend(stand, breathe, breath)
  if (tense || since < 3.4) return still
  // A turn of the wrist, then the sword goes up on the shoulder
  const twirl = share(since, 3.4, 4.2)
  const up = blend(still, { ...shoulder, blade: shoulder.blade + 360, lean: shoulder.lean + breath * 2 }, ease(twirl))
  return since > 4.2 ? { ...up, blade: shoulder.blade + breath * 3 } : up
}

const aloft = (p: Player) => p.y > 0 && Math.abs(p.vy) > 0.01

const aim = ({ p, run, kit, t, turn, x, clock, tense }: Moment, since: number, rolled: number): Pose => {
  switch (p.state) {
    case 'free': {
      if (aloft(p)) {
        const pose = p.vy > 3 ? blend(float, rise, share(p.vy, 3, 10)) : blend(fall, float, share(p.vy, -7, 3))
        // Over once for the second jump
        return rolled < 1 ? { ...blend(tuck, pose, share(rolled, 0.62, 1)), flip: 360 * (1 - (1 - rolled) ** 1.7) } : pose
      }
      const speed = Math.abs(p.vx)
      // Still going the other way
      if (p.vx * p.face < -1.4) return blend(running(p, x), skid, share(speed, 1.4, 3))
      const still = wait(clock, tense, since)
      return speed < 0.3 ? still : blend(still, running(p, x), ease(share(speed, 0.3, 3.6)))
    }
    case 'slash':
      return carried(along(cuts[p.step]!, t), p, x)
    case 'air':
      return along(turn % 2 ? whirlTrack : wheelTrack, t)
    case 'up':
      return along(upTrack, t)
    case 'sweep':
      return along(sweepTrack, t)
    case 'cast': {
      const slot = p.step as Slot
      const { windup, lasts } = kit.abilities[slot]
      const pose = along(castTrack(run.blade, slot, run.realms, windup, lasts), t)
      return aloft(p) ? { ...pose, air: 1, hip: Math.max(pose.hip, 45) } : carried(pose, p, x)
    }
    case 'dash':
      return along(dashTrack, t)
    case 'dead':
      return along(beatenTrack, t)
    case 'plunge':
      return along(slamTrack, t)
    case 'crouch':
      return { ...crouch, lean: crouch.lean + 2 * Math.sin(clock * 2.6), arm: [crouch.arm[0], crouch.arm[1] + 3 * Math.sin(clock * 2.6)] }
    case 'slide':
      return along(slideTrack, t)
    case 'block':
      return carried(along(p.step === 1 ? blockTrack : [[0, block.hold]], t), p, x)
    case 'hurt':
      return along(hurtTrack, t)
  }
}

/** Seconds over which whatever was going on before fades into each state. */
const settles: Partial<Record<Player['state'], number>> = { free: 0.24, slash: 0.06, air: 0.07, up: 0.05, sweep: 0.07, plunge: 0.07, dash: 0.07, block: 0.09, hurt: 0.05, dead: 0.08, cast: 0.11, crouch: 0.18, slide: 0.12 }

/** Shows the player: what they are doing, and how running, landing and turning weigh on it. */
export const createMover = (look: Look) => {
  const body = createBody(look)
  let since = 0
  let flew = false
  let sank = 0
  let landed = 1
  let weight = 0
  let speed = 0
  let push = 0
  let rolled = 1
  let jumps = 0
  let face = 1
  return (moment: Moment, dt: number, smooth: boolean): { pose: Pose; cloth?: Cloth } => {
    const { p } = moment
    if (!smooth) return { pose: aim(moment, 0, 1) }
    const up = aloft(p)
    if (p.face !== face) body.mirror()
    face = p.face
    since = p.state === 'free' && !up && Math.abs(p.vx) < 0.3 && !moment.tense ? since + dt : 0
    if (p.airJumps > jumps) rolled = 0
    jumps = p.airJumps
    rolled = up && p.state === 'free' ? Math.min(1, rolled + dt / 0.42) : 1
    // Knees give on landing, more the harder it was
    if (flew && !up) [landed, weight] = [0, share(sank, 3, 21)]
    flew = up
    sank = up ? Math.max(0, -p.vy) : 0
    landed = Math.min(1, landed + dt / (0.2 + weight * 0.22))

    let pose = body.follow(aim(moment, since, rolled), `${moment.round}${up}${p.sprint}${moment.tense}${rolled < 1}`, (settles[p.state] ?? 0.1) * (p.state === 'free' && up ? 0.6 : 1), dt)
    // Leans into speeding up and away from slowing down
    push += ((dt > 0 ? (p.vx - speed) * p.face : 0) - push) * (1 - Math.exp(-dt * 9))
    speed = p.vx
    const lean = p.state === 'free' && !up ? Math.max(-9, Math.min(12, push * 26)) : 0
    if (landed < 1 && !up && p.state !== 'dead') {
      const give = Math.sin(Math.min(1, landed * 1.35 + 0.16) * Math.PI) * (0.35 + 0.65 * weight)
      const low = weight > 0.95 && p.state === 'free' ? kneel : crouched
      const down = blend(pose, { ...low, arm: pose.arm, off: pose.off, blade: pose.blade, both: pose.both, spin: pose.spin }, p.state === 'free' ? 0.8 : 0.35)
      pose = blend(pose, down, Math.max(0, give))
    }
    if (lean) pose = { ...pose, lean: pose.lean + lean }
    return { pose, cloth: body.dress(pose, dt, [-p.vx * p.face * 60, p.vy * 42]) }
  }
}
