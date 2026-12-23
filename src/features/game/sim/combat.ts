import type { TechniqueCardId } from '../rules/cards.ts'
import { STAGE } from '../rules/levels.ts'
import type { Foe, GameEvent, Shot, Status, World, Zone } from './types.ts'

export const COMBO_TICKS = 150
export const PLAYER_TALL = 88

export const has = (w: World, id: TechniqueCardId) => w.run.techniques.includes(id)
export const emit = (w: World, event: GameEvent) => void w.events.push(event)
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** The sides of the stretch being fought over. The right one moves on once it is clear. */
export const bounds = (w: World) => ({ left: w.stretch * STAGE, right: (w.stretch + (w.phase === 'open' ? 2 : 1)) * STAGE })

export const tall = (foe: Foe) => 90 * foe.type.size
export const wide = (foe: Foe) => 20 * foe.type.size
export const alive = (foe: Foe) => foe.state !== 'dead'
export const living = (w: World) => w.foes.filter(alive)

export const touches = (foe: Foe, x: number, y: number, halfW: number, halfH: number) =>
  Math.abs(foe.x - x) <= halfW + wide(foe) && foe.y <= y + halfH && foe.y + tall(foe) >= y - halfH

export const heal = (w: World, amount: number) => {
  const before = w.run.hp
  w.run.hp = Math.min(w.stats.maxHp, before + amount)
  if (w.run.hp - before >= 1) emit(w, { type: 'heal', x: w.player.x, y: w.player.y + PLAYER_TALL })
}

export const afflict = (foe: Foe, status: Status, ticks: number) => {
  // Bosses shake things off sooner
  const kept = foe.boss && status !== 'marked' && status !== 'soaked' ? ticks * 0.3 : ticks
  foe.status[status] = Math.max(foe.status[status], Math.round(kept))
}

export interface Hit {
  damage: number
  /** Which way it pushes, and how hard. */
  push?: number
  lift?: number
  /** A plain slash, which cards can add to. */
  slash?: boolean
  /** Damage that shouldn't flinch, count towards the combo or trigger anything. */
  quiet?: boolean
  /** Hit by another foe, so it earns no gauge. */
  stray?: boolean
}

const beat = (w: World, foe: Foe) => {
  foe.state = 'dead'
  foe.t = 0
  w.run.beaten++
  w.run.score += Math.round(foe.type.points * (1 + w.run.level * 0.05) * (1 + Math.min(w.combo, 50) * 0.02))
  emit(w, { type: 'beaten', x: foe.x, y: foe.y + tall(foe) / 2, key: foe.key, big: foe.boss })
  if (has(w, 'quick-sheath')) w.player.cooldowns = w.player.cooldowns.map((c) => Math.max(0, c - 30)) as [number, number]
  heal(w, w.stats.maxHp * (w.stats.mend - 0.14) * 0.12)
  if (foe.traits.includes('cinder'))
    addShot(w, { kind: 'drop', mine: false, x: foe.x, y: 24, w: 74, h: 54, damage: 10 * foe.strength, wait: 46, life: 5, pierce: true })
  // Whatever a boss called in leaves with it
  if (foe.boss) {
    w.hold = 16
    w.shots = w.shots.filter((shot) => shot.mine)
    for (const other of living(w)) beat(w, other)
  }
}

export const hurtFoe = (w: World, foe: Foe, { damage, push = 0, lift = 0, slash = false, quiet = false, stray = false }: Hit) => {
  if (!alive(foe) || foe.state === 'arrive') return false
  const at = { x: foe.x, y: foe.y + tall(foe) * 0.6 }
  if (foe.ward > 0 && !quiet) {
    foe.ward--
    emit(w, { type: 'ward', ...at, key: foe.key })
    return true
  }
  const p = w.player
  let power = damage * w.stats.damage * w.kit.damage
  if (stray) power = damage
  else {
    if (p.cloak > 0) power *= 1.4
    if (p.pollen > 0) power *= 1.2
    if (has(w, 'last-stand') && w.run.hp < w.stats.maxHp * 0.3) power *= 1.4
    if (slash && has(w, 'opening-cut') && foe.state === 'windup') power *= 1.6
  }
  if (foe.status.marked > 0) power *= 1.35
  const amount = Math.max(1, Math.round(power))
  foe.hp -= amount
  emit(w, { type: 'hit', ...at, amount, strong: !quiet && damage >= 18, key: foe.key })

  if (!quiet && !stray) {
    w.combo++
    w.comboT = COMBO_TICKS
    w.run.bestCombo = Math.max(w.run.bestCombo, w.combo)
    w.run.score += 5
    p.gauge = Math.min(100, p.gauge + (slash ? 3.4 : 1.4) * (has(w, 'overflow') ? 1.35 : 1))
    if (has(w, 'red-thread') && w.combo % 10 === 0) heal(w, w.stats.maxHp * 0.03)
    if (has(w, 'steam-burst') && foe.status.burning > 0 && (foe.status.slowed > 0 || foe.status.frozen > 0)) {
      foe.status.burning = foe.status.slowed = foe.status.frozen = 0
      emit(w, { type: 'burst', kind: 'steam', ...at, face: 1, r: 120 })
      for (const near of living(w)) if (touches(near, foe.x, foe.y + 40, 120, 90)) hurtFoe(w, near, { damage: 16, quiet: true })
    }
    if (slash) {
      if (has(w, 'ember-edge')) afflict(foe, 'burning', 180)
      if (has(w, 'frost-edge')) afflict(foe, 'slowed', 120)
      if (has(w, 'fifth-spark') && ++p.sparks % 5 === 0) {
        const near = living(w).filter((other) => other !== foe && Math.abs(other.x - foe.x) < 360)[0]
        if (near) {
          emit(w, { type: 'burst', kind: 'spark', ...at, face: 1, r: 10, toX: near.x, toY: near.y + tall(near) * 0.6 })
          hurtFoe(w, near, { damage: 12, quiet: true })
        }
      }
    }
  }
  if (foe.hp <= 0) {
    beat(w, foe)
    return true
  }
  if (quiet) return true
  const heavy = slash && has(w, 'heavy-hand') ? 1.5 : 1
  foe.shaken += amount * heavy
  if (foe.shaken >= foe.type.poise) {
    foe.shaken = 0
    foe.state = 'flinch'
    foe.t = 0
    foe.vx = (push * heavy) / foe.type.size
    foe.vy = lift / foe.type.size
    if (foe.y === 0 && foe.vy > 0) foe.y = 0.1
    if (foe.perch !== null) foe.perch = null
  } else if (foe.state !== 'strike') foe.vx += (push * 0.12) / foe.type.size
  return true
}

/** Hits the player, unless something stops it. Returns whether it was dealt with at all. */
export const hurtPlayer = (w: World, damage: number, fromX: number) => {
  const p = w.player
  if (p.state === 'dead' || w.phase !== 'fight') return false
  if (p.guard > 0) {
    p.absorbed += damage
    emit(w, { type: 'block', x: p.x + p.face * 26, y: p.y + 54 })
    return true
  }
  if (p.safe > 0) return false
  const sheltered = w.zones.some((zone) => zone.kind === 'lily' && Math.abs(zone.x - p.x) < zone.w)
  const amount = Math.max(1, Math.round(damage * w.stats.taken * (sheltered ? 0.65 : 1)))
  w.run.hp = Math.max(0, w.run.hp - amount)
  w.tookDamage = true
  w.combo = 0
  p.gauge = Math.min(100, p.gauge + 5)
  p.safe = 50
  p.state = w.run.hp > 0 ? 'hurt' : 'dead'
  p.t = 0
  p.echo = 0
  p.vx = (p.x < fromX ? -1 : 1) * 5
  p.vy = 5
  if (p.y === 0) p.y = 0.1
  w.hold = Math.max(w.hold, 5)
  emit(w, { type: 'hurt', x: p.x, y: p.y + 50, amount })
  if (has(w, 'thorn-guard') && w.run.hp > 0) {
    emit(w, { type: 'burst', kind: 'thorn', x: p.x, y: p.y + 45, face: p.face, r: 130 })
    for (const foe of living(w)) if (touches(foe, p.x, p.y + 45, 130, 90)) hurtFoe(w, foe, { damage: 16, push: Math.sign(foe.x - p.x) * 8, lift: 4 })
  }
  return true
}

export const addShot = (w: World, shot: Partial<Shot> & Pick<Shot, 'kind' | 'mine' | 'x' | 'y' | 'damage'>) =>
  void w.shots.push({ key: w.nextKey++, vx: 0, vy: 0, w: 14, h: 14, gravity: 0, life: 200, wait: 0, pierce: false, struck: [], ...shot })

export const addZone = (w: World, zone: Omit<Zone, 'key' | 't'>) => void w.zones.push({ key: w.nextKey++, t: 0, ...zone })
