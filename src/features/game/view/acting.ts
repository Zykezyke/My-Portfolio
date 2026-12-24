import type { Foe } from '../sim/types'
import { clamp } from '../../../powers/kit'
import type { Entrance } from './entrances'
import type { Pose } from './figure'
import { actOf, downTrack, guardOf, hurtTrack, idlePose, riseTrack, walkPose, type Manner } from './foeMoves'
import { along } from './tracks'

/* Which part of which move an enemy shows, from what it is doing in the fight. */

export type Part = 'idle' | 'walk' | 'hurt' | 'down' | 'rise' | `${'wind' | 'hit' | 'rest'}${number}`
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

interface Now {
  /** Ticks in its state, with the part of the next one that has passed. */
  t: number
  /** How long this wind-up takes, and getting back up. */
  windup: number
  rises: number
  x: number
  clock: number
  runs: boolean
  coming: Entrance | null
}

const round = (v: number) => ((v % 1) + 1) % 1

export const actingOf = (foe: Foe, { t, windup, rises, x, clock, runs, coming }: Now): Act => {
  const move = foe.moves[foe.move]
  const waits: Act = { part: 'idle', k: round(clock / 2.2 + foe.key * 0.37) }
  const pace = (at: number) => round((at * foe.face) / (runs ? PACE.runs : PACE.walks) / foe.type.size)
  if (coming) {
    const cut = foe.moves.findIndex(({ kind }) => kind === 'rush' || kind === 'cut')
    if (coming.strip === 'walk') return { part: 'walk', k: pace(x) }
    if (coming.strip === 'windup') return { part: `wind${Math.max(0, cut)}`, k: 0.6 }
    if (coming.strip === 'strike') return { part: `hit${Math.max(0, cut)}`, k: 0.5 }
    return waits
  }
  if (foe.status.stunned > 0 && foe.state !== 'dead') return { part: 'hurt', k: 0.35 }
  switch (foe.state) {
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
      return Math.abs(foe.vx) > 0.2 ? { part: 'walk', k: pace(x) } : waits
  }
}

/** The same, worked out exactly: for bosses, who are drawn afresh for every frame. */
export const actPose = ({ part, k }: Act, foe: Foe, manner: Manner, runs: boolean): Pose => {
  switch (part) {
    case 'idle':
      return idlePose(manner, k)
    case 'walk':
      return walkPose(manner, k, runs)
    case 'hurt':
      return along(hurtTrack(manner), k)
    case 'down':
      return along(downTrack, k)
    case 'rise':
      return along(riseTrack(manner), k)
  }
  const [, name, at] = /^(\w+?)(\d+)$/.exec(part)!
  const act = foe.moves[Number(at)] && actOf(manner, foe.moves, Number(at))
  return act ? along(act[name as 'wind' | 'hit' | 'rest'], k) : guardOf(manner)
}

/** Seconds over which a boss lets go of what it did before. The blow itself always starts at once. */
export const settling = (part: Part) => (part.startsWith('hit') ? 0.04 : part.startsWith('wind') ? 0.16 : part === 'hurt' || part === 'down' ? 0.06 : 0.22)
