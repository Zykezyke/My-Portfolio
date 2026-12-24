import type { Blade } from '../../../content/sections.ts'
import { addShot, addZone, afflict, bounds, clamp, emit, has, heal, hurtFoe, living, realm, touches, varied } from './combat.ts'
import { techniqueUsed } from './passives.ts'
import type { Slot } from '../rules/realms.ts'
import { STAGE } from '../rules/levels.ts'
import type { Facing, Foe, World } from './types.ts'

/* What happens when a technique takes effect. `power` is below 1 for repeats of the Echo card. */

type Effect = (w: World, power: number) => void

/** Yuri's bed of lilies: how wide it starts and ends on each side, in ticks how long it lasts and creeps, and how often it cuts. */
export const BED = { from: 40, to: 220, tall: 70, life: 240, creeps: 150, every: 24, damage: 6 } as const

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

const centipede = (w: World, power: number) => {
  const p = w.player
  emit(w, { type: 'burst', kind: 'mukade', x: p.x, y: p.y + 45, face: p.face, r: 60 })
  for (const [dx, dy] of [[1, 0.05], [0.8, 0.6], [0.3, 0.95], [-0.3, 0.95], [-0.8, 0.6], [-1, 0.05]] as const)
    addShot(w, { kind: 'segment', mine: true, x: p.x + dx * 40, y: p.y + 40 + dy * 30, vx: dx * 13, vy: dy * 11, w: 30, h: 26, damage: 19 * power, life: 40, pierce: true })
}

/** Lands beside a foe and cuts. */
const swoop = (w: World, foe: Foe, damage: number) => {
  const p = w.player
  const { left, right } = bounds(w)
  emit(w, { type: 'burst', kind: 'crow', x: p.x, y: p.y + 45, face: p.face, r: 80 })
  const side: Facing = p.x < foe.x ? 1 : -1
  p.x = clamp(foe.x + side * 58, left + 24, right - 24)
  p.y = foe.y
  p.vy = 0
  p.face = p.x < foe.x ? 1 : -1
  p.safe = Math.max(p.safe, 14)
  emit(w, { type: 'burst', kind: 'crow', x: p.x, y: p.y + 45, face: p.face, r: 80 })
  hurtFoe(w, foe, { damage, push: p.face * 3, lift: 3 })
}

/** One of Last Call's rounds. */
const round = (w: World, damage: number, drunkDamage: number) => {
  emit(w, { type: 'burst', kind: 'call', x: w.player.x, y: 60, face: w.player.face, r: 700 })
  for (const foe of living(w)) {
    hurtFoe(w, foe, { damage: foe.status.drunk > 0 ? drunkDamage : damage, push: away(w, foe) * 6, lift: 7 })
    afflict(foe, 'drunk', 300)
  }
}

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
      centipede(w, 1)
    },
    (w) => {
      emit(w, { type: 'burst', kind: 'kodoku', x: w.player.x, y: 10, face: w.player.face, r: 280 })
      addZone(w, { kind: 'kodoku', x: w.player.x, y: 0, w: 280, h: 200, life: 330, damage: 13 })
    },
  ],
  koyoi: [
    (w, power) => {
      addZone(w, { kind: 'bed', x: w.player.x, y: 0, w: BED.from, h: BED.tall, life: BED.life, damage: BED.damage * power })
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
    (w) => round(w, 40, 62),
  ],
}

const imbue: Effect = (w) => {
  w.player.imbue = 480
}

/** What the techniques become with their True Realm cards. */
const trueRealms: Record<Blade, readonly [Effect, Effect, Effect]> = {
  enten: [
    imbue,
    (w) => {
      w.player.guard = 240
      w.player.absorbed = 0
    },
    (w) => {
      effects.enten[2](w, 1)
      w.player.cloak = 720
    },
  ],
  kuregumo: [
    imbue,
    (w) => {
      const { left } = bounds(w)
      const { x, face } = w.player
      // These only show the ice
      for (let i = 0; i < 14; i++) addShot(w, { kind: 'spike', mine: true, x: left + 40 + i * 80, y: 34, w: 30, h: 40, damage: 0, wait: Math.round(Math.abs(left + 40 + i * 80 - x) / 60), life: 50, pierce: true })
      emit(w, { type: 'burst', kind: 'ice', x, y: 0, face, r: 1100 })
      for (const foe of living(w)) {
        hurtFoe(w, foe, { damage: 24 })
        afflict(foe, 'frozen', 180)
      }
    },
    (w) => {
      w.player.rain = 600
    },
  ],
  tobimune: [
    (w) => {
      if (living(w).some((foe) => foe.state !== 'arrive')) w.player.flock = 35
      else effects.tobimune[0](w, 1)
    },
    (w) => {
      emit(w, { type: 'burst', kind: 'eyes', x: w.player.x, y: 0, face: 1, r: 0 })
      w.player.hush = 420
    },
    (w) => {
      effects.tobimune[2](w, 1)
      w.player.flames = 420
      w.player.ashes = true
    },
  ],
  magatsumi: [
    (w) => {
      const { x, y, face } = w.player
      for (let i = 0; i < 5; i++) addShot(w, { kind: 'dragonfly', mine: true, x: x + face * 30, y: y + 52 + ((i * 2) % 5 - 2) * 9, vx: face * 34, w: 34, h: 30, damage: 19, wait: i * 6, life: 40, pierce: true })
    },
    (w) => {
      w.player.coil = 360
    },
    (w) => {
      const { left, right } = bounds(w)
      emit(w, { type: 'burst', kind: 'kodoku', x: w.player.x, y: 10, face: w.player.face, r: 560 })
      addZone(w, { kind: 'kodoku', x: (left + right) / 2, y: 0, w: STAGE / 2, h: 300, life: 420, damage: 16 })
    },
  ],
  koyoi: [
    imbue,
    (w) => {
      const { left } = bounds(w)
      const { x, y, face } = w.player
      emit(w, { type: 'burst', kind: 'mimosa', x: x + face * 60, y: y + 120, face, r: 700 })
      for (let i = 0; i < 4; i++) addZone(w, { kind: 'smoke', x: left + (STAGE * (i + 0.5)) / 4, y: 0, w: 72, h: 130, life: 330, damage: 4 })
      for (const foe of living(w)) {
        hurtFoe(w, foe, { damage: 26, push: away(w, foe) * 3, lift: 4 })
        afflict(foe, 'blinded', 210)
      }
    },
    (w) => {
      w.run.hp = Math.max(1, w.run.hp - w.stats.maxHp * 0.12)
      addZone(w, { kind: 'lily', x: w.player.x, y: 0, w: 260, h: 230, life: 420, damage: 20 })
    },
  ],
  kumeyuri: [
    imbue,
    (w) => {
      effects.kumeyuri[1](w, 1)
      const spot = w.player.x + w.player.face * 90
      for (const foe of living(w)) {
        if (foe.state === 'arrive') continue
        // Those too far away for the usual pull
        if (Math.abs(foe.x - spot) > 440) hurtFoe(w, foe, { damage: 14, push: clamp((spot - foe.x) * 0.11, -90, 90), lift: 5 })
        afflict(foe, 'drunk', 300)
      }
      w.player.dance = 24
    },
    (w) => {
      w.player.rounds = 80
      round(w, 30, 48)
    },
  ],
}

/** Ticks the feathers take to cover everything. */
export const GATHER = 75

/** And with the variants. */
const variants: Record<Blade, readonly [Effect, Effect, Effect]> = {
  enten: [
    (w) => {
      const { x, y } = w.player
      const { left, right } = bounds(w)
      w.player.shoal = []
      for (let i = 0; i < 10; i++) {
        // Spread evenly over the field, each reaching its place a little after the one before
        const to = left + ((right - left) * (i + 0.5)) / 10
        const high = [44, 150, 92][i % 3]!
        const life = 26 + ((i * 7) % 10) * 3
        addShot(w, { kind: 'shoal', mine: true, x, y: y + 48, vx: (to - x) / life, vy: (high - y - 48) / life, w: 105, h: 90, damage: 34, life, pierce: true })
      }
    },
    (w) => {
      w.player.guard = 120
      w.player.stored = 0
    },
    (w) => {
      effects.enten[2](w, 1)
      w.player.cloak = 360
    },
  ],
  kuregumo: [
    (w) => {
      w.player.imbue = 300
      emit(w, { type: 'burst', kind: 'bolt', x: w.player.x, y: w.player.y, face: w.player.face, r: 40 })
    },
    (w) => {
      w.player.rime = 360
      emit(w, { type: 'burst', kind: 'ice', x: w.player.x, y: 0, face: w.player.face, r: 160 })
    },
    (w) => {
      const { left, right } = bounds(w)
      const x = clamp(w.player.x + w.player.face * 240, left + 120, right - 120)
      emit(w, { type: 'burst', kind: 'pool', x, y: 20, face: w.player.face, r: 340 })
      addZone(w, { kind: 'pool', x, y: 0, w: 340, h: 200, life: 300, damage: 17 })
    },
  ],
  tobimune: [
    (w) => {
      w.player.crows = GATHER
    },
    (w) => {
      w.player.night = 150
      emit(w, { type: 'burst', kind: 'night', x: w.player.x, y: 0, face: 1, r: 0 })
    },
    (w) => {
      effects.tobimune[2](w, 1)
      w.player.flames = 420
      w.player.mending = 0
    },
  ],
  magatsumi: [
    (w) => {
      const { x, y, face } = w.player
      const { left, right } = bounds(w)
      const big = { kind: 'dragonfly', mine: true, y: y + 56, w: 60, h: 48, damage: 40, pierce: true } as const
      addShot(w, { ...big, x: x + face * 30, vx: face * 22, life: 60 })
      addShot(w, { ...big, x: clamp(x + face * 1000, left - 100, right + 100), vx: -face * 22, wait: 50, life: 80 })
    },
    (w) => {
      w.player.burrow = 84
    },
    (w) => {
      emit(w, { type: 'burst', kind: 'kodoku', x: w.player.x, y: 10, face: w.player.face, r: 380 })
      addZone(w, { kind: 'kodoku', x: w.player.x, y: 0, w: 380, h: 240, life: 380, damage: 24 })
    },
  ],
  koyoi: [
    (w) => {
      w.player.imbue = 360
    },
    (w) => {
      w.player.pollen = 600
      emit(w, { type: 'burst', kind: 'smoke', x: w.player.x, y: 50, face: 1, r: 100 })
    },
    (w) => {
      w.run.hp = Math.max(1, w.run.hp - w.stats.maxHp * 0.15)
      emit(w, { type: 'burst', kind: 'wither', x: w.player.x, y: w.player.y + 45, face: w.player.face, r: 900 })
      for (const foe of living(w)) {
        hurtFoe(w, foe, { damage: 150, push: away(w, foe) * 5, lift: 9 })
        afflict(foe, 'stunned', 90)
      }
    },
  ],
  kumeyuri: [
    (w) => {
      w.player.venom = 480
      emit(w, { type: 'burst', kind: 'haze', x: w.player.x, y: w.player.y + 50, face: w.player.face, r: 500 })
      for (const foe of living(w)) {
        hurtFoe(w, foe, { damage: 18 })
        afflict(foe, 'drunk', 480)
      }
    },
    (w) => {
      w.player.mask = 240
      emit(w, { type: 'burst', kind: 'dance', x: w.player.x, y: w.player.y + 40, face: w.player.face, r: 200 })
    },
    (w) => {
      round(w, 40, 62)
      w.player.share = 480
    },
  ],
}

/** Aka gives back what it swallowed. */
export const releaseAka = (w: World) => {
  const p = w.player
  emit(w, { type: 'burst', kind: 'aka', x: p.x, y: p.y + 45, face: p.face, r: 120 })
  // Divine Protection keeps it until it is called on
  if (p.absorbed <= 0) return
  if (realm(w, 'enten', 1)) addShot(w, { kind: 'return', mine: true, x: p.x - p.face * 40, y: p.y + 50, vx: -p.face * 12, w: 46, h: 60, damage: 22 + p.absorbed * 2.2, life: 70, pierce: true })
  addShot(w, { kind: 'return', mine: true, x: p.x + p.face * 40, y: p.y + 50, vx: p.face * 12, w: 46, h: 60, damage: 22 + p.absorbed * 2.2, life: 70, pierce: true })
  p.absorbed = 0
}

/** Divine Protection turns the attacks it kept into strength. */
export const unleash = (w: World) => {
  const p = w.player
  p.might = 1 + p.stored
  p.stored = 0
  p.boost = 480
  emit(w, { type: 'realm', slot: 1, x: p.x, y: p.y + 45 })
  emit(w, { type: 'burst', kind: 'boost', x: p.x, y: p.y + 45, face: p.face, r: 160 })
}

/** The black fire dies down: the last of the damage grows back, and then it takes its price. */
export const burnOut = (w: World) => {
  const p = w.player
  w.run.hp = Math.max(1, (w.run.hp + p.mending) * 0.75)
  p.mending = 0
  p.flames = 0
  emit(w, { type: 'burst', kind: 'ashes', x: p.x, y: p.y + 45, face: p.face, r: 100 })
}

/** Called every tick for the parts that last. */
export const sustain = (w: World) => {
  const p = w.player
  if (p.guard > 0 && --p.guard === 0) releaseAka(w)
  if (p.cloak > 0) p.cloak--
  if (p.pollen > 0 && --p.pollen % 60 === 0 && varied(w, 'koyoi', 1)) heal(w, w.stats.maxHp * 0.02)
  if (p.imbue > 0) p.imbue--
  if (p.coil > 0 && p.coil-- % 60 === 0) centipede(w, 0.75)
  if (p.flock > 0 && p.flock-- % 7 === 0) {
    const near = living(w).filter((foe) => foe.state !== 'arrive')
    if (near.length) swoop(w, near[(p.flock / 7 | 0) % near.length]!, 25)
    else p.flock = 0
  }
  if (p.hush > 0) {
    p.hush--
    for (const foe of living(w)) {
      foe.status.marked = Math.max(foe.status.marked, 10)
      foe.status.slowed = Math.max(foe.status.slowed, 10)
    }
  }
  if (p.mask > 0) p.mask--
  if (p.share > 0) p.share--
  if (p.boost > 0 && --p.boost === 0) p.might = 1
  if (p.rime > 0 && --p.rime % 30 === 0)
    for (const foe of living(w))
      if (touches(foe, p.x, p.y + 45, 150, 90)) {
        hurtFoe(w, foe, { damage: 12, quiet: true })
        afflict(foe, 'slowed', 60)
      }
  // The cold of a frozen field
  if (w.tick % 30 === 0 && realm(w, 'kuregumo', 1)) for (const foe of living(w)) if (foe.status.frozen > 0) hurtFoe(w, foe, { damage: 6, quiet: true })
  if (p.rain > 0 && --p.rain % 30 === 0)
    for (const foe of living(w)) {
      hurtFoe(w, foe, { damage: 9, quiet: true })
      afflict(foe, 'soaked', 300)
      afflict(foe, 'slowed', 120)
    }
  if (p.crows > 0 && --p.crows === 0) {
    emit(w, { type: 'burst', kind: 'feathers', x: p.x, y: p.y + 45, face: p.face, r: 900 })
    for (const foe of living(w)) hurtFoe(w, foe, { damage: 150, push: away(w, foe) * 6, lift: 8 })
    w.hold = Math.max(w.hold, 8)
  }
  if (p.night > 0) {
    p.night--
    // Not through `afflict`, since bosses don't shake this one off
    for (const foe of living(w)) foe.status.stunned = Math.max(foe.status.stunned, 2)
  }
  if (p.burrow > 0 && --p.burrow % 28 === 0)
    for (const foe of living(w).filter(({ state }) => state !== 'arrive').slice(0, 5)) {
      emit(w, { type: 'burst', kind: 'erupt', x: foe.x, y: 0, face: away(w, foe), r: 60 })
      hurtFoe(w, foe, { damage: 25, lift: 9 })
    }
  if (p.venom > 0 && --p.venom % 30 === 0) for (const foe of living(w)) if (foe.status.drunk > 0) hurtFoe(w, foe, { damage: 11, quiet: true })
  // Dazed once they have all stumbled over
  if (p.dance > 0 && --p.dance === 0) for (const foe of living(w)) afflict(foe, 'stunned', 120)
  if (p.rounds > 0 && --p.rounds % 40 === 0) round(w, 30, 48)
  if (p.flames > 0) {
    const black = varied(w, 'tobimune', 2)
    const reach = black ? 220 : realm(w, 'tobimune', 2) ? 200 : 130
    p.flames--
    if (black) {
      const back = Math.min(p.mending, w.stats.maxHp * 0.02)
      p.mending -= back
      w.run.hp = Math.min(w.stats.maxHp, w.run.hp + back)
      if (p.flames === 0) burnOut(w)
    }
    if (p.flames % 20 === 0) {
      if (!black) w.run.hp = Math.min(w.stats.maxHp, w.run.hp + w.stats.maxHp * 0.007)
      for (const foe of living(w))
        if (touches(foe, p.x, p.y + 45, reach, 90)) {
          hurtFoe(w, foe, { damage: black ? 12 : 9, quiet: true })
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
    if (zone.kind === 'smoke' && Math.abs(p.x - zone.x) < zone.w && p.y < zone.h) p.pollen = Math.max(p.pollen, realm(w, 'koyoi', 1) ? 600 : 300)
    if (zone.kind === 'lily' && realm(w, 'koyoi', 2)) zone.x += (p.x - zone.x) * 0.08
    if (zone.kind === 'bed') zone.w = BED.from + (BED.to - BED.from) * Math.min(1, zone.t / BED.creeps)
    const jar = zone.kind === 'kodoku' && varied(w, 'magatsumi', 2)
    let sapped = 0
    for (const foe of living(w)) {
      if (Math.abs(foe.x - zone.x) > zone.w + 10 || foe.y > zone.h) continue
      if (zone.kind === 'smoke') {
        afflict(foe, 'slowed', 16)
        afflict(foe, 'blinded', 16)
      }
      if (zone.kind === 'pool') {
        afflict(foe, 'soaked', 300)
        if (foe.perch === null) foe.x += clamp((zone.x - foe.x) * 0.04, -4.5, 4.5) * (foe.boss ? 0.3 : 1)
      }
      if (zone.kind === 'bed') afflict(foe, 'slowed', 16)
      if (jar) afflict(foe, 'drunk', 60)
      const every = zone.kind === 'lily' ? 34 : zone.kind === 'bed' ? BED.every : 40
      if (zone.t % every !== every - 1) continue
      // Every other cut of the bed is deep enough to flinch from
      const quiet = zone.kind === 'bed' ? zone.t % (every * 2) !== every - 1 : zone.kind !== 'lily'
      hurtFoe(w, foe, { damage: zone.damage, quiet, push: 0, lift: zone.kind === 'lily' ? 2 : 0 })
      if (zone.kind !== 'kodoku') continue
      if (!jar) sapped++
      else if (foe.hp <= 0) heal(w, w.stats.maxHp * 0.08)
      emit(w, { type: 'burst', kind: 'sap', x: foe.x, y: foe.y + 50, face: 1, r: 0, toX: p.x, toY: p.y + 45 })
    }
    // Big crowds don't make it a full heal
    if (sapped) heal(w, w.stats.maxHp * 0.012 * Math.min(sapped, realm(w, 'magatsumi', 2) ? 5 : 3))
  }
  w.zones = w.zones.filter((zone) => zone.life > 0)
}

export const cast = (w: World, slot: number) => {
  const { blade } = w.run
  emit(w, { type: 'cast', slot, x: w.player.x, y: w.player.y })
  techniqueUsed(w)
  const other = varied(w, blade, slot as Slot)
  if (other || realm(w, blade, slot as Slot)) {
    emit(w, { type: 'realm', slot, x: w.player.x, y: w.player.y + 45 })
    ;(other ? variants : trueRealms)[blade][slot]!(w, 1)
    return
  }
  effects[blade][slot]!(w, 1)
  if (slot === 0 && has(w, 'echo')) w.player.echo = 20
}
