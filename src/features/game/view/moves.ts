import type { Kit } from '../rules/blades'
import type { Slot } from '../rules/realms'
import type { Blade } from '../../../content/sections'
import { aimedSlashes, airSlashes, DRAW, slashes } from '../sim/player'
import { chargeOf } from '../rules/charge'
import { castTimes } from '../rules/pool'
import { slashLevel } from '../rules/growth'
import type { Aim, Player, Run } from '../sim/types'
import { castTrack } from './casts'
import { coiled, ascendedSweeps, hovering, rending } from './ascended'
import { createBody } from './body'
import { bearing, eyeing } from './aiming'
import { afloat, gathering, letGo, stabbing } from './charge'
import { blend, type Cloth, type Look, type Pose } from './figure'
import { air1, air2, air3, backhand, beaten, block, breathe, crouch, crouched, cut1, cut2, cut3, dash, dive, fall, flit, float, heave, heave2, hurt, kneel, lowCut, lunge, plunge, ready, readyBreath, rise, shoulder, skid, slide, sprinting, overCut, stand, stride, tuck } from './poses'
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
/** Three cuts in the air, timed by what they do in the fight. */
const flown = (keys: readonly { coil: Pose; hit: Pose; through: Pose }[]): readonly Track[] =>
  keys.map(({ coil, hit, through }, i) => {
    const { from, to, end } = airSlashes[i]!
    const winds = i === 2 ? from - 0.6 : from - 1
    return [[0, blend(i ? keys[i - 1]!.through : rise, coil, 0.5)], [winds, coil, 'out'], [from + 1.6, hit, i === 1 ? 'even' : 'in'], [to - 0.5, through, 'out'], [end - 2, blend(through, fall, 0.2)], [end + 6, fall]]
  })
const airCuts = flown([air1, air2, air3])
const airCloseCuts = flown([lunge, backhand, dive])
const airOf = (step: number, blade: Blade) => (blade === 'koyoi' ? airCloseCuts : airCuts)[step]!
const { launch } = aimedSlashes
/** Upwards from the ground, one way and then the other. */
const heaves: readonly Track[] = [heave, heave2].map(({ coil, hit, through, held }, i) => [[0, blend(i ? heave.held : ready, coil, 0.45)], [launch.from - 1, coil, 'out'], [launch.from + 1.6, hit, 'in'], [launch.from + 4.4, through, 'out'], [launch.next + 2, held], [launch.end + 6, ready]])
const upTrack: Track = [[0, overCut.coil], [1.6, overCut.coil], [aimedSlashes.up.from + 2, overCut.hit, 'in'], [aimedSlashes.up.from + 7, overCut.through, 'even'], [aimedSlashes.up.end - 4, overCut.round, 'out'], [aimedSlashes.up.end + 6, { ...float, flip: -360 }]]
const sweepTrack: Track = [[0, blend(crouch, lowCut.coil, 0.5)], [3.6, lowCut.coil, 'out'], [aimedSlashes.sweep.from + 2, lowCut.hit, 'even'], [aimedSlashes.sweep.to + 1, lowCut.through, 'out'], [aimedSlashes.sweep.end + 4, { ...crouch, spin: 360 }]]
const slamTrack: Track = [[0, blend(rise, plunge.coil, 0.5)], [3.5, plunge.coil, 'out'], [6, plunge.down, 'in']]
const dashTrack: Track = [[0, dash.push], [2, dash.push], [4, dash.through, 'snap'], [9, dash.through], [13, blend(dash.through, stride[0]!, 0.6)]]
const flitTrack: Track = [[0, flit.gather], [1.5, flit.gather], [5.5, flit.whirl, 'even'], [9.5, flit.land, 'out'], [13, { ...blend(dash.through, stride[0]!, 0.6), spin: 360 }]]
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
export const sweepOf = (aim: Aim, step: number, turn: number, blade: Blade, grown = false): { track: Track; from: number; to: number } | null => {
  if (grown) return ascendedSweeps(aim, step, turn)
  if (aim === 'side') {
    if (step > 2) {
      const { from, to } = airSlashes[step - 3]!
      return { track: airOf(step - 3, blade), from: from - 1, to: to - 0.5 }
    }
    const { from, to } = slashes[step]!
    return { track: cuts[step]!, from: step === 2 ? from + 0.6 : from - 1, to: to + 0.5 }
  }
  if (aim === 'up' && step === 1) return { track: heaves[turn % 2]!, from: launch.from - 1, to: launch.from + 4.4 }
  if (aim === 'up') return { track: upTrack, from: 4.2, to: aimedSlashes.up.from + 7 }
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
  /** Which slash upwards this is, since they take turns. */
  turn: number
  /** Counts up whenever the player starts something, even the same thing again. */
  round: number
  clock: number
  /** Whether anyone is left to fight. */
  tense: boolean
  /** How far up a charged attack is aimed, in degrees. */
  aims: number
}
/** What the mover keeps track of by itself. */
interface Going {
  /** Seconds since anything happened, and how much of a second jump's roll is done. */
  since: number
  rolled: number
  /** Where in a stride the legs are, 0 to 8. */
  steps: number
  /** 1 right after a fight move, 0 a while later. */
  armed: number
  /** How much of a charged attack has been gathered, evenly. */
  gathered: number
  /** How far up or down it points, evenly, and whether it went that way at all. */
  up: number
  steep: boolean
}

/** How the sword is carried on the run between two blows: low and ahead, ready for the next one. */
const carry = (pose: Pose, sway: number): Pose => ({ ...pose, lean: pose.lean - 3, arm: [10 + sway * 7, 44 + sway * 9], off: [-24 - sway * 16, 34 - sway * 14], blade: 42 + sway * 6, nod: pose.nod + 3 })

const running = (p: Player, { steps, armed }: Going): Pose => {
  const at = Math.floor(steps)
  const pose = blend(stride[at]!, stride[(at + 1) % 8]!, steps % 1)
  if (p.sprint) return { ...pose, ...sprinting }
  return blend(pose, carry(pose, Math.sin((steps / 8) * Math.PI * 2)), ease(armed))
}

/** Puts running legs under a body that is busy with something else. */
const carried = (pose: Pose, p: Player, going: Going): Pose => {
  const speed = ease(share(Math.abs(p.vx), 0.9, 4.2)) * (p.vx * p.face > 0 ? 1 : 0.6)
  if (speed <= 0 || p.y > 0) return pose
  const { front, back, lift } = running(p, going)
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

/** The tick of a flurry's own track. Its point is out ahead for as long as the dash before it goes on. */
export const flurryAt = (p: Pick<Player, 'began' | 'lunge'>, t: number) => (p.began === 0 || p.lunge > 0 ? Math.min(t, DRAW.off - 1) : Math.max(0, t - p.began) + DRAW.off)

/** How high in the air the hips are when nothing else says so. */
const HIGH = 48
/** How far up a direction points, in degrees, or down below 0. */
export const steepness = (x: number, y: number) => (Math.atan2(y, Math.abs(x)) * 180) / Math.PI
/** The body as a thrust of the flurry lands, for the stroke it leaves. */
export const thrusting = (n: number, up: number, flies: boolean) => bearing(flies || up !== 0 ? afloat(stabbing(n), HIGH) : stabbing(n), up)

/** On the way of a charged attack, and out of it again: falling, or with the knees taking the landing. */
const heading = (p: Player, pose: Pose, up: number, after: number): Pose => {
  const flies = p.y > 0 || p.travel > 0
  const on = bearing(pose, up)
  if (flies) return after < 0 ? on : blend(on, blend(fall, float, share(p.vy, -7, 3)), ease(share(after, 9, 20)))
  const low = { ...kneel, arm: on.arm, off: on.off, both: on.both, blade: on.blade, spin: on.spin }
  return blend(blend(on, low, share(after, -1, 3)), ready, ease(share(after, 9, 20)))
}

const aim = (moment: Moment, going: Going): Pose => {
  const { p, run, kit, t, turn, clock, tense } = moment
  const { since, rolled } = going
  if (p.state === 'charge' || p.state === 'draw') {
    const { style } = chargeOf(run.blade, slashLevel(run.grade), run.evo)
    const after = p.travel > 0 || p.t < p.step ? -1 : t - p.step
    const pose = p.state === 'charge' ? gathering(style, going.gathered, clock) : letGo(style, style === 'flurry' ? flurryAt(p, t) : t, after)
    if (run.evo === 3) return p.state === 'charge' ? eyeing(coiled(pose, going.gathered, clock), going.up, 0) : rending(t, after, going.up)
    if (p.state === 'draw') return going.steep ? heading(p, afloat(pose, HIGH), going.up, after) : aloft(p) ? afloat(pose, HIGH) : pose
    const eyed = eyeing(pose, going.up, style === 'flurry' ? 1 : pose.out)
    return aloft(p) ? afloat(eyed, HIGH) : carried(eyed, p, going)
  }
  if (run.evo === 3) return hovering(moment, rolled)
  switch (p.state) {
    case 'free': {
      if (aloft(p)) {
        const pose = p.vy > 3 ? blend(float, rise, share(p.vy, 3, 10)) : blend(fall, float, share(p.vy, -7, 3))
        // Over once for the second jump
        return rolled < 1 ? { ...blend(tuck, pose, share(rolled, 0.62, 1)), flip: 360 * (1 - (1 - rolled) ** 1.7) } : pose
      }
      const speed = Math.abs(p.vx)
      // Still going the other way
      if (p.vx * p.face < -1.4) return blend(running(p, going), skid, share(speed, 1.4, 3))
      const still = wait(clock, tense, since)
      return speed < 0.3 ? still : blend(still, running(p, going), ease(share(speed, 0.3, 3.6)))
    }
    case 'slash':
      return carried(along(cuts[p.step]!, t), p, going)
    case 'air':
      return along(airOf(p.step, run.blade), t)
    case 'up':
      return p.step === 1 && !aloft(p) ? carried(along(heaves[turn % 2]!, t), p, going) : along(p.step === 1 ? heaves[turn % 2]! : upTrack, t)
    case 'sweep':
      return along(sweepTrack, t)
    case 'cast': {
      const slot = p.step as Slot
      const { windup, lasts } = castTimes(run, kit, slot)
      const pose = along(castTrack(run.blade, slot, run.realms, windup, lasts), t)
      return aloft(p) ? { ...pose, air: 1, hip: Math.max(pose.hip, 45) } : carried(pose, p, going)
    }
    case 'dash':
      return along(run.blade === 'koyoi' ? flitTrack : dashTrack, t)
    case 'dead':
      return along(beatenTrack, t)
    case 'plunge':
      return along(slamTrack, t)
    case 'crouch':
      return { ...crouch, lean: crouch.lean + 2 * Math.sin(clock * 2.6), arm: [crouch.arm[0], crouch.arm[1] + 3 * Math.sin(clock * 2.6)] }
    case 'slide':
      return along(slideTrack, t)
    case 'block':
      return carried(along(p.step === 1 ? blockTrack : [[0, block.hold]], t), p, going)
    case 'hurt':
    default:
      return along(hurtTrack, t)
  }
}

/** Seconds over which whatever was going on before fades into each state. */
const settles: Partial<Record<Player['state'], number>> = { free: 0.26, slash: 0.1, air: 0.11, up: 0.09, sweep: 0.11, plunge: 0.11, dash: 0.1, block: 0.11, hurt: 0.06, dead: 0.1, cast: 0.15, crouch: 0.18, slide: 0.12, charge: 0.24, draw: 0.01, sever: 0.04 }

/** How much of a charged attack there is, 0 to 1. */
export const full = ({ p, run }: Pick<Moment, 'p' | 'run'>) => Math.min(1, p.charge / chargeOf(run.blade, slashLevel(run.grade), run.evo).ticks)

/** How quickly the pace of a slash is taken up. */
const PACED = 16
/** Units between two full strides at a walk. They get longer with speed, or the legs would only blur. */
const STRIDE = 186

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
  let round = -1
  /** The ticks shown of what is being done, and how fast they go by. */
  let at = 0
  let pace = 60
  let real = 0
  let steps = 0
  let armed = 0
  let gathered = 0
  let bears = 0
  let steep = false
  /** Haste makes ticks pass in ones and twos. The body goes at their even pace. */
  const paced = ({ p, t, round: now }: Moment, dt: number) => {
    const swinging = p.state === 'slash' || p.state === 'air' || p.state === 'up' || p.state === 'sweep'
    if (!swinging || now !== round || t < real || dt <= 0) {
      if (!swinging) pace = 60
      ;[round, at, real] = [now, t, t]
      return t
    }
    pace += ((t - real) / dt - pace) * (1 - Math.exp(-dt * PACED))
    real = t
    at += pace * dt
    at += (t - at) * (1 - Math.exp(-dt * PACED * 2))
    return at
  }
  return (moment: Moment, dt: number, smooth: boolean): { pose: Pose; cloth?: Cloth } => {
    const { p } = moment
    if (!smooth) return { pose: aim(moment, { since: 0, rolled: 1, steps: 0, armed: 0, gathered: full(moment), up: moment.aims, steep: moment.aims !== 0 }) }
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

    // Strides follow the ground that passes, whichever way the player turns
    const quick = Math.abs(p.vx)
    steps = (((steps + ((p.vx * p.face * 60 * dt) / STRIDE) * 8 * (quick > 4.5 ? 4.5 / (quick * 0.55 + 2.025) : 1)) % 8) + 8) % 8
    armed = ['free', 'dash', 'slide', 'crouch'].includes(p.state) ? Math.max(0, armed - dt / 1.5) : 1
    const t = paced(moment, dt)
    // A hit knocks some of it loose again, but not in one frame
    gathered = p.state !== 'charge' ? 0 : full(moment) === 1 && gathered > 0.96 ? 1 : gathered + (full(moment) - gathered) * (1 - Math.exp(-dt * 16))
    // Gets there at once when it is let go, and turns smoothly otherwise
    if (p.state !== 'draw') steep = false
    else if (moment.aims !== 0) steep = true
    bears = p.state === 'charge' || p.state === 'draw' ? bears + (moment.aims - bears) * (1 - Math.exp(-dt * (p.state === 'draw' ? 45 : 14))) : 0
    // The faster the blows, the sooner each has to have taken over from the last
    const hurried = Math.max(0.6, Math.min(1, 60 / pace))
    const busy = p.state === 'free' && !up && quick > 1
    let pose = body.follow(aim({ ...moment, t }, { since, rolled, steps, armed: Math.min(1, armed * 2), gathered, up: bears, steep }), `${moment.round}${up}${p.sprint}${moment.tense}${rolled < 1}`, (settles[p.state] ?? 0.12) * (p.state === 'free' && up ? 0.7 : 1) * hurried, dt, busy ? 1.7 : 1.15)
    // Leans into speeding up and away from slowing down
    push += ((dt > 0 ? (p.vx - speed) * p.face : 0) - push) * (1 - Math.exp(-dt * 9))
    speed = p.vx
    const lean = p.state === 'free' && !up && moment.run.evo < 3 ? Math.max(-9, Math.min(12, push * 26)) : 0
    const hovers = moment.run.evo === 3
    if (landed < 1 && !up && !hovers && p.state !== 'dead') {
      const give = Math.sin(Math.min(1, landed * 1.35 + 0.16) * Math.PI) * (0.35 + 0.65 * weight)
      const low = weight > 0.95 && p.state === 'free' ? kneel : crouched
      const down = blend(pose, { ...low, arm: pose.arm, off: pose.off, blade: pose.blade, both: pose.both, spin: pose.spin }, p.state === 'free' ? 0.8 : 0.35)
      pose = blend(pose, down, Math.max(0, give))
    }
    if (lean) pose = { ...pose, lean: pose.lean + lean }
    return { pose, cloth: body.dress(pose, dt, [-p.vx * p.face * 60, p.vy * 42]) }
  }
}
