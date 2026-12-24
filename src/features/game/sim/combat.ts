import type { Blade } from '../../../content/sections.ts'
import type { TechniqueCardId } from '../rules/cards.ts'
import { STAGE } from '../rules/levels.ts'
import type { Slot } from '../rules/realms.ts'
import { fallen, soaking, strength } from './passives.ts'
import type { Foe, GameEvent, Shot, Status, World, Zone } from './types.ts'

export const COMBO_TICKS = 150
export const PLAYER_TALL = 88

export const has = (w: World, id: TechniqueCardId) => w.run.techniques.includes(id)
/** Whether this blade's technique has turned into its True Realm. */
export const realm = (w: World, blade: Blade, slot: Slot) => w.run.blade === blade && w.run.realms.includes(`${blade}-${slot}`)
/** Whether it has turned into the variant instead. */
export const varied = (w: World, blade: Blade, slot: Slot) => w.run.blade === blade && w.run.realms.includes(`${blade}-${slot}-b`)
/** The blade whose first True Realm is running through the sword right now. */
export const imbued = (w: World, blade: Blade) => w.player.imbue > 0 && w.run.blade === blade
/** Whether Suzaku burns black right now. */
export const blackFire = (w: World) => w.player.flames > 0 && varied(w, 'tobimune', 2)
/** Whether the giant mimosa's pollen is at work. */
export const breathing = (w: World) => w.player.pollen > 0 && realm(w, 'koyoi', 1)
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
  /** The last slash of a combo. */
  last?: boolean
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
  if (foe.status.burning > 0 && has(w, 'kindling')) {
    emit(w, { type: 'burst', kind: 'cinder', x: foe.x, y: foe.y + 30, face: 1, r: 120 })
    for (const near of living(w))
      if (touches(near, foe.x, foe.y + 40, 120, 90)) {
        afflict(near, 'burning', 150)
        hurtFoe(w, near, { damage: 15, quiet: true })
      }
  }
  fallen(w, foe)
  // Whatever a boss called in leaves with it
  if (foe.boss) {
    w.hold = 16
    w.shots = w.shots.filter((shot) => shot.mine)
    for (const other of living(w)) beat(w, other)
  }
}

/** Yui's True Realm: the ice around a foe breaks. */
const shatter = (w: World, foe: Foe) => {
  foe.status.frozen = 0
  foe.shaken = foe.type.poise
  emit(w, { type: 'burst', kind: 'shatter', x: foe.x, y: foe.y + tall(foe) / 2, face: 1, r: 120 })
  for (const near of living(w)) if (near === foe || touches(near, foe.x, foe.y + 40, 120, 90)) hurtFoe(w, near, { damage: near === foe ? 42 : 14, quiet: true })
}

export const hurtFoe = (w: World, foe: Foe, { damage, push = 0, lift = 0, slash = false, last = false, quiet = false, stray = false }: Hit) => {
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
    power *= strength(w, foe, slash)
    if (p.cloak > 0) power *= varied(w, 'enten', 2) ? 2.2 : 1.4
    if (p.pollen > 0) power *= varied(w, 'koyoi', 1) ? 1.6 : breathing(w) ? 1.45 : 1.2
    if (p.boost > 0) power *= p.might
    if (blackFire(w)) power *= 1.5
    if (p.night > 0) power *= 2
    if (has(w, 'last-stand') && w.run.hp < w.stats.maxHp * 0.3) power *= 1.4
    if (has(w, 'crescendo')) power *= 1 + Math.min(w.combo, 30) * 0.01
    if (has(w, 'final-cut') && foe.hp < foe.maxHp / 4) power *= 1.5
    if (has(w, 'shatter') && (foe.status.frozen > 0 || foe.status.stunned > 0)) power *= 1.4
    if (slash) {
      if (has(w, 'opening-cut') && foe.state === 'windup') power *= 1.6
      if (has(w, 'swallow-cut') && p.y > 0 && p.state === 'air') power *= 1.5
      if (has(w, 'back-cut') && (p.x - foe.x) * foe.face < 0) power *= 1.35
      if (has(w, 'riposte') && p.riposte > 0) power *= 2
      if (imbued(w, 'kuregumo')) power *= varied(w, 'kuregumo', 0) ? 1.7 : 1.25
      if (p.mask > 0) power *= 1.8
      if (imbued(w, 'kumeyuri') && foe.status.drunk > 0) power *= 1.5
    }
  }
  if (foe.status.marked > 0) power *= p.hush > 0 ? 1.7 : 1.35
  const amount = Math.max(1, Math.round(power))
  foe.hp -= amount
  emit(w, { type: 'hit', ...at, amount, strong: !quiet && damage >= 18, key: foe.key })

  if (!quiet && !stray) {
    w.combo++
    w.comboT = COMBO_TICKS
    w.run.bestCombo = Math.max(w.run.bestCombo, w.combo)
    w.run.score += 5
    // The stronger specials that last would otherwise pay for themselves and never end
    const special = w.kit.abilities[2].realm !== undefined
    const spent = special && (p.cloak > 0 || p.flames > 0 || p.share > 0 || p.rain > 0) ? 0.3 : 1
    if (p.share > 0) {
      for (const other of living(w)) {
        if (other === foe) continue
        hurtFoe(w, other, { damage: damage * 0.6, quiet: true })
        if (w.tick % 3 === 0) emit(w, { type: 'burst', kind: 'spark', ...at, face: 1, r: 10, toX: other.x, toY: other.y + tall(other) * 0.6 })
      }
    }
    p.gauge = Math.min(100, p.gauge + (slash ? 3.4 : 1.4) * spent * (has(w, 'overflow') ? 1.35 : 1))
    if (has(w, 'red-thread') && w.combo % 10 === 0) heal(w, w.stats.maxHp * 0.03)
    if (has(w, 'steam-burst') && foe.status.burning > 0 && (foe.status.slowed > 0 || foe.status.frozen > 0)) {
      foe.status.burning = foe.status.slowed = foe.status.frozen = 0
      emit(w, { type: 'burst', kind: 'steam', ...at, face: 1, r: 120 })
      for (const near of living(w)) if (touches(near, foe.x, foe.y + 40, 120, 90)) hurtFoe(w, near, { damage: 16, quiet: true })
    }
    if (slash) {
      if (last) soaking(w, foe)
      if (imbued(w, 'kumeyuri')) afflict(foe, 'drunk', 300)
      if (imbued(w, 'kuregumo')) emit(w, { type: 'burst', kind: 'spark', x: p.x + p.face * 30, y: p.y + 50, face: p.face, r: 10, toX: at.x, toY: at.y })
      if (imbued(w, 'kuregumo') && varied(w, 'kuregumo', 0))
        for (const other of living(w).filter((one) => one !== foe && Math.abs(one.x - foe.x) < 420).slice(0, 2)) {
          emit(w, { type: 'burst', kind: 'bolt', x: other.x, y: other.y, face: p.face, r: 40 })
          hurtFoe(w, other, { damage: 12, quiet: true })
        }
      if (p.cloak > 0 && realm(w, 'enten', 2)) heal(w, w.stats.maxHp * 0.004)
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
  const shatters = !quiet && foe.status.frozen > 0 && realm(w, 'kuregumo', 1)
  if (shatters) shatter(w, foe)
  if (foe.hp <= 0) {
    // The ice may have finished it already
    if (alive(foe)) beat(w, foe)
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

/** Attacks Divine Protection can keep: the first doubles the player's strength, and each adds as much again. */
const MOST_STORED = 9
/** The least time between two Rimes, however much the frost stops. */
const RIME_REST = 240

/** Ticks after pressing the button in which it parries rather than blocks. */
const PARRY_TICKS = 11

/** Turns an attack back on whoever made it. */
const parry = (w: World, by: Foe | Shot | undefined) => {
  const p = w.player
  // Another attack right behind this one can be parried too
  p.t = 0
  p.safe = Math.max(p.safe, 14)
  p.riposte = 60
  p.gauge = Math.min(100, p.gauge + 12 * (has(w, 'overflow') ? 1.35 : 1))
  w.combo++
  w.comboT = COMBO_TICKS
  w.run.bestCombo = Math.max(w.run.bestCombo, w.combo)
  w.run.score += 25
  w.hold = Math.max(w.hold, 9)
  emit(w, { type: 'burst', kind: 'parry', x: p.x + p.face * 30, y: p.y + 54, face: p.face, r: 90 })
  if (by && 'mine' in by) {
    // Arrows and the like fly back. What falls from above just breaks
    if (by.kind === 'drop') by.life = 0
    else Object.assign(by, { mine: true, vx: (by.vx > 0 ? -1 : 1) * Math.max(9, Math.abs(by.vx) * 1.3), vy: 0, gravity: 0, damage: by.damage * 2, life: 90, struck: [] })
  } else if (by && alive(by)) {
    by.state = 'flinch'
    by.t = 0
    by.vx = Math.sign(by.x - p.x) * 4
    if (by.perch !== null) by.perch = null
    afflict(by, 'stunned', 70)
  }
  if (has(w, 'second-wind')) heal(w, w.stats.maxHp * 0.04)
  if (has(w, 'turning-tide')) p.cooldowns = p.cooldowns.map((c) => Math.max(0, c - 90)) as [number, number]
  if (has(w, 'still-water')) for (const foe of living(w)) afflict(foe, 'slowed', 120)
  if (has(w, 'mirror-edge')) for (const foe of living(w)) if (touches(foe, p.x, p.y + 45, 120, 80)) hurtFoe(w, foe, { damage: 22, push: Math.sign(foe.x - p.x) * 5 })
}

/** Hits the player, unless something stops it. Returns whether it was dealt with at all. */
export const hurtPlayer = (w: World, damage: number, fromX: number, by?: Foe | Shot) => {
  const p = w.player
  if (p.state === 'dead' || w.phase !== 'fight') return false
  if (p.guard > 0) {
    if (varied(w, 'enten', 1)) p.stored = Math.min(p.stored + 1, MOST_STORED)
    else p.absorbed += damage
    emit(w, { type: 'block', x: p.x + p.face * 26, y: p.y + 54 })
    return true
  }
  if (p.rime > 0) {
    // Never less than a moment without it
    p.cooldowns[1] = Math.min(p.cooldowns[1], Math.max(RIME_REST, p.cooldowns[1] - 90))
    emit(w, { type: 'block', x: p.x + p.face * 26, y: p.y + 54 })
    return true
  }
  if (p.safe > 0 || p.mask > 0 || p.crows > 0) return false
  const tough = (p.boost > 0 ? 1 / p.might : 1) * (breathing(w) ? 0.65 : 1)
  if (p.state === 'block') {
    if (p.step === 1 && p.t <= PARRY_TICKS * (has(w, 'open-palm') ? 1.6 : 1)) {
      parry(w, by)
      return true
    }
    // Holding the block only helps against what comes from the front, and gives way when too little health is left
    const through = Math.max(1, Math.round(damage * tough * w.stats.taken * (has(w, 'iron-stance') ? 0.06 : 0.3)))
    if ((fromX - p.x) * p.face > -10 && through < w.run.hp) {
      w.run.hp -= through
      w.tookDamage = true
      p.safe = 10
      p.vx = -p.face * 4
      emit(w, { type: 'block', x: p.x + p.face * 24, y: p.y + 54 })
      return true
    }
  }
  const sheltered = w.zones.some((zone) => zone.kind === 'lily' && Math.abs(zone.x - p.x) < zone.w)
  const amount = Math.max(1, Math.round(damage * tough * w.stats.taken * (sheltered ? 0.65 : 1) * (p.cloak > 0 && varied(w, 'enten', 2) ? 1.25 : 1)))
  if (blackFire(w)) {
    // It hurts, but it all grows back
    const lost = Math.max(0, Math.min(amount, w.run.hp - 1))
    w.run.hp -= lost
    p.mending += lost
    p.safe = 12
    w.tookDamage = true
    emit(w, { type: 'hurt', x: p.x, y: p.y + 50, amount })
    return true
  }
  w.run.hp = Math.max(0, w.run.hp - amount)
  if (w.run.hp === 0) {
    if (p.flames > 0 && p.ashes) {
      p.ashes = false
      w.run.hp = Math.round(w.stats.maxHp / 3)
      emit(w, { type: 'burst', kind: 'flames', x: p.x, y: p.y, face: p.face, r: 200 })
    } else if (has(w, 'iron-will') && !p.will) {
      p.will = true
      w.run.hp = 1
      emit(w, { type: 'burst', kind: 'parry', x: p.x, y: p.y + 50, face: p.face, r: 120 })
    }
  }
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
