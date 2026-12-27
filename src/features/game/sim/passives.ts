import { PER_BOSS, comboLife, PER_KILL, gardens, GROWN, poolStrength, DEVOURS, WEARS } from '../rules/pool.ts'
import { blackFire, heal, kindle, united, paired, imbued, absorb, addShot, afflict, card, crossed, emit, has, hurtFoe, living, realm, shock, small, tall, touches, varied } from './combat.ts'
import { UNITED } from '../rules/realms.ts'
import type { Foe, Shot, World } from './types.ts'

/* What each blade does all by itself. The words for it are in rules/blades.ts. */

/** Goldfish a technique leaves for the next slashes, and what each does. */
const WAKE = 2
const FISH = 9
/** Ticks the ink of a goldfish slows whoever it swims through. */
export const INKED = 150
/** Tobimune's wings: the most feathers on them, how many hits grow one, and what each adds to the damage and the reach of a charged attack.
    From `lifts` feathers on they carry the player higher, and a full pair gathers strength faster.
    While the phoenix burns they are on fire, and each burns whoever is cut for more damage, and for so many ticks longer. */
export const QUILLS = { most: 6, hits: 2, power: 0.25, reach: 0.05, burns: 5, awakened: 8, lasts: 40, lifts: 3, jump: 1.12, gathers: 1.3 } as const
/** Long Shadow: ticks from the end of a dash until its cut strikes, and how far up and down that reaches from its line. */
export const SHADOW = { waits: 30, thick: 16 } as const
const SOAKED = 240

/** Enten: a technique leaves goldfish behind. Tobimune: it grows a feather, and any dash that is part of it grows its own. */
export const techniqueUsed = (w: World) => {
  if (w.run.blade === 'enten') w.player.wake = WAKE
  fledge(w, 1)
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

/** Tobimune: feathers grow, up to a full pair of wings. */
export const fledge = (w: World, count: number) => {
  if (w.run.blade === 'tobimune') w.player.quills = Math.min(QUILLS.most, w.player.quills + count)
}
/** A hit that counts towards the next feather. */
export const plucked = (w: World) => {
  const p = w.player
  if (w.run.blade !== 'tobimune' || p.quills === QUILLS.most || ++p.plucks < QUILLS.hits) return
  p.plucks = 0
  fledge(w, 1)
}
/** How much faster off the ground they make a jump: a quarter higher. */
export const lifted = (w: World) => (w.player.quills >= QUILLS.lifts ? QUILLS.jump : 1)
/** All feathers go into a charged attack. */
export const shed = (w: World) => {
  const p = w.player
  p.spent = p.quills
  p.quills = p.plucks = 0
}
/** What burning feathers do to whoever the charged attack that spent them cuts. */
export const singe = (w: World, foe: Foe) => {
  const p = w.player
  if (p.spent === 0 || p.flames === 0) return
  hurtFoe(w, foe, { damage: p.spent * (realm(w, 'tobimune', 2) ? QUILLS.awakened : QUILLS.burns), quiet: true })
  kindle(w, foe, 180 + p.spent * QUILLS.lasts)
}

/** Long Shadow: the cut that a dash leaves along its way grows for as long as the dash goes on, and only then starts to wait. */
export const stretch = (w: World) => {
  const { x } = w.player
  const shot = w.shots.findLast(({ kind }) => kind === 'shadow')
  if (!shot?.to || shot.wait < SHADOW.waits - 1) return
  shot.wait = SHADOW.waits
  shot.to.x = x
}
/** It strikes everyone on that line at once. */
export const slice = (w: World, shot: Shot) => {
  const { x, y, to, damage } = shot
  if (!to) return
  const face = to.x < x ? -1 : 1
  emit(w, { type: 'burst', kind: 'shadow', x, y, face, r: 0, toX: to.x, toY: to.y })
  const far = Math.sqrt((to.x - x) ** 2 + (to.y - y) ** 2) || 1
  for (const foe of living(w)) if (crossed(foe, shot, to, (to.y - y) / far, SHADOW.thick)) hurtFoe(w, foe, { damage, push: face * 2, lift: 2 })
}

/** Everything a dash sets off, by itself or as part of a technique that carries the player across. Those give the place they
    set out `from`, since they are too quick to touch anyone on the way. */
export const dashed = (w: World, from?: { x: number; y: number }) => {
  const p = w.player
  // The charged attack has just spent them
  if (p.state !== 'draw') fledge(w, 1)
  const { x, y } = from ?? p
  if (has(w, 'long-shadow')) {
    const high = p.state === 'slide' ? 26 : 48
    addShot(w, { kind: 'shadow', mine: true, x, y: y + high, to: { x: p.x, y: p.y + high }, damage: card(w, 'long-shadow'), wait: SHADOW.waits, life: 1, from: null })
  }
  if (from && has(w, 'ghost-step'))
    for (const foe of living(w)) if (touches(foe, (from.x + p.x) / 2, (from.y + p.y) / 2 + 45, Math.abs(p.x - from.x) / 2 + 26, Math.abs(p.y - from.y) / 2 + 45)) {
      emit(w, { type: 'burst', kind: 'ghost', x: foe.x, y: foe.y + tall(foe) / 2, face: p.face, r: 0 })
      hurtFoe(w, foe, { damage: card(w, 'ghost-step'), push: p.face * 2 })
    }
  shock(w)
}

/** Koyoi: how much harder it hits with no health left. A parry, or a dash through an attack, gives all of that for so many ticks whatever
    health is left, or until a hit hurts, and a share of full health back. `rests` keeps one attack from counting twice. */
export const BORROWS = { most: 0.35, lasts: 360, heals: 0.025, rests: 30 } as const
export const borrow = (w: World) => {
  const p = w.player
  if (w.run.blade !== 'koyoi' || p.borrowed > BORROWS.lasts - BORROWS.rests) return
  p.borrowed = BORROWS.lasts
  heal(w, w.stats.maxHp * BORROWS.heals)
  emit(w, { type: 'burst', kind: 'lily', x: p.x, y: p.y + 48, face: p.face, r: 70 })
}

/** What the phoenix adds to a full charge. */
const BLAZE = { damage: 55, reach: 260, heals: 0.03 } as const
/** After a full charge has gone through everyone. */
export const charged = (w: World) => {
  const p = w.player
  if (w.run.blade !== 'tobimune') return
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
const STORMS = 1.35
/** How many times harder the blade's passive makes a hit. */
export const strength = (w: World, foe: Foe, drawn: boolean) => {
  const p = w.player
  switch (w.run.blade) {
    case 'tobimune':
      return drawn ? 1 + QUILLS.power * p.spent : 1
    case 'magatsumi':
      return poolStrength(w.run.pool) * (w.run.evo === 3 ? GROWN.strength * (1 + (foe.boss ? GROWN.bosses : GROWN.awakened) * w.run.realms.length) : 1)
    case 'kuregumo':
      return foe.boss ? STORMS : 1
    case 'koyoi':
      return 1 + BORROWS.most * (w.player.borrowed > 0 ? 1 : 1 - w.run.hp / w.stats.maxHp)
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

/** Ticks by which a fall prolongs Torn Scales, up to where it started. */
const TORN = { more: 30, most: 360 } as const
/** What some True Realms gain from an enemy that falls. */
const spoils = (w: World) => {
  const p = w.player
  if (p.cloak > 0 && varied(w, 'enten', 2)) p.cloak = Math.max(p.cloak, Math.min(TORN.most, p.cloak + TORN.more))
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
