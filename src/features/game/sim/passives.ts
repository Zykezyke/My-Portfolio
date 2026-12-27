import { PER_BOSS, comboLife, PER_KILL, gardens, GROWN, poolStrength, DEVOURS, WEARS } from '../rules/pool.ts'
import { blackFire, heal, kindle, united, paired, imbued, absorb, addShot, afflict, card, emit, has, hurtFoe, living, realm, shock, small, touches, varied } from './combat.ts'
import { UNITED } from '../rules/realms.ts'
import type { Foe, World } from './types.ts'

/* What each blade does all by itself. The words for it are in rules/blades.ts. */

/** Goldfish a technique leaves for the next slashes, and what each does. */
const WAKE = 2
const FISH = 9
/** Ticks the ink of a goldfish slows whoever it swims through. */
export const INKED = 150
/** What the feather that Tobimune's tailwind sends off a slash does. */
const FEATHER = 8
/** Ticks a dash keeps pushing for, counting the dash itself. */
const WIND = 72
const SOAKED = 240

/** Enten: a technique leaves goldfish behind. Tobimune: the tailwind carries a feather off each slash. */
export const techniqueUsed = (w: World) => {
  if (w.run.blade === 'enten') w.player.wake = WAKE
}
export const slashed = (w: World) => {
  const p = w.player
  if (w.run.blade === 'tobimune' && p.wind > 0) addShot(w, { kind: 'wave', mine: true, x: p.x + p.face * 40, y: p.y + 48, vx: p.face * 14, w: 20, h: 34, damage: FEATHER, life: 26, pierce: true, stage: 1 })
  if (p.wake === 0) return
  p.wake--
  addShot(w, { kind: 'fish', mine: true, x: p.x + p.face * 40, y: p.y + 48, vx: p.face * 12, w: 24, h: 36, damage: FISH, life: 36, pierce: true })
}

/** Kuregumo: the heavy slash brings rain. */
export const soaking = (w: World, foe: Foe) => {
  if (w.run.blade === 'kuregumo') afflict(foe, 'soaked', SOAKED)
}

/** Everything a dash sets off, by itself or as part of a technique that carries the player across. Those give the place they
    set out `from`, since they are too quick to touch anyone on the way. */
export const dashed = (w: World, from?: { x: number; y: number }) => {
  const p = w.player
  // Tobimune: the wind behind it
  if (w.run.blade === 'tobimune') p.wind = WIND
  const { x, y } = from ?? p
  if (has(w, 'long-shadow')) addShot(w, { kind: 'wave', mine: true, x, y: y + 48, vx: p.face * 2, w: 60, h: 46, damage: card(w, 'long-shadow'), wait: 20, life: 12, pierce: true, from: null })
  if (from && has(w, 'ghost-step'))
    for (const foe of living(w)) if (touches(foe, (from.x + p.x) / 2, (from.y + p.y) / 2 + 45, Math.abs(p.x - from.x) / 2 + 26, Math.abs(p.y - from.y) / 2 + 45)) hurtFoe(w, foe, { damage: card(w, 'ghost-step'), push: p.face * 2 })
  shock(w)
}

/** What the crows and the phoenix add to a full charge. */
const HUNT = 60
const BLAZE = { damage: 55, reach: 260, heals: 0.03 } as const
/** After a full charge has gone through everyone. */
export const charged = (w: World) => {
  const p = w.player
  if (w.run.blade !== 'tobimune') return
  if (p.hunt > 0) {
    w.from = 0
    emit(w, { type: 'burst', kind: 'flutter', x: p.x, y: p.y + 45, face: p.face, r: 900 })
    for (const foe of living(w)) hurtFoe(w, foe, { damage: HUNT, push: 0, lift: 3 })
  }
  if (p.flames > 0 && realm(w, 'tobimune', 2)) {
    w.from = 2
    emit(w, { type: 'burst', kind: 'blaze', x: p.x, y: p.y, face: p.face, r: BLAZE.reach })
    for (const foe of living(w))
      if (touches(foe, p.x, p.y + 45, BLAZE.reach, 120)) {
        hurtFoe(w, foe, { damage: BLAZE.damage, lift: 4 })
        kindle(w, foe, 180)
      }
    heal(w, w.stats.maxHp * BLAZE.heals)
  }
  w.from = null
}

/** How many times harder Kuregumo hits bosses, who wear down slowly and never freeze for long. */
const STORMS = 1.12
/** How many times harder the blade's passive makes a hit. */
export const strength = (w: World, foe: Foe, slash: boolean) => {
  const p = w.player
  switch (w.run.blade) {
    case 'tobimune':
      return slash && p.wind > 0 ? 1.4 : 1
    case 'magatsumi':
      return poolStrength(w.run.pool) * (w.run.evo === 3 ? GROWN.strength * (1 + GROWN.awakened * w.run.realms.length) : 1)
    case 'kuregumo':
      return foe.boss ? STORMS : 1
    case 'koyoi':
      return 1 + 0.3 * (1 - w.run.hp / w.stats.maxHp)
    case 'kumeyuri':
      return foe.status.drunk > 0 ? (living(w).length === 1 ? 1.4 : 1.2) : 1
    default:
      return 1
  }
}

/** Magatsumi: the open garden takes the life of whoever falls. A longer combo makes it worth more. */
const harvest = (w: World, foe: Foe) => {
  const { run } = w
  const more = (1 + card(w, 'overflow') + 0.12 * small(w, 'gauge') + paired(w, 2)) * (realm(w, 'magatsumi', 2) ? DEVOURS[run.evo].life : varied(w, 'magatsumi', 2) ? WEARS[run.evo].life : 1) * (run.skills[2] >= 3 ? 1.2 : 1)
  emit(w, { type: 'burst', kind: 'life', x: foe.x, y: foe.y + 45, face: 1, r: foe.boss ? 2 : 1, toX: w.player.x, toY: w.player.y + 45 })
  absorb(w, (foe.boss ? PER_BOSS : PER_KILL) * gardens[run.evo].life * comboLife(w.combo) * (1 + card(w, 'encore')) * more)
}

/** Ticks by which a fall prolongs Torn Scales, up to where it started, and by which one brings Hunting Flock closer. */
const TORN = { more: 30, most: 360 } as const
const HUNTED = 120
/** What some True Realms gain from an enemy that falls. */
const spoils = (w: World) => {
  const p = w.player
  if (p.cloak > 0 && varied(w, 'enten', 2)) p.cloak = Math.max(p.cloak, Math.min(TORN.most, p.cloak + TORN.more))
  if (w.from === 0 && varied(w, 'tobimune', 0)) p.cooldowns[0] = Math.max(0, p.cooldowns[0] - HUNTED)
  if (blackFire(w)) p.spared++
  if (w.from === 0 && imbued(w, 'koyoi') && varied(w, 'koyoi', 0)) heal(w, w.stats.maxHp * 0.03 * (united(w) ? UNITED.share : 1))
}

/** After an enemy falls. */
export const fallen = (w: World, foe: Foe) => {
  if (w.run.blade === 'magatsumi' && w.run.open && !foe.type.still) harvest(w, foe)
  spoils(w)
  if (w.run.blade !== 'kumeyuri' || foe.status.drunk === 0) return
  const near = living(w).filter((other) => other.state !== 'arrive').sort((a, b) => Math.abs(a.x - foe.x) - Math.abs(b.x - foe.x))
  for (const other of near.slice(0, 2)) afflict(other, 'drunk', 240)
}
