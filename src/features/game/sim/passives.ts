import { addShot, afflict, living } from './combat.ts'
import type { Foe, World } from './types.ts'

/* What each blade does all by itself. The words for it are in rules/blades.ts. */

/** Goldfish a technique leaves for the next slashes, and what each does. */
const WAKE = 2
const FISH = 9
/** Ticks a dash keeps pushing for, counting the dash itself. */
const WIND = 72
const SOAKED = 240
const MOST_SURVIVED = 10

/** Enten: a technique leaves goldfish behind. */
export const techniqueUsed = (w: World) => {
  if (w.run.blade === 'enten') w.player.wake = WAKE
}
export const slashed = (w: World) => {
  const p = w.player
  if (p.wake === 0) return
  p.wake--
  addShot(w, { kind: 'fish', mine: true, x: p.x + p.face * 40, y: p.y + 48, vx: p.face * 12, w: 24, h: 36, damage: FISH, life: 36, pierce: true })
}

/** Kuregumo: the heavy slash brings rain. */
export const soaking = (w: World, foe: Foe) => {
  if (w.run.blade === 'kuregumo') afflict(foe, 'soaked', SOAKED)
}

/** Tobimune: the wind behind a dash. */
export const dashed = (w: World) => {
  if (w.run.blade === 'tobimune') w.player.wind = WIND
}

/** How many times harder the blade's passive makes a hit. */
export const strength = (w: World, foe: Foe, slash: boolean) => {
  const p = w.player
  switch (w.run.blade) {
    case 'tobimune':
      return slash && p.wind > 0 ? 1.4 : 1
    case 'magatsumi':
      return 1 + Math.min(p.survived, MOST_SURVIVED) * 0.03
    case 'koyoi':
      return 1 + 0.3 * (1 - w.run.hp / w.stats.maxHp)
    case 'kumeyuri':
      return foe.status.drunk > 0 ? 1.15 : 1
    default:
      return 1
  }
}

/** After an enemy falls. */
export const fallen = (w: World, foe: Foe) => {
  if (w.run.blade === 'magatsumi') w.player.survived++
  if (w.run.blade !== 'kumeyuri' || foe.status.drunk === 0) return
  const near = living(w).filter((other) => other.state !== 'arrive').sort((a, b) => Math.abs(a.x - foe.x) - Math.abs(b.x - foe.x))
  for (const other of near.slice(0, 2)) afflict(other, 'drunk', 240)
}
