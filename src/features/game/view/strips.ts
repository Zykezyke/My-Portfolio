import type { Move } from '../rules/foes'
import { createCloth, type Cloth, type Look, type Pose } from './figure'
import { actOf, downTrack, hurtTrack, idlePose, upTrack, walkPose, type Manner } from './foeMoves'
import { along } from './tracks'
import { flourish } from './moves'
import { stride } from './poses'
import { blend } from './figure'
import { slashes } from '../sim/player'

/* Ordinary enemies are drawn ahead of the fight, since many of them share the field: a strip of
   frames for each thing they do, with their hair and robes already swinging. */

export interface Dressed {
  pose: Pose
  cloth: Cloth
}

const copy = ({ hair, scarf, front, back }: Cloth): Cloth => {
  const one = <T extends Cloth['front']>({ points, link }: T) => ({ points: [...points], link })
  return { hair: hair && one(hair), scarf: scarf.map(one), front: one(front), back: one(back) }
}

/** `drift` is how fast the air streams past, and `laps` runs a loop until its cloth repeats too. */
const strip = (look: Look, at: (k: number) => Pose, count: number, seconds: number, { loops = false, drift = 0, laps = 1 } = {}): Dressed[] => {
  const cloth = createCloth(look)
  const span = loops ? count : count - 1
  const frames: Dressed[] = []
  // A moment to settle into the first pose
  for (let i = 0; i < 12; i++) cloth.step(at(0), 0.03, [drift, 0])
  for (let lap = 0; lap < laps; lap++)
    for (let i = 0; i < count; i++) {
      const pose = at(i / span)
      const worn = cloth.step(pose, seconds / span, [drift, 0])
      if (lap === laps - 1) frames.push({ pose, cloth: copy(worn) })
    }
  return frames
}

export const foeStrips = (look: Look, manner: Manner, moves: readonly Move[], runs: boolean): Record<string, Dressed[]> => {
  const strips: Record<string, Dressed[]> = {
    idle: strip(look, (k) => idlePose(manner, k), 8, 2.2, { loops: true, laps: 2 }),
    walk: strip(look, (k) => walkPose(manner, k, runs), 10, 0.7, { loops: true, laps: 3, drift: runs ? -230 : -110 }),
    hurt: strip(look, (k) => along(hurtTrack(manner), k), 4, 0.36, { drift: 160 }),
    down: strip(look, (k) => along(downTrack, k), 6, 0.6, { drift: 120 }),
    up: strip(look, (k) => along(upTrack(manner), k), 9, 0.5),
  }
  moves.forEach((move, i) => {
    const { wind, hit, rest } = actOf(manner, moves, i)
    const drift = move.kind === 'rush' ? -560 : 0
    strips[`wind${i}`] = strip(look, (k) => along(wind, k), 7, move.windup / 60)
    strips[`hit${i}`] = strip(look, (k) => along(hit, k), 5, Math.max(0.1, move.active / 60), { drift })
    strips[`rest${i}`] = strip(look, (k) => along(rest, k), 5, Math.max(0.2, move.recover / 60))
  })
  return strips
}

/** What Last Call's copies of the player need: running, and the three slashes, each as long as it takes until the next. */
export const copyStrips = (look: Look): Record<string, Dressed[]> => {
  const strips: Record<string, Dressed[]> = {
    run: strip(look, (k) => blend(stride[Math.floor(k * 8) % 8]!, stride[(Math.floor(k * 8) + 1) % 8]!, (k * 8) % 1), 8, 0.6, { loops: true, laps: 2, drift: -260 }),
  }
  let from = 0
  slashes.forEach(({ next }, i) => {
    const began = from
    strips[`cut${i}`] = strip(look, (k) => flourish(began + k * (next - 0.1)), 6, next / 60)
    from += next
  })
  return strips
}
