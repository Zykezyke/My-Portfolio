import type { Blade } from '../../../content/sections.ts'
import { addShot, addZone, afflict, bounds, clamp, emit, has, heal, hurtFoe, living, touches } from './combat.ts'
import type { Foe, World } from './types.ts'

/* What happens when a technique takes effect. `power` is below 1 for repeats of the Echo card. */

type Effect = (w: World, power: number) => void

const ahead = (w: World, reach: number, behind = 30) => {
  const p = w.player
  return living(w)
    .filter((foe) => {
      const d = (foe.x - p.x) * p.face
      return d > -behind && d < reach && foe.state !== 'arrive'
    })
    .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))
}
const away = (w: World, foe: Foe) => (foe.x < w.player.x ? -1 : 1)

export const effects: Record<Blade, readonly [Effect, Effect, Effect]> = {
  enten: [
    (w, power) => {
      const { x, y, face } = w.player
      addShot(w, { kind: 'fish', mine: true, x: x + face * 40, y: y + 48, vx: face * 11, w: 34, h: 46, damage: 24 * power, life: 62, pierce: true })
    },
    (w) => {
      w.player.guard = 40
      w.player.absorbed = 0
    },
    (w) => {
      const p = w.player
      p.cloak = 480
      p.cooldowns = [0, 0]
      emit(w, { type: 'burst', kind: 'cloak', x: p.x, y: p.y + 45, face: p.face, r: 150 })
      for (const foe of living(w)) if (touches(foe, p.x, p.y + 45, 150, 100)) hurtFoe(w, foe, { damage: 20, push: away(w, foe) * 9, lift: 5 })
    },
  ],
  kuregumo: [
    (w, power) => {
      const near = ahead(w, 460)
      const hit = near.slice(0, 3)
      // Water carries it to everyone else who is soaked
      if (hit.some((foe) => foe.status.soaked > 0)) for (const foe of living(w)) if (foe.status.soaked > 0 && !hit.includes(foe)) hit.push(foe)
      if (!hit.length) emit(w, { type: 'burst', kind: 'bolt', x: w.player.x + w.player.face * 180, y: 0, face: w.player.face, r: 30 })
      for (const foe of hit) {
        emit(w, { type: 'burst', kind: 'bolt', x: foe.x, y: foe.y, face: w.player.face, r: 40 })
        hurtFoe(w, foe, { damage: 22 * power * (foe.status.soaked > 0 ? 1.5 : 1), push: away(w, foe) * 3, lift: 3 })
      }
    },
    (w) => {
      const { x, face } = w.player
      for (let i = 0; i < 6; i++) addShot(w, { kind: 'spike', mine: true, x: x + face * (60 + i * 56), y: 34, w: 32, h: 40, damage: 12, wait: i * 4, life: 34, pierce: true })
      emit(w, { type: 'burst', kind: 'ice', x, y: 0, face, r: 360 })
    },
    (w) => {
      const { x, face } = w.player
      addShot(w, { kind: 'flood', mine: true, x: x - face * 160, y: 80, vx: face * 12, w: 60, h: 110, damage: 34, life: 90, pierce: true })
    },
  ],
  tobimune: [
    (w, power) => {
      const p = w.player
      const { left, right } = bounds(w)
      const target = ahead(w, 420)[0]
      emit(w, { type: 'burst', kind: 'crow', x: p.x, y: p.y + 45, face: p.face, r: 80 })
      if (power === 1) {
        p.x = clamp(target ? target.x + p.face * 58 : p.x + p.face * 220, left + 24, right - 24)
        if (target) {
          p.face = p.face === 1 ? -1 : 1
          p.y = target.y
          p.vy = 0
        }
        p.safe = Math.max(p.safe, 10)
        emit(w, { type: 'burst', kind: 'crow', x: p.x, y: p.y + 45, face: p.face, r: 80 })
      }
      for (const foe of living(w)) if (touches(foe, p.x + p.face * 50, p.y + 45, 74, 70)) hurtFoe(w, foe, { damage: 22 * power, push: p.face * 6, lift: 4 })
    },
    (w) => {
      emit(w, { type: 'burst', kind: 'eyes', x: w.player.x, y: 0, face: 1, r: 0 })
      for (const foe of living(w)) {
        afflict(foe, 'marked', 420)
        afflict(foe, 'slowed', 420)
      }
    },
    (w) => {
      w.player.flames = 240
      emit(w, { type: 'burst', kind: 'flames', x: w.player.x, y: w.player.y, face: w.player.face, r: 130 })
    },
  ],
  magatsumi: [
    (w, power) => {
      const { x, y, face } = w.player
      addShot(w, { kind: 'dragonfly', mine: true, x: x + face * 30, y: y + 52, vx: face * 24, w: 26, h: 30, damage: 27 * power, life: 34, pierce: true })
    },
    (w) => {
      const p = w.player
      emit(w, { type: 'burst', kind: 'mukade', x: p.x, y: p.y + 45, face: p.face, r: 60 })
      for (const [dx, dy] of [[1, 0.05], [0.8, 0.6], [0.3, 0.95], [-0.3, 0.95], [-0.8, 0.6], [-1, 0.05]] as const)
        addShot(w, { kind: 'segment', mine: true, x: p.x + dx * 40, y: p.y + 40 + dy * 30, vx: dx * 13, vy: dy * 11, w: 30, h: 26, damage: 19, life: 40, pierce: true })
    },
    (w) => {
      emit(w, { type: 'burst', kind: 'kodoku', x: w.player.x, y: 10, face: w.player.face, r: 280 })
      addZone(w, { kind: 'kodoku', x: w.player.x, y: 0, w: 280, h: 200, life: 330, damage: 13 })
    },
  ],
  koyoi: [
    (w, power) => {
      const p = w.player
      emit(w, { type: 'burst', kind: 'lily', x: p.x, y: p.y + 45, face: p.face, r: 140 * (power < 1 ? 0.8 : 1) })
      for (const foe of living(w)) if (touches(foe, p.x, p.y + 45, 130, 100)) hurtFoe(w, foe, { damage: 25 * power, push: away(w, foe) * 4, lift: 8 })
    },
    (w) => {
      const { x, face } = w.player
      addZone(w, { kind: 'smoke', x: x + face * 150, y: 0, w: 140, h: 130, life: 240, damage: 3 })
      emit(w, { type: 'burst', kind: 'smoke', x: x + face * 150, y: 50, face, r: 140 })
      for (const foe of living(w)) if (touches(foe, x + face * 150, 60, 140, 80)) hurtFoe(w, foe, { damage: 8 })
    },
    (w) => {
      // Unleashing it wears the body down, but never kills
      w.run.hp = Math.max(1, w.run.hp - w.stats.maxHp * 0.1)
      addZone(w, { kind: 'lily', x: w.player.x, y: 0, w: 210, h: 190, life: 300, damage: 13 })
    },
  ],
  kumeyuri: [
    (w, power) => {
      const p = w.player
      emit(w, { type: 'burst', kind: 'haze', x: p.x + p.face * 130, y: p.y + 50, face: p.face, r: 130 })
      for (const foe of living(w))
        if (touches(foe, p.x + p.face * 125, p.y + 50, 130, 80)) {
          hurtFoe(w, foe, { damage: 21 * power, push: p.face * 3 })
          afflict(foe, 'drunk', 300)
        }
    },
    (w) => {
      const p = w.player
      const spot = p.x + p.face * 90
      emit(w, { type: 'burst', kind: 'dance', x: spot, y: p.y + 40, face: p.face, r: 440 })
      for (const foe of living(w)) {
        if (Math.abs(foe.x - spot) > 440) continue
        // Pushed just hard enough to end up at the spot
        hurtFoe(w, foe, { damage: 14, push: clamp((spot - foe.x) * 0.11, -40, 40) * (foe.boss ? 0.4 : 1), lift: 5 })
        afflict(foe, 'drunk', 180)
      }
    },
    (w) => {
      emit(w, { type: 'burst', kind: 'call', x: w.player.x, y: 60, face: w.player.face, r: 700 })
      for (const foe of living(w)) {
        hurtFoe(w, foe, { damage: foe.status.drunk > 0 ? 62 : 40, push: away(w, foe) * 6, lift: 7 })
        afflict(foe, 'drunk', 300)
      }
    },
  ],
}

/** Aka gives back what it swallowed. */
export const releaseAka = (w: World) => {
  const p = w.player
  emit(w, { type: 'burst', kind: 'aka', x: p.x, y: p.y + 45, face: p.face, r: 120 })
  if (p.absorbed <= 0) return
  addShot(w, { kind: 'return', mine: true, x: p.x + p.face * 40, y: p.y + 50, vx: p.face * 12, w: 46, h: 60, damage: 22 + p.absorbed * 2.2, life: 70, pierce: true })
  p.absorbed = 0
}

/** Called every tick for the parts that last. */
export const sustain = (w: World) => {
  const p = w.player
  if (p.guard > 0 && --p.guard === 0) releaseAka(w)
  if (p.cloak > 0) p.cloak--
  if (p.pollen > 0) p.pollen--
  if (p.flames > 0) {
    p.flames--
    if (p.flames % 20 === 0) {
      w.run.hp = Math.min(w.stats.maxHp, w.run.hp + w.stats.maxHp * 0.007)
      for (const foe of living(w))
        if (touches(foe, p.x, p.y + 45, 130, 90)) {
          hurtFoe(w, foe, { damage: 9, quiet: true })
          afflict(foe, 'burning', 120)
        }
    }
  }
  if (p.echo > 0 && --p.echo === 0) effects[w.run.blade][0](w, 0.4)

  for (const zone of w.zones) {
    zone.t++
    zone.life--
    if (zone.kind === 'snare') {
      if (Math.abs(p.x - zone.x) < zone.w && p.y < 10) p.slowed = 6
      continue
    }
    if (zone.kind === 'smoke' && Math.abs(p.x - zone.x) < zone.w && p.y < zone.h) p.pollen = 300
    let sapped = 0
    for (const foe of living(w)) {
      if (Math.abs(foe.x - zone.x) > zone.w + 10 || foe.y > zone.h) continue
      if (zone.kind === 'smoke') {
        afflict(foe, 'slowed', 16)
        afflict(foe, 'blinded', 16)
      }
      const every = zone.kind === 'lily' ? 34 : 40
      if (zone.t % every !== every - 1) continue
      hurtFoe(w, foe, { damage: zone.damage, quiet: zone.kind !== 'lily', push: 0, lift: zone.kind === 'kodoku' ? 0 : 2 })
      if (zone.kind !== 'kodoku') continue
      sapped++
      emit(w, { type: 'burst', kind: 'sap', x: foe.x, y: foe.y + 50, face: 1, r: 0, toX: p.x, toY: p.y + 45 })
    }
    // Big crowds don't make it a full heal
    if (sapped) heal(w, w.stats.maxHp * 0.012 * Math.min(sapped, 3))
  }
  w.zones = w.zones.filter((zone) => zone.life > 0)
}

export const cast = (w: World, slot: number) => {
  effects[w.run.blade][slot]!(w, 1)
  if (slot === 0 && has(w, 'echo')) w.player.echo = 20
}
