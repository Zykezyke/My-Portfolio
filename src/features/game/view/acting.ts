import type { Foe } from '../sim/types'
import { clamp } from '../../../powers/kit'
import { RECOVERS } from '../rules/juggle'
import { bossAct, bossGuard, bossIdle, bossRise, bossWalk, restsFor } from './bossMoves'
import type { Pose } from './figure'
import { claiming } from '../sim/combat'
import { claimTrack, downTrack, hurtTrack, upTrack, type Manner } from './foeMoves'
import { along } from './tracks'

/* Which part of which move an enemy shows, from what it is doing in the fight. */

export type Part = 'idle' | 'walk' | 'hurt' | 'down' | 'up' | 'rise' | `${'wind' | 'hit' | 'rest'}${number}`
/** A part of a move and how far through it, 0 to 1. */
export interface Act {
  part: Part
  k: number
}

/** World units covered in one round of its walk. */
const PACE = { walks: 120, runs: 186 }
/** Ticks for getting hit and for falling. */
const HURT = 20
export const FALL = 30

/** Where an enemy is drawn, how fast that moves (units a second), and whether its legs do. */
export interface Stance {
  x: number
  speed: number
  walks: boolean
}
/** Units it may be off its place while it walks. */
const SLACK = 5

/**
 * In a tight group everyone keeps stepping up and being pushed back, by a few units many times a second.
 * So a walking enemy is only drawn elsewhere once it has really gone somewhere, and is exactly in place for all else.
 */
export const steady = (stance: Stance, x: number, walking: boolean, dt: number) => {
  if (dt <= 0) return
  const was = stance.x
  const off = was - x
  // Too far to be anything but a leap to another place
  if (Math.abs(off) > 60) Object.assign(stance, { x, speed: 0 })
  else {
    stance.x = x + (walking ? clamp(off, -SLACK, SLACK) : clamp(off, -SLACK, SLACK) * Math.exp(-dt * 18))
    stance.speed += ((stance.x - was) / dt - stance.speed) * (1 - Math.exp(-dt * 14))
  }
  stance.walks = Math.abs(stance.speed) > (stance.walks ? 14 : 30)
}

interface Now {
  /** Ticks in its state, with the part of the next one that has passed. */
  t: number
  /** How long this wind-up takes, and getting back up. */
  windup: number
  rises: number
  x: number
  clock: number
  runs: boolean
  walks: boolean
}

const round = (v: number) => ((v % 1) + 1) % 1

export const actingOf = (foe: Foe, { t, windup, rises, x, clock, runs, walks }: Now): Act => {
  const move = foe.moves[foe.move]
  const waits: Act = { part: 'idle', k: round(clock / restsFor(foe.id) + foe.key * 0.37) }
  const pace = (at: number) => round((at * foe.face) / (runs ? PACE.runs : PACE.walks) / foe.type.size)
  if (foe.status.stunned > 0 && foe.state !== 'dead' && foe.state !== 'aloft' && foe.state !== 'land') return { part: 'hurt', k: 0.35 }
  switch (foe.state) {
    // Thrown back in the air, and struck again with each blow
    case 'aloft':
      return { part: 'hurt', k: 0.2 + 0.25 * Math.min(1, t / HURT) }
    // Flat on the ground for a moment, but a boss comes down on one knee
    case 'land':
      return foe.boss ? { part: 'rise', k: 0.55 + 0.45 * clamp(t / RECOVERS) } : { part: 'up', k: clamp(t / RECOVERS) }
    case 'rise':
      return { part: 'rise', k: clamp(t / rises) }
    case 'windup':
      return { part: `wind${foe.move}`, k: clamp(t / windup) }
    case 'strike':
      return { part: `hit${foe.move}`, k: clamp(t / Math.max(1, move!.active)) }
    case 'recover':
      return { part: `rest${foe.move}`, k: clamp(t / Math.max(1, move!.recover)) }
    case 'flinch':
      return { part: 'hurt', k: clamp(t / HURT) }
    case 'dead':
      return { part: 'down', k: clamp(t / FALL) }
    default:
      return walks ? { part: 'walk', k: pace(x) } : waits
  }
}

/** The same, worked out exactly: for bosses, who are drawn afresh for every frame. */
export const actPose = ({ part, k }: Act, foe: Foe, manner: Manner, runs: boolean, turn: number): Pose => {
  switch (part) {
    case 'idle':
      return bossIdle(foe.id, manner, k)
    case 'walk':
      return bossWalk(foe.id, manner, k, runs)
    case 'hurt':
      return along(hurtTrack(manner), k)
    case 'down':
      return along(downTrack, k)
    case 'up':
      return along(upTrack(manner), k)
    case 'rise':
      return along(claiming(foe) ? claimTrack : bossRise(foe.id, manner), k)
  }
  const [, name, at] = /^(\w+?)(\d+)$/.exec(part)!
  const act = foe.moves[Number(at)] && bossAct(foe.id, manner, foe.moves, Number(at), turn)
  return act ? along(act[name as 'wind' | 'hit' | 'rest'], k) : bossGuard(foe.id, manner)
}

/** Seconds over which a boss lets go of what it did before. The blow itself always starts at once. */
export const settling = (part: Part) => (part.startsWith('hit') ? 0.04 : part.startsWith('wind') ? 0.16 : part === 'hurt' || part === 'down' ? 0.06 : 0.22)
