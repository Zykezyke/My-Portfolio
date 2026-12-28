import type { Blade } from '../../../content/sections.ts'
import { absorb, addShot, addZone, afflict, beside, bounds, card, chill, clamp, COMPANY, emit, floorAt, floorOf, footing, has, heal, hurtFoe, hurtPlayer, ice, imbued, kindle, living, lonely, realm, spend, tall, thaw, touches, towards, united, varied, weakest, wide, zap } from './combat.ts'
import { caught, covered, crawl, spread, stoodIn } from './ground.ts'
import { dashed, fledge, QUILLS, techniqueUsed } from './passives.ts'
import { statsOf } from '../rules/cards.ts'
import { BOSS_DRINKS, costs, ECLOSION, focusOn, GARDEN_EVERY, gardens, mendsAt, PER_HEALTH, PER_SECOND, DEVOURS, ENDLESS, ENDLESS_ENDS, GRUDGE, IRON, NEEDLES, RUSH, TIGHTER, WEARS, WINGS, type Slash } from '../rules/pool.ts'
import { BOTH_WAYS, boltReach, CLONE_DAMAGE, clonesAt, FIELD, reachAt, regenAt, spikesAt, strikesAt } from '../rules/growth.ts'
import { HOLDS } from '../rules/juggle.ts'
import { UNITED, type Slot } from '../rules/realms.ts'
import { turned } from '../rules/steady.ts'
import { DOWN, UP, type Facing, type Foe, type Shot, type Stage, type World, type Zone } from './types.ts'

/* What happens when a technique takes effect. `power` is below 1 for repeats of the Echo card. */

/** Share of Plumeshift's wait that a hit takes off. */
const SWOOPED = 0.45
/** What the first strike of Awakened Plumeshift does, how many there are, and the share of its wait that is left once all of them have hit. */
const FLOCK = { damage: 32, strikes: 5, left: 0.6 } as const

type Effect = (w: World, power: number) => void

/** Yuri's bed of lilies: how far ahead it is, how wide it starts and ends on each side, what each level adds to that, and in ticks how long it lasts and creeps. */
export const BED = { ahead: 130, from: 60, to: 230, more: 12, tall: 170, life: 240, creeps: 45 } as const
export const bedReach = (level: number) => BED.to + BED.more * (level - 1)
/** The lilies that grow on whoever steps in it: ticks until they burst, and until others can grow there. What they do to that one, how many
    times as much with nobody else near, what they do to each of the others, and how far that goes, to the sides and up. */
export const BLOOMS = { grows: 24, rests: 16, damage: 40, alone: 1.9, beside: 15 } as const
/** Petals sent out at once by the Awakened one, and what each does as it sticks. */
const SENDS = { count: 5, damage: 4, speed: 19 } as const
/** Ticks between two strikes of the great lily. */
export const LILY = 34
/** Ticks Frostlock's ice stands. */
export const ICE = 80

/** Ticks of warning before the ground of a boss's arena can't be stood on. Ledges are safe. */
export const TIDE_WARNS = 95

const ahead = (w: World, reach: number, behind = 30) => {
  const p = w.player
  return living(w)
    .filter((foe) => {
      const d = (foe.x - p.x) * p.face
      return d > -behind && d < reach
    })
    .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))
}
/** Turns a flying technique the way the player aims: up, or down in the air. It starts out ahead. */
const aimed = (w: World, shot: Partial<Shot> & Pick<Shot, 'kind' | 'mine' | 'x' | 'y' | 'damage'>, reach: number): typeof shot => {
  const p = w.player
  const way = w.held & UP ? 1 : w.held & DOWN && p.y > 0 ? -1 : 0
  if (!way) return shot
  const speed = Math.abs(shot.vx ?? 0)
  return { ...shot, x: p.x + (shot.y - p.y - 48) * 0.8, y: p.y + 48 + way * reach, vx: 0, vy: way * speed, w: Math.max(30, (shot.h ?? 14) * 0.9), h: shot.w ?? 14 }
}
/** Open Palm gives more time to parry, and so to every guard that counts as one. */
const longer = (w: World) => 1 + card(w, 'open-palm')
const away = (w: World, foe: Foe) => (foe.x < w.player.x ? -1 : 1)

const centipede = (w: World, power: number) => {
  const p = w.player
  emit(w, { type: 'burst', kind: 'mukade', x: p.x, y: p.y + 45, face: p.face, r: 60 })
  for (const [dx, dy] of [[1, 0.05], [0.8, 0.6], [0.3, 0.95], [-0.3, 0.95], [-0.8, 0.6], [-1, 0.05]] as const)
    addShot(w, { kind: 'segment', mine: true, x: p.x + dx * 40, y: p.y + 40 + dy * 30, vx: dx * 13, vy: dy * 11, w: 30, h: 26, damage: 24 * power, life: 40, pierce: true })
}

/** One centipede along the ground. */
const crawlOut = (w: World, way: Facing, damage: number) => {
  const p = w.player
  emit(w, { type: 'burst', kind: 'erupt', x: p.x + way * 40, y: footing(w), face: way, r: 30 })
  addShot(w, { kind: 'crawler', mine: true, x: p.x + way * 40, y: footing(w) + 16, vx: way * 7, w: 30, h: 22, damage, life: 70, pierce: true, stage: 0 })
}

/** The stage a technique is used at. The last two ask for life each time, and without it the second has to do. */
const evolved = (w: World, slot: 0 | 1, power = 1): Stage => {
  const stage = w.run.evo
  return stage < 2 || power < 1 || spend(w, costs[slot]) ? stage : 1
}

/** Lands beside a foe and cuts. Whether that hurt them. */
const swoop = (w: World, foe: Foe, damage: number) => {
  const p = w.player
  const from = { x: p.x, y: p.y }
  const { left, right } = bounds(w)
  emit(w, { type: 'burst', kind: 'crow', x: p.x, y: p.y + 45, face: p.face, r: 80 })
  const side: Facing = p.x < foe.x ? 1 : -1
  p.x = clamp(foe.x + side * 58, left + 24, right - 24)
  p.y = foe.y
  p.vy = foe.state === 'aloft' ? HOLDS : 0
  p.face = p.x < foe.x ? 1 : -1
  p.safe = Math.max(p.safe, 14)
  emit(w, { type: 'burst', kind: 'crow', x: p.x, y: p.y + 45, face: p.face, r: 80 })
  dashed(w, from)
  const { hp } = foe
  hurtFoe(w, foe, { damage, push: p.face * 3, lift: 3, volley: p.volleys[0] })
  return foe.hp < hp || foe.state === 'dead'
}

/** Brings along copies of the player, who go for whoever is nearest. */
const copy = (w: World, share: number, count = clonesAt(w.run.skills[2])) => {
  const p = w.player
  w.clones = []
  for (let i = 0; i < count; i++) {
    const way: Facing = i % 2 ? -1 : 1
    w.clones.push({ key: w.nextKey++, x: p.x + way * (40 + 26 * i), y: footing(w), face: way, wait: i * 7, life: CLONES, cuts: false, step: 0, t: 0, foe: null, share })
  }
}
/** Ticks the copies stay. */
const CLONES = 540

/** Everything hostile in the air freezes where it is. */
const freeze = (w: World, reach = FIELD) => w.shots.filter((shot) => Math.abs(shot.x - w.player.x) < reach && Math.abs(shot.y - w.player.y - 45) < reach && ice(shot)).length

const wet = ({ status }: Foe) => status.soaked > 0 || status.drenched > 0

/** Skybreak: strikes the nearest enemies on both sides. */
const skybreak = (w: World, power: number) => {
  const level = w.run.skills[0]
  const reach = boltReach(level)
  const hit = ahead(w, reach, reach).slice(0, strikesAt(level))
  // Water carries it to everyone else who is wet
  if (hit.some(wet)) for (const foe of living(w)) if (wet(foe) && !hit.includes(foe)) hit.push(foe)
  if (!hit.length) emit(w, { type: 'burst', kind: 'bolt', x: w.player.x + w.player.face * 180, y: floorAt(w, w.player.x + w.player.face * 180, w.player.y), face: w.player.face, r: 30 })
  for (const foe of hit) {
    emit(w, { type: 'burst', kind: 'bolt', x: foe.x, y: foe.y, face: w.player.face, r: 40 })
    hurtFoe(w, foe, { damage: 22 * power * (wet(foe) ? 1.5 : 1), push: away(w, foe) * 3, lift: 3 })
    zap(w, foe)
  }
}

/** How much harder Kumeyuri's techniques hit when nobody else is there to drink. */
const alone = (w: World) => (living(w).length === 1 ? 1.4 : 1)

/** Awakened Puppet Waltz: the blow as they set off, and the one as they arrive. */
const DANCE = { called: 84, dazed: 54 } as const

/** Awakened White Requiem: petals fly at whoever has the least health left, on either side, or where the player aims if nobody is near. */
const send = (w: World, count: number) => {
  const { x, y, face } = w.player
  const target = weakest(w, x)
  const way = target && towards(w, x, y + 50, { key: target.key, x: target.x, y: target.y })
  for (let i = 0; i < count; i++) {
    const apart = (((i * 2) % 5) - 2) * 7
    const petal = { kind: 'petal', mine: true, w: 18, h: 22, damage: SENDS.damage, wait: i * 3 } as const
    if (way) addShot(w, { ...petal, x: x + way.x * 34 - way.y * apart, y: y + 50 + way.y * 34 + way.x * apart, vx: way.x * SENDS.speed, vy: way.y * SENDS.speed, life: 90, seeks: target.key })
    else addShot(w, aimed(w, { ...petal, x: x + face * 34, y: y + 50 + apart, vx: face * SENDS.speed, life: 42 }, 34))
  }
}

/** Heady Haze: rolls out ahead, and in the end over everyone. */
const haze = (w: World, power: number) => {
  const p = w.player
  const reach = reachAt(130, w.run.skills[0])
  emit(w, { type: 'burst', kind: 'haze', x: p.x + p.face * 130, y: p.y + 50, face: p.face, r: reach })
  let hit = 0
  for (const foe of living(w))
    if (touches(foe, p.x + p.face * 125, p.y + 50, reach, highOf(80, reach, 130)) && hurtFoe(w, foe, { damage: 30 * power * alone(w), push: p.face * 3 })) {
      hit++
      afflict(foe, 'drunk', 300)
    }
  if (hit) heal(w, w.stats.maxHp * Math.min(TOAST.most, hit * TOAST.each) * power)
}
/** Share of full health that Heady Haze gives back for everyone it catches, and at most. */
const TOAST = { each: 0.01, most: 0.04 } as const

/** What spreads out along the ground gets higher, too, up to the topmost ledges. */
const highOf = (high: number, reach: number, from: number) => Math.min(420, high + (reach - from) * 0.4)

/** White Requiem: Unbound's lily. */
const lily = (w: World, reach: number, life: number, damage: number) => addZone(w, { kind: 'lily', x: w.player.x, y: footing(w), w: reach, h: highOf(190, reach, 210), life, damage })

/** What the first of Awakened Last Call's rounds does, and to the drunk. */
const ROUNDS = [68, 106] as const
/** One of Last Call's rounds. */
const round = (w: World, damage: number, drunkDamage: number) => {
  emit(w, { type: 'burst', kind: 'call', x: w.player.x, y: w.player.y + 60, face: w.player.face, r: 700 })
  for (const foe of living(w)) {
    hurtFoe(w, foe, { damage: (foe.status.drunk > 0 ? drunkDamage : damage) * alone(w), push: away(w, foe) * 6, lift: 7, volley: w.player.volleys[2] })
    afflict(foe, 'drunk', 300)
  }
}

const effects: Record<Blade, readonly [Effect, Effect, Effect]> = {
  enten: [
    (w, power) => {
      const { x, y, face } = w.player
      addShot(w, aimed(w, { kind: 'fish', mine: true, x: x + face * 40, y: y + 48, vx: face * 11, w: 34, h: 46, damage: 24 * power, life: 130, pierce: true }, 40))
    },
    (w) => {
      w.player.guard = Math.round(40 * longer(w))
      w.player.fed = []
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
    skybreak,
    (w) => {
      const { x, face } = w.player
      const y = footing(w)
      // Over the edge of a ledge it runs down the side, and on along whatever is below
      const level = w.run.skills[1]
      const spikes = spikesAt(level)
      for (const way of level >= BOTH_WAYS ? [face, -face] : [face])
        for (let i = 0; i < spikes; i++) {
          const at = crawl(w, x, y, way * (60 + i * 56))
          addShot(w, { kind: 'spike', mine: true, x: at.x, y: at.y + 34, w: 32, h: 40, damage: 16, wait: i * 3 + Math.round(at.fell / 14), life: ICE, pierce: true })
        }
      emit(w, { type: 'burst', kind: 'ice', x, y, face, r: 24 + spikes * 56 })
    },
    (w) => {
      const { x, face } = w.player
      // One each way, and whoever stands between them is in one or the other
      for (const way of [face, -face]) addShot(w, { kind: 'flood', mine: true, x: x + way * 50, y: footing(w) + 80, vx: way * 14, w: 60, h: 110, damage: 19, life: 180, pierce: true })
    },
  ],
  tobimune: [
    (w, power) => {
      const p = w.player
      const { left, right } = bounds(w)
      const target = ahead(w, 420)[0]
      emit(w, { type: 'burst', kind: 'crow', x: p.x, y: p.y + 45, face: p.face, r: 80 })
      if (power === 1) {
        const from = { x: p.x, y: p.y }
        p.x = clamp(target ? target.x + p.face * 58 : p.x + p.face * 220, left + 24, right - 24)
        if (target) {
          p.face = p.face === 1 ? -1 : 1
          p.y = target.y
          p.vy = target.state === 'aloft' ? HOLDS : 0
        }
        p.safe = Math.max(p.safe, 10)
        dashed(w, from)
        emit(w, { type: 'burst', kind: 'crow', x: p.x, y: p.y + 45, face: p.face, r: 80 })
      }
      let hit = false
      for (const foe of living(w)) if (touches(foe, p.x + p.face * 50, p.y + 45, 74, 70)) hit = hurtFoe(w, foe, { damage: 22 * power, push: p.face * 6, lift: 4 }) || hit
      if (hit && power === 1) p.cooldowns[0] *= 1 - SWOOPED
    },
    (w) => {
      emit(w, { type: 'burst', kind: 'eyes', x: w.player.x, y: 0, face: 1, r: 0 })
      for (const foe of living(w)) {
        afflict(foe, 'marked', 420)
        afflict(foe, 'slowed', 420)
      }
    },
    (w) => {
      ignite(w)
      w.player.flames = 240
      fledge(w, QUILLS.most)
      emit(w, { type: 'burst', kind: 'flames', x: w.player.x, y: w.player.y, face: w.player.face, r: 130 })
    },
  ],
  magatsumi: [
    (w, power) => {
      const { x, y, face } = w.player
      const stage = evolved(w, 0, power)
      const fly = (from: number, up: number, shot: Partial<Shot> & Pick<Shot, 'damage'>) => addShot(w, aimed(w, { kind: 'dragonfly', mine: true, x: x + face * 30, y: y + 52 + up, vx: face * 24, w: 26, h: 30, wait: from, life: 34, pierce: true, stage, ...shot, damage: shot.damage * power }, 30))
      if (stage === 0) fly(0, 0, { damage: 13, vx: face * 17, w: 16, h: 20, life: 26, pierce: false })
      else if (stage === 1) for (const i of [0, 1]) fly(i * 7, i * 26 - 10, { damage: 21 })
      else for (const i of [0, 1, 2]) fly(i * 5, [0, 34, -30][i]!, { damage: 37, vx: face * 27, w: 38, h: 36, life: 90 })
    },
    (w) => {
      const p = w.player
      const stage = evolved(w, 1)
      if (stage === 0) {
        crawlOut(w, p.face, 15)
      } else if (stage === 1) centipede(w, 1)
      else {
        wreathe(w, RUSH[stage - 2]!)
      }
    },
    (w) => openGarden(w),
  ],
  koyoi: [
    (w, power) => {
      const at = crawl(w, w.player.x, footing(w), w.player.face * BED.ahead)
      addZone(w, { kind: 'bed', x: at.x, y: at.y, w: BED.from, h: BED.tall, life: BED.life, damage: BLOOMS.damage * power })
    },
    (w) => {
      const { face } = w.player
      const { x, y } = crawl(w, w.player.x, footing(w), face * 150)
      const r = 136 + 6 * w.run.skills[1]
      addZone(w, { kind: 'smoke', x, y, w: r, h: 130, life: 240, damage: 3 })
      emit(w, { type: 'burst', kind: 'smoke', x, y: y + 50, face, r })
      for (const foe of living(w)) if (touches(foe, x, y + 60, r, 80)) hurtFoe(w, foe, { damage: 8 * lonely(w, foe) })
    },
    (w) => {
      // Unleashing it wears the body down, but never kills
      w.run.hp = Math.max(1, w.run.hp - w.stats.maxHp * 0.06)
      lily(w, reachAt(210, w.run.skills[2]), 300, 11)
    },
  ],
  kumeyuri: [
    haze,
    (w) => {
      const p = w.player
      const spot = p.x + p.face * 90
      // Nobody strikes while the music calls them
      p.safe = Math.max(p.safe, 45)
      const awake = realm(w, 'kumeyuri', 1)
      const reach = awake ? FIELD : reachAt(440, w.run.skills[1])
      emit(w, { type: 'burst', kind: 'dance', x: spot, y: p.y + 40, face: p.face, r: reach })
      for (const foe of living(w)) {
        if (Math.abs(foe.x - spot) > reach) continue
        // Pushed just hard enough to end up at the spot
        hurtFoe(w, foe, { damage: (awake ? DANCE.called : 26) * alone(w), push: clamp((spot - foe.x) * 0.11, -240, 240) * (foe.boss ? 0.4 : 1), lift: 5 })
        afflict(foe, 'drunk', awake ? 300 : 180)
      }
    },
    (w) => {
      round(w, 62, 96)
      copy(w, CLONE_DAMAGE.usual)
    },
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
      w.player.guard = Math.round(180 * longer(w))
      w.player.fed = []
    },
    (w) => {
      effects.enten[2](w, 1)
      w.player.cloak = 720
      w.player.veil = w.run.damage
    },
  ],
  kuregumo: [
    (w) => {
      skybreak(w, 1)
      imbue(w, 1)
    },
    (w) => {
      const { x, face } = w.player
      // These only show the ice
      const { left, right } = bounds(w)
      for (let at = left + 40; at < right; at += 80) addShot(w, { kind: 'spike', mine: true, x: at, y: floorAt(w, at, w.player.y) + 34, w: 30, h: 40, damage: 0, wait: Math.round(Math.abs(at - x) / 60), life: ICE, pierce: true })
      freeze(w)
      emit(w, { type: 'burst', kind: 'ice', x, y: footing(w), face, r: 1100 })
      for (const foe of living(w)) {
        hurtFoe(w, foe, { damage: 24 })
        chill(w, foe, 180)
      }
      w.player.glaze = GLAZE.lasts
    },
    (w) => {
      w.player.rain = 600
    },
  ],
  tobimune: [
    (w) => {
      w.player.swooped = 0
      if (living(w).length) w.player.flock = 7 * FLOCK.strikes
      else effects.tobimune[0](w, 1)
    },
    (w) => {
      emit(w, { type: 'burst', kind: 'eyes', x: w.player.x, y: 0, face: 1, r: 0 })
      w.player.hush = 420
    },
    (w) => {
      effects.tobimune[2](w, 1)
      w.player.flames = 420
      fledge(w, QUILLS.most)
      w.player.ashes = true
    },
  ],
  magatsumi: [
    (w) => {
      const { x, y, face } = w.player
      const stage = evolved(w, 0)
      const { count, damage } = NEEDLES[stage]
      for (let i = 0; i < count; i++) addShot(w, aimed(w, { kind: 'dragonfly', mine: true, x: x + face * 30, y: y + 52 + ((i * 2) % 5 - 2) * 9, vx: face * 34, w: 34, h: 30, damage, wait: i * 6, life: 75, pierce: true, stage }, 30))
    },
    (w) => {
      const p = w.player
      p.tier = evolved(w, 1)
      p.coil = IRON[p.tier].lasts
      p.grudge = 0
    },
    (w) => openGarden(w),
  ],
  koyoi: [
    (w) => send(w, SENDS.count),
    (w) => {
      const { left, right } = bounds(w)
      const { x, y, face } = w.player
      const clouds = Math.round((right - left) / 280)
      emit(w, { type: 'burst', kind: 'mimosa', x: x + face * 60, y: y + 120, face, r: 700 })
      for (let i = 0; i < clouds; i++) addZone(w, { kind: 'smoke', x: left + ((right - left) * (i + 0.5)) / clouds, y: 0, w: 72, h: 130, life: 330, damage: 4 })
      for (const foe of living(w)) {
        hurtFoe(w, foe, { damage: 26 * lonely(w, foe), push: away(w, foe) * 3, lift: 4 })
        afflict(foe, 'blinded', 210)
      }
    },
    (w) => {
      w.run.hp = Math.max(1, w.run.hp - w.stats.maxHp * 0.07)
      lily(w, FIELD, 420, 11)
    },
  ],
  kumeyuri: [
    (w) => {
      haze(w, 1)
      imbue(w, 1)
    },
    (w) => {
      effects.kumeyuri[1](w, 1)
      w.player.dance = 24
    },
    (w) => {
      w.player.rounds = 80
      round(w, ...ROUNDS)
      copy(w, CLONE_DAMAGE.awakened, clonesAt(w.run.skills[2]) + 1)
    },
  ],
}

/** Moonless Night: how long it lasts, and what falls on everyone as the eyes open again. */
export const NIGHT = 60
const DAWN = 45

/** Ticks the ground stays frozen after Awakened Frostlock, and how often it freezes everyone again. */
const GLAZE = { lasts: 240, every: 60 } as const
/** Scattered Feathers: how many are thrown, how fast and for how many ticks they fly, how far apart they spread, how long they stay out,
    what each does on the way out and back, how fast they come back, and the share of the wait that is left if all of them hit on the way back. */
export const STREWN = { count: 6, speed: 30, flies: 15, apart: 0.1, stays: 180, out: 28, damage: 88, starts: 12, gains: 1.8, fastest: 32, every: 2, left: 0.6 } as const

/** The phoenix wakes: a burst of healing. */
const REKINDLED = 0.15
const ignite = (w: World) => heal(w, w.stats.maxHp * REKINDLED)

/** Where the feathers come from and go back to, on the player's back. */
const NAPE = 58
/** Throws the feathers in a fan, around the line to the nearest enemy ahead. */
const strew = (w: World) => {
  const p = w.player
  const from = { x: p.x, y: p.y + NAPE }
  const near = living(w).filter((foe) => (foe.x - p.x) * p.face > 0 && Math.abs(foe.x - p.x) < STREWN.speed * STREWN.flies).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]
  const aim = near ? towards(w, from.x, from.y, { key: near.key, x: near.x, y: near.y }) : { x: p.face, y: 0 }
  p.plumesT = STREWN.stays
  p.flown = { hit: 0, of: STREWN.count }
  p.plumes = Array.from({ length: STREWN.count }, (_, i) => {
    const way = turned(aim.x, aim.y, (i - 1.5) * STREWN.apart * p.face)
    return { key: w.nextKey++, ...from, vx: way.x * STREWN.speed, vy: way.y * STREWN.speed, left: STREWN.flies - (i % 3), wait: 0, back: false, struck: [], hit: false }
  })
  emit(w, { type: 'burst', kind: 'strew', x: p.x, y: from.y, face: p.face, r: 300 })
}
/** Calls them all back. */
export const recall = (w: World) => {
  const p = w.player
  w.casts++
  p.volleys[0] = w.nextKey++
  for (const [i, plume] of p.plumes.entries()) Object.assign(plume, { back: true, left: 1, wait: i * STREWN.every, vx: 0, vy: 0, struck: [] })
  // How long the last of them takes, for the sound that ends with it
  const far = Math.max(...p.plumes.map(({ x, y }) => Math.abs(x - p.x) + Math.abs(y - p.y) / 2))
  emit(w, { type: 'burst', kind: 'recall', x: p.x, y: p.y + NAPE, face: p.face, r: Math.round(far / 27) + 16 })
}
/** Feathers on their way out or back cut everyone they pass. Every one that comes back grows on the wings again. */
const drift = (w: World) => {
  const p = w.player
  const { left, right } = bounds(w)
  if (p.plumes.every(({ back }) => !back) && --p.plumesT <= 0) recall(w)
  for (const plume of p.plumes) {
    if (plume.wait > 0) {
      plume.wait--
      continue
    }
    if (!plume.back && plume.left === 0) continue
    const from = { x: plume.x, y: plume.y }
    if (plume.back) {
      const [dx, dy] = [p.x - plume.x, p.y + NAPE - plume.y]
      const far = Math.sqrt(dx * dx + dy * dy) || 1
      const speed = Math.min(STREWN.fastest, Math.max(STREWN.starts, Math.sqrt(plume.vx * plume.vx + plume.vy * plume.vy) + STREWN.gains))
      plume.vx = (dx / far) * speed
      plume.vy = (dy / far) * speed
      plume.left = far <= speed ? 0 : 1
    } else plume.left--
    plume.x = clamp(plume.x + plume.vx, left + 10, right - 10)
    plume.y += plume.vy
    // On the way out they stay in whatever they land on
    const floor = floorAt(w, plume.x, from.y) + 6
    if (!plume.back && plume.y <= floor) Object.assign(plume, { y: floor, left: 0 })
    for (const foe of living(w)) {
      if (plume.struck.includes(foe.key) || !touches(foe, (from.x + plume.x) / 2, (from.y + plume.y) / 2, Math.abs(plume.x - from.x) / 2 + 14, Math.abs(plume.y - from.y) / 2 + 14)) continue
      plume.struck.push(foe.key)
      const { hp } = foe
      if (!hurtFoe(w, foe, { damage: plume.back ? STREWN.damage : STREWN.out, push: Math.sign(plume.vx) * 2, lift: 2, volley: p.volleys[0] })) continue
      if (plume.back) plume.hit ||= foe.hp < hp
      afflict(foe, 'marked', 300)
      emit(w, { type: 'burst', kind: 'quill', x: foe.x, y: plume.y, face: plume.vx < 0 ? -1 : 1, r: plume.back ? 1 : 0 })
    }
    if (!plume.back || plume.left > 0) continue
    fledge(w, 1)
    if (plume.hit) p.flown.hit++
  }
  const out = p.plumes.length
  p.plumes = p.plumes.filter(({ back, wait, left: more }) => !back || wait > 0 || more > 0)
  if (out === 0 || p.plumes.length > 0) return
  const all = p.flown.hit === p.flown.of
  if (all) p.cooldowns[0] *= STREWN.left
  emit(w, { type: 'burst', kind: 'gather', x: p.x, y: p.y + NAPE, face: p.face, r: all ? 1 : 0 })
}

/** Black Lily and Golden Grove at once, whichever was used. Neither comes back before both are over. */
const unite = (w: World) => {
  const p = w.player
  p.imbue = p.pollen = UNITED.lasts
  emit(w, { type: 'burst', kind: 'union', x: p.x, y: p.y + 45, face: p.face, r: 160 })
}

/** And with the variants. */
const variants: Record<Blade, readonly [Effect, Effect, Effect]> = {
  enten: [
    (w) => {
      const { x, y } = w.player
      const { left, right } = bounds(w)
      const fish = Math.round((right - left) / 112)
      for (let i = 0; i < fish; i++) {
        // Spread evenly over the field, each reaching its place a little after the one before
        const to = left + ((right - left) * (i + 0.5)) / fish
        const high = [44, 150, 92][i % 3]!
        const life = 26 + ((i * 7) % 10) * 3
        addShot(w, { kind: 'shoal', mine: true, x, y: y + 48, vx: (to - x) / life, vy: (high - y - 48) / life, w: 105, h: 90, damage: 66, life, pierce: true })
      }
    },
    (w) => {
      w.player.guard = Math.round(120 * longer(w))
      w.player.stored = 0
    },
    (w) => {
      effects.enten[2](w, 1)
      w.player.cloak = 360
    },
  ],
  kuregumo: [
    (w) => {
      skybreak(w, 1)
      w.player.imbue = 300
      emit(w, { type: 'burst', kind: 'bolt', x: w.player.x, y: w.player.y, face: w.player.face, r: 40 })
    },
    (w) => {
      w.player.rime = 300
      emit(w, { type: 'burst', kind: 'ice', x: w.player.x, y: footing(w), face: w.player.face, r: 160 })
    },
    (w) => {
      const { left, right } = bounds(w)
      const x = clamp(w.player.x + w.player.face * 240, left + 120, right - 120)
      const y = floorAt(w, x, w.player.y)
      const r = 300 + 40 * w.run.skills[2]
      emit(w, { type: 'burst', kind: 'pool', x, y: y + 20, face: w.player.face, r })
      addZone(w, { kind: 'pool', x, y, w: r, h: 200, life: 240, damage: 9 })
    },
  ],
  tobimune: [
    (w) => {
      strew(w)
    },
    (w) => {
      w.player.night = NIGHT
      emit(w, { type: 'burst', kind: 'night', x: w.player.x, y: 0, face: 1, r: 0 })
    },
    (w) => {
      effects.tobimune[2](w, 1)
      w.player.flames = 420
      fledge(w, QUILLS.most)
      w.player.mending = 0
      w.player.spared = 0
    },
  ],
  magatsumi: [
    (w) => {
      const { x, y, face } = w.player
      const { left, right } = bounds(w)
      const stage = evolved(w, 0)
      const { size, damage, returns } = WINGS[stage]
      const big = { kind: 'dragonfly', mine: true, y: y + 56, w: size, h: size * 0.8, damage, pierce: true, stage } as const
      addShot(w, { ...big, x: x + face * 30, vx: face * 26, life: 100 })
      if (returns) addShot(w, { ...big, x: face > 0 ? right + 100 : left - 100, vx: -face * 26, wait: 50, life: 110 })
    },
    (w) => {
      const stage = evolved(w, 1)
      if (stage === 0) for (const way of [1, -1] as const) crawlOut(w, way, ENDLESS.crawls)
      else if (stage === 1) {
        centipede(w, ENDLESS.bursts)
        w.player.burst = ENDLESS.apart
      } else wreathe(w, ENDLESS_ENDS[stage - 2]!)
    },
    (w) => openGarden(w),
  ],
  koyoi: [
    (w) => {
      if (varied(w, 'koyoi', 1)) return unite(w)
      w.player.imbue = 600
    },
    (w) => {
      if (varied(w, 'koyoi', 0)) return unite(w)
      w.player.pollen = 600
      emit(w, { type: 'burst', kind: 'smoke', x: w.player.x, y: w.player.y + 50, face: 1, r: 100 })
    },
    (w) => {
      w.run.hp = Math.max(1, w.run.hp - w.stats.maxHp * 0.08)
      emit(w, { type: 'burst', kind: 'wither', x: w.player.x, y: w.player.y + 45, face: w.player.face, r: 900 })
      let hit = 0
      for (const foe of living(w)) {
        if (hurtFoe(w, foe, { damage: 300 * (foe.hp < foe.maxHp / 2 ? 1.5 : 1) * lonely(w, foe), push: away(w, foe) * 5, lift: 9 })) hit++
        afflict(foe, 'cracked', 300)
        afflict(foe, 'stunned', 90)
      }
      heal(w, w.stats.maxHp * Math.min(0.12, hit * 0.03))
    },
  ],
  kumeyuri: [
    (w) => {
      w.player.venom = 480
      emit(w, { type: 'burst', kind: 'haze', x: w.player.x, y: w.player.y + 50, face: w.player.face, r: 500 })
      for (const foe of living(w)) {
        hurtFoe(w, foe, { damage: 28 * alone(w) })
        afflict(foe, 'drunk', 480)
      }
    },
    (w) => {
      const reach = reachAt(440, w.run.skills[1])
      for (const foe of living(w)) if (Math.abs(foe.x - w.player.x) < reach) afflict(foe, 'drunk', 300)
      w.player.mask = 240
      emit(w, { type: 'burst', kind: 'dance', x: w.player.x, y: w.player.y + 40, face: w.player.face, r: 200 })
    },
    (w) => {
      round(w, 62, 96)
      copy(w, CLONE_DAMAGE.usual)
      w.player.share = 480
    },
  ],
}

/** How the centipede wraps around the player: ticks until its ring has closed, how often it bites until then, and how hard. */
export const WREATH = { closes: 24, bites: 5, damage: 7 } as const
/** Nobody gets at the player while it closes in. */
const wreathe = (w: World, { wide, slash }: { wide: number; slash: Slash }) => {
  const p = w.player
  p.safe = Math.max(p.safe, WREATH.closes)
  addZone(w, { kind: 'wreath', x: p.x, y: footing(w), w: wide, h: 190, life: WREATH.closes + 1, damage: WREATH.damage, slash })
}
/** Whether any part of an enemy is inside a circle. */
const within = (foe: Foe, x: number, y: number, r: number) => {
  const dx = Math.max(0, Math.abs(foe.x - x) - wide(foe))
  const dy = Math.max(0, foe.y - y, y - foe.y - tall(foe))
  return dx * dx + dy * dy <= r * r
}
/** Everyone in the ring is dragged along as it closes in around the player, and then it lets go in one round slash. */
const closeIn = (w: World, zone: Zone) => {
  const p = w.player
  if (!zone.slash) return
  const { reach, damage, lift, life, again, stuns, slows, cracks, sooner, field, breaks } = zone.slash
  zone.x = p.x
  zone.y = footing(w)
  const patches = covered(w, zone)
  if (zone.t < WREATH.closes) {
    for (const foe of living(w)) {
      if (foe.state === 'arrive') continue
      const inside = caught(patches, zone, foe)
      if ((inside || field) && foe.perch === null && !foe.type.still) foe.x += clamp((p.x - foe.x) * 0.13, -15, 15) * (foe.boss ? 0.3 : 1)
      if (inside && zone.t % WREATH.bites === WREATH.bites - 1) hurtFoe(w, foe, { damage: zone.damage, quiet: true })
    }
    if (breaks) for (const shot of w.shots) if (!shot.mine && shot.wait === 0 && (shot.kind === 'arrow' || shot.kind === 'wisp') && Math.abs(shot.x - p.x) < zone.w) shot.life = 0
    return
  }
  zone.life = 0
  emit(w, { type: 'burst', kind: 'collapse', x: p.x, y: p.y + 45, face: p.face, r: reach })
  w.hold = Math.max(w.hold, 8)
  for (const foe of living(w)) {
    if (!within(foe, p.x, p.y + 50, reach)) continue
    // Those that another wreath will gather again aren't thrown far
    hurtFoe(w, foe, { damage, push: away(w, foe) * (again ? 4 : 9), lift, volley: p.volleys[1] })
    afflict(foe, 'stunned', stuns)
    if (slows) afflict(foe, 'slowed', slows)
    if (cracks) afflict(foe, 'cracked', cracks)
    if (life) absorb(w, life)
    p.cooldowns[1] = Math.max(0, p.cooldowns[1] - sooner)
  }
  if (!again || p.state === 'dead') return
  emit(w, { type: 'burst', kind: 'wreath', x: p.x, y: p.y + 45, face: p.face, r: zone.w })
  wreathe(w, { wide: zone.w * (1 + TIGHTER), slash: { ...zone.slash, reach: reach * (1 + TIGHTER), damage: damage * (1 + TIGHTER), again: again - 1 } })
}

const openGarden = (w: World) => {
  w.run.open = true
  emit(w, { type: 'burst', kind: 'garden', x: w.player.x, y: footing(w), face: w.player.face, r: gardenReach(w) })
}
export const closeGarden = (w: World) => {
  w.run.open = false
  w.player.gardenRest = 30
  emit(w, { type: 'burst', kind: 'wilt', x: w.player.x, y: footing(w), face: w.player.face, r: gardenReach(w) })
}
/** How far the garden reaches along the ground, each way from the player. */
export const gardenReach = (w: World) => (realm(w, 'magatsumi', 2) ? DEVOURS[w.run.evo].reach : gardens[w.run.evo].reach)
/** How high above the ground it still reaches. */
const GARDEN_HIGH = 170

/** Magatsumi's life pool: it heals the player, and the open garden lives off it and feeds it. */
const tend = (w: World) => {
  const { run, player: p } = w
  if (run.blade !== 'magatsumi' || p.state === 'dead') return
  // The final form's health grows and shrinks with the pool. What is gained has to heal first
  if (run.evo === 3 && w.tick % 12 === 0) {
    w.stats = statsOf(run, w.extras)
    run.hp = Math.min(run.hp, w.stats.maxHp)
  }
  const least = floorOf(w)
  const missing = w.stats.maxHp - run.hp
  // Slowly, for as long as there is life to spare
  if (missing > 0 && run.pool > least && w.tick % 12 === 0) {
    const price = PER_HEALTH[run.evo]
    const mends = Math.min(missing, mendsAt(run.evo, run.hp / w.stats.maxHp, run.pool) / 5, (run.pool - least) / price)
    run.hp += mends
    run.pool = Math.max(least, run.pool - Math.ceil(mends * price - 1e-6))
  }
  if (!run.open || w.phase !== 'fight') return
  if (w.tick % 6 === 0) run.pool = Math.max(least, run.pool - PER_SECOND[run.evo] / 10)
  if (run.pool === 0) return closeGarden(w)
  const every = Math.round(GARDEN_EVERY * (run.skills[2] >= 6 ? 0.67 : 1))
  if (w.tick % every !== 0) return
  const { damage, drinks } = gardens[run.evo]
  const last = varied(w, 'magatsumi', 2)
  const patches = spread(w, p.x, footing(w), gardenReach(w))
  const within = living(w).filter((foe) => stoodIn(patches, foe.x, foe.y, GARDEN_HIGH))
  const focus = focusOn(within.length)
  let drunk = 0
  const worn = last ? [...within].sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x)).slice(0, WEARS[run.evo].count) : []
  w.from = 2
  for (const foe of within) {
    if (!hurtFoe(w, foe, { damage: damage * focus * (last ? WEARS[run.evo].cuts : realm(w, 'magatsumi', 2) ? DEVOURS[run.evo].cuts : 1) * (run.skills[2] >= 9 ? 1.3 : 1), quiet: true })) continue
    afflict(foe, 'slowed', 20)
    if (worn.includes(foe)) for (const status of ['slowed', 'cracked'] as const) afflict(foe, status, WEARS[run.evo].lasts)
    // It drinks from the living, too
    if (foe.type.still || drunk === 5) continue
    drunk++
    absorb(w, drinks * focus * (foe.boss ? BOSS_DRINKS[run.evo] : 1) * (run.evo > 0 && last ? WEARS[run.evo].life : 1))
    emit(w, { type: 'burst', kind: 'sap', x: foe.x, y: foe.y + 50, face: 1, r: 0, toX: p.x, toY: p.y + 45 })
  }
  w.from = null
}

/** The final form's cut: straight through everyone, wherever they are, with whatever they hide behind. */
export const sever = (w: World) => {
  const p = w.player
  w.from = 2
  w.hold = Math.max(w.hold, 26)
  emit(w, { type: 'burst', kind: 'sever', x: p.x, y: p.y + 50, face: p.face, r: 0 })
  w.shots = w.shots.filter((shot) => shot.mine)
  // Helpers first, so that nothing keeps their boss from being cut as well
  for (const foe of living(w).sort((a, b) => Number(a.boss) - Number(b.boss))) {
    foe.ward = foe.shield = 0
    hurtFoe(w, foe, { damage: ECLOSION.damage, push: away(w, foe) * 2, lift: 3 })
  }
  w.from = null
}

/** Aka gives back what it swallowed. */
const releaseAka = (w: World) => {
  const p = w.player
  emit(w, { type: 'burst', kind: 'aka', x: p.x, y: p.y + 45, face: p.face, r: 120 })
  // Divine Protection keeps it until it is called on. Otherwise a goldfish goes back to each attacker
  for (const { by, damage } of p.fed) {
    const at = towards(w, p.x, p.y + 50, by)
    addShot(w, { kind: 'return', mine: true, x: p.x + at.x * 40, y: p.y + 50 + at.y * 40, vx: at.x * 13, vy: at.y * 13, w: 46, h: 60, damage: (22 + damage * 2.2) * (realm(w, 'enten', 1) ? 1.25 : 1), life: 80, pierce: true })
  }
  p.fed = []
}

/** Divine Protection turns the attacks it kept into strength. */
export const unleash = (w: World) => {
  const p = w.player
  p.might = 1 + p.stored
  p.stored = 0
  p.boost = 300
  emit(w, { type: 'realm', slot: 1, x: p.x, y: p.y + 45 })
  emit(w, { type: 'burst', kind: 'boost', x: p.x, y: p.y + 45, face: p.face, r: 160 })
}

/** The share of health the black fire takes in the end, what each enemy beaten while it burned takes off that, and the least it is. */
const PRICE = { full: 0.15, off: 0.05, least: 0 } as const

/** The black fire dies down: the last of the damage grows back, and then it takes its price. */
export const burnOut = (w: World) => {
  const p = w.player
  w.run.hp = Math.max(1, (w.run.hp + p.mending) * (1 - Math.max(PRICE.least, PRICE.full - PRICE.off * p.spared)))
  p.mending = 0
  p.flames = 0
  emit(w, { type: 'burst', kind: 'ashes', x: p.x, y: p.y + 45, face: p.face, r: 100 })
}

/** Share of full health that each of the phoenix's pulses heals: twelve of them, or twenty-one once Awakened. */
const EMBERS = 0.02

/** The share of all damage done under Awakened Threefold Veil that comes again as it falls, among everyone left. */
const UNVEILED = 0.3
const unveil = (w: World) => {
  const p = w.player
  const foes = living(w)
  if (!foes.length) return
  emit(w, { type: 'burst', kind: 'cloak', x: p.x, y: p.y + 45, face: p.face, r: 700 })
  const each = ((w.run.damage - p.veil) * UNVEILED) / foes.length
  for (const foe of foes) hurtFoe(w, foe, { damage: each, exact: true, push: away(w, foe) * 6, lift: 6 })
}

/** How many times as fast health comes back while Awakened Skybreak runs through the sword, and with its black lightning. */
const COURSES = { usual: 1.5, black: 2 } as const
const courses = (w: World) => (!imbued(w, 'kuregumo') ? 1 : varied(w, 'kuregumo', 0) ? COURSES.black : COURSES.usual)

/** Called every tick for the parts that last. */
export const sustain = (w: World) => {
  const p = w.player
  tend(w)
  if (w.run.sever > 0) w.run.sever--
  // Every other blade heals by itself, too slowly to be shown
  if (w.run.blade !== 'magatsumi' && p.state !== 'dead' && w.tick % 12 === 0) w.run.hp = Math.min(w.stats.maxHp, w.run.hp + (regenAt(w.run.grade) / 5) * courses(w))
  w.from = 1
  if (p.guard > 0 && --p.guard === 0) releaseAka(w)
  if (p.cloak > 0 && --p.cloak === 0 && realm(w, 'enten', 2)) unveil(w)
  if (p.pollen > 0 && --p.pollen % 60 === 0 && varied(w, 'koyoi', 1)) heal(w, w.stats.maxHp * 0.02 * (united(w) ? UNITED.share : 1))
  if (p.imbue > 0) p.imbue--
  if (p.coil > 0) {
    const { crawls, lashes, ends } = IRON[p.tier]
    if (p.coil % 60 === 0) {
      // Each time is an attack of its own
      p.volleys[1] = w.nextKey++
      if (crawls) for (const way of [1, -1] as const) crawlOut(w, way, crawls)
      if (lashes) centipede(w, lashes)
    }
    // From 100,000 life on it lets go by tightening one last time, harder for every hit its shell took
    if (--p.coil === WREATH.closes && ends) {
      emit(w, { type: 'burst', kind: 'wreath', x: p.x, y: p.y + 45, face: p.face, r: ends.wide })
      wreathe(w, { wide: ends.wide, slash: { ...ends.slash, damage: ends.slash.damage * (1 + GRUDGE.each * Math.min(GRUDGE.most, p.grudge)) } })
    }
  }
  if (p.burst > 0 && --p.burst === 0) centipede(w, ENDLESS.bursts)
  w.from = 0
  if (p.flock > 0 && p.flock-- % 7 === 0) {
    const near = living(w)
    if (near.length) p.swooped += Number(swoop(w, near[(p.flock / 7 | 0) % near.length]!, FLOCK.damage))
    else p.flock = 0
    if (p.swooped === FLOCK.strikes) {
      p.swooped = 0
      p.cooldowns[0] *= FLOCK.left
    }
  }
  w.from = 1
  if (p.hush > 0) {
    p.hush--
    for (const foe of living(w)) foe.status.marked = Math.max(foe.status.marked, 10)
  }
  if (p.night > 0) {
    p.night--
    for (const foe of living(w)) {
      // A boss only slows down
      const held = foe.boss ? 'slowed' : 'stunned'
      foe.status[held] = Math.max(foe.status[held], 2)
    }
    if (p.night === 0) for (const foe of living(w)) hurtFoe(w, foe, { damage: DAWN, push: away(w, foe) * 4, lift: 4 })
  }
  if (p.mask > 0) p.mask--
  if (p.share > 0) {
    p.share--
    // Not through `afflict`, as with the poisoned cup
    for (const foe of living(w)) foe.status.drunk = Math.max(foe.status.drunk, 10)
  }
  if (p.boost > 0 && --p.boost === 0) p.might = 1
  if (p.rime > 0) {
    const reach = 140 + 14 * w.run.skills[1]
    // What freezes on its way here is as good as stopped
    for (let i = freeze(w, reach); i > 0; i--) thaw(w)
    if (--p.rime % 30 === 0)
      for (const foe of living(w))
        if (touches(foe, p.x, p.y + 45, reach, 90)) {
          hurtFoe(w, foe, { damage: 18, quiet: true })
          afflict(foe, 'slowed', 60)
        }
  }
  // The ground is still frozen, and takes hold of whoever broke free
  if (p.glaze > 0 && --p.glaze % GLAZE.every === 0) for (const foe of living(w)) chill(w, foe, 90)
  // The cold of a frozen field
  if (w.tick % 30 === 0 && realm(w, 'kuregumo', 1)) for (const foe of living(w)) if (foe.status.frozen > 0) hurtFoe(w, foe, { damage: 6, quiet: true })
  w.from = 2
  if (p.rain > 0 && --p.rain % 30 === 0)
    for (const foe of living(w)) {
      hurtFoe(w, foe, { damage: 19, quiet: true })
      afflict(foe, 'drenched', 300)
      afflict(foe, 'slowed', 120)
    }
  // And lightning out of it, at whoever has the most left
  if (p.rain > 0 && p.rain % 60 === 0)
    for (const foe of living(w).sort((a, b) => b.hp - a.hp).slice(0, 2)) {
      emit(w, { type: 'burst', kind: 'bolt', x: foe.x, y: foe.y, face: p.face, r: 40 })
      hurtFoe(w, foe, { damage: 20, quiet: true })
      zap(w, foe)
    }
  w.from = 0
  if (p.plumes.length > 0) drift(w)
  w.from = 0
  if (p.venom > 0) {
    p.venom--
    // Not through `afflict`, since bosses don't sober up from this one
    for (const foe of living(w)) foe.status.drunk = Math.max(foe.status.drunk, 10)
  }
  if (p.venom > 0 && p.venom % 30 === 0) for (const foe of living(w)) hurtFoe(w, foe, { damage: 17 * alone(w) * (foe.status.burning > 0 || foe.status.slowed > 0 ? 1.5 : 1), quiet: true })
  w.from = 1
  // Dazed once they have all stumbled over
  if (p.dance > 0 && --p.dance === 0)
    for (const foe of living(w)) {
      hurtFoe(w, foe, { damage: DANCE.dazed * alone(w), lift: 4 })
      afflict(foe, 'stunned', 120)
    }
  w.from = 2
  if (p.rounds > 0 && --p.rounds % 40 === 0) round(w, ...ROUNDS)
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
      if (!black) heal(w, w.stats.maxHp * EMBERS)
      for (const foe of living(w))
        if (touches(foe, p.x, p.y + 45, reach, 90)) {
          hurtFoe(w, foe, { damage: black ? 22 : 9, quiet: true })
          kindle(w, foe, 120)
        }
    }
  }
  w.from = 0
  if (p.echo > 0 && --p.echo === 0) {
    const power = card(w, 'echo') + (w.run.skills[0] >= 6 ? 0.33 : 0)
    // Petals that are repeated add to those before
    if (realm(w, 'koyoi', 0)) send(w, Math.max(1, Math.round(SENDS.count * power)))
    else effects[w.run.blade][0](w, power)
  }
  w.from = null
  if (p.zeal > 0) p.zeal--

  for (const zone of w.zones) {
    zone.t++
    zone.life--
    w.from = zone.from
    if (zone.kind === 'snare') {
      if (Math.abs(p.x - zone.x) < zone.w && Math.abs(p.y - zone.y) < 10) p.slowed = 6
      continue
    }
    if (zone.kind === 'haven') continue
    if (zone.kind === 'wreath') {
      closeIn(w, zone)
      continue
    }
    if (zone.kind === 'tide') {
      if (zone.t === TIDE_WARNS) emit(w, { type: 'burst', kind: 'tide', x: zone.x, y: 0, face: 1, r: zone.w })
      if (zone.t >= TIDE_WARNS && p.y < zone.h && w.phase === 'fight') hurtPlayer(w, zone.damage, p.x)
      continue
    }
    if (zone.kind === 'garden') {
      if (Math.abs(p.x - zone.x) > zone.w || p.y - zone.y > 70 || p.y < zone.y - 10 || p.state === 'dead' || w.phase !== 'fight' || p.safe > 0 || zone.t < 30) continue
      // Standing in it is a bad idea, but never what finishes the player
      if (zone.t % 20 === 0 && w.run.hp > zone.damage) {
        w.run.hp -= zone.damage
        w.tookDamage = true
        const boss = living(w).find((foe) => foe.boss)
        if (boss) {
          boss.hp = Math.min(boss.maxHp, boss.hp + Math.round(boss.maxHp * 0.004))
          emit(w, { type: 'burst', kind: 'sap', x: p.x, y: p.y + 45, face: 1, r: 0, toX: boss.x, toY: boss.y + tall(boss) / 2 })
        }
      }
      continue
    }
    if (zone.kind === 'bed') zone.w = BED.from + (bedReach(w.run.skills[0]) - BED.from) * Math.min(1, zone.t / BED.creeps)
    // On a ledge it goes over the edge, down the side, and on below
    const patches = covered(w, zone)
    if (zone.kind === 'smoke' && caught(patches, zone, p)) p.pollen = Math.max(p.pollen, realm(w, 'koyoi', 1) ? 600 : 300)
    if (zone.kind === 'lily' && realm(w, 'koyoi', 2)) {
      zone.x += (p.x - zone.x) * 0.08
      zone.y += (footing(w) - zone.y) * 0.2
    }
    let fed = false
    for (const foe of living(w)) {
      if (!caught(patches, zone, foe)) continue
      if (zone.kind === 'smoke') {
        afflict(foe, 'slowed', 16)
        afflict(foe, 'blinded', 16)
      }
      if (zone.kind === 'pool') {
        afflict(foe, 'drenched', 300)
        if (foe.perch === null) foe.x += clamp((zone.x - foe.x) * 0.04, -4.5, 4.5) * (foe.boss ? 0.3 : 1)
      }
      if (zone.kind === 'bed') {
        afflict(foe, 'slowed', 16)
        if (foe.lilies === 0) Object.assign(foe, { lilies: BLOOMS.grows + BLOOMS.rests, sown: zone.damage })
        continue
      }
      const every = zone.kind === 'lily' ? LILY : 40
      if (zone.t % every !== every - 1) continue
      fed = hurtFoe(w, foe, { damage: zone.damage * (zone.kind === 'lily' || zone.kind === 'smoke' ? lonely(w, foe) : 1), quiet: zone.kind !== 'lily', lasting: true, push: 0, lift: zone.kind === 'lily' ? 2 : 0 }) || fed
    }
    // Awakened, every strike of the great lily that lands gives some of its price back
    if (fed && zone.kind === 'lily' && realm(w, 'koyoi', 2)) heal(w, w.stats.maxHp * 0.0025)
  }
  w.from = null
  w.zones = w.zones.filter((zone) => zone.life > 0)
}

/** White Requiem's lilies on someone burst. */
export const bloom = (w: World, foe: Foe) => {
  const near = beside(w, foe)
  w.from = 0
  emit(w, { type: 'burst', kind: 'bloom', x: foe.x, y: foe.y + tall(foe) * 0.55, face: 1, r: COMPANY.reach * (near.length ? 1 : 0.7) })
  hurtFoe(w, foe, { damage: foe.sown * (near.length ? 1 : BLOOMS.alone), lasting: true })
  for (const other of near) hurtFoe(w, other, { damage: (BLOOMS.beside * foe.sown) / BLOOMS.damage, lasting: true, push: Math.sign(other.x - foe.x) * 2 })
  w.from = null
}

/** What the first technique does besides, from level 3 on. The words are in rules/growth.ts. */
const signature = (w: World) => {
  const p = w.player
  switch (w.run.blade) {
    case 'enten':
      addShot(w, aimed(w, { kind: 'fish', mine: true, x: p.x + p.face * 40, y: p.y + 48, vx: p.face * 11, w: 26, h: 38, damage: 16, wait: 9, life: 130, pierce: true }, 40))
      break
    case 'kuregumo':
      for (const foe of ahead(w, 5000, 5000).slice(-2)) {
        emit(w, { type: 'burst', kind: 'bolt', x: foe.x, y: foe.y, face: p.face, r: 40 })
        hurtFoe(w, foe, { damage: 14, quiet: true })
        zap(w, foe)
      }
      break
    case 'tobimune':
      for (const foe of ahead(w, 5000, 5000).slice(0, 3)) afflict(foe, 'marked', 240)
      break
    case 'magatsumi':
      for (const foe of ahead(w, 280)) afflict(foe, 'stunned', 45)
      break
    case 'koyoi':
      heal(w, w.stats.maxHp * 0.02)
      break
    case 'kumeyuri':
      {
        const reach = Math.max(460, reachAt(130, w.run.skills[0]))
        for (const foe of ahead(w, reach, reach)) afflict(foe, 'drunk', 240)
      }
  }
}

export const cast = (w: World, slot: Slot) => {
  const { blade, skills } = w.run
  const p = w.player
  const level = skills[slot]
  w.from = slot
  emit(w, { type: 'cast', slot, x: p.x, y: p.y })
  w.casts++
  p.volleys[slot] = w.nextKey++
  techniqueUsed(w)
  const other = varied(w, blade, slot)
  if (other || realm(w, blade, slot)) {
    emit(w, { type: 'realm', slot, x: p.x, y: p.y + 45 })
    ;(other ? variants : trueRealms)[blade][slot](w, 1)
  } else effects[blade][slot](w, 1)
  if (slot === 0) {
    if (level >= 3) signature(w)
    if (level >= 6 || (has(w, 'echo') && !other && (blade === 'koyoi' || !realm(w, blade, 0)))) p.echo = 20
  }
  if (slot === 1) {
    if (level >= 3) heal(w, w.stats.maxHp * 0.04)
    if (level >= 6) p.safe = Math.max(p.safe, 40)
    if (level >= 9 && !united(w)) p.cooldowns[0] = 0
  }
  // The garden's own are in `tend`
  if (slot === 2 && blade !== 'magatsumi') {
    if (level >= 3) p.cooldowns = [0, 0]
    if (level >= 6) p.zeal = 480
    if (level >= 9) p.gauge = Math.max(p.gauge, 25)
  }
  w.from = null
}
