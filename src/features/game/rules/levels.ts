import { bosses, foes, type BossId, type CommonId, type EliteId, type FoeId, type Trait } from './foes.ts'
import { between, draw, pick, roll, type Rng } from './rng.ts'
import { power } from './steady.ts'

/** The most of the field the view shows at once. */
export const STAGE = 1120

export type LevelKind = 'normal' | 'boss' | 'special' | 'meadow'

/** The Peerless One waits on level 25, every 50 levels after that, and on every hundredth. */
export const isShadow = (level: number) => level % 50 === 25 || (level > 0 && level % 100 === 0)
/** The last level before this one that belonged to it, or 0. */
const shadowBefore = (level: number) => {
  let last = level - 1
  while (last > 0 && !isShadow(last)) last--
  return last
}

/** A boss every ten levels, counted afresh after each meeting with the Shadow. The level before the Shadow is empty. */
export const levelKind = (level: number): LevelKind =>
  isShadow(level) ? 'special' : isShadow(level + 1) ? 'meadow' : (level - shadowBefore(level)) % 10 === 0 ? 'boss' : 'normal'
export const isBossLevel = (level: number) => ['boss', 'special'].includes(levelKind(level))

/** Bosses take turns in this order. */
const order = (Object.keys(bosses) as BossId[]).filter((id) => bosses[id].tier === 'boss')

/** How many bosses wait on the levels before this one. */
const bossesBefore = (level: number) => {
  let count = 0
  for (let l = 1; l < level; l++) if (isBossLevel(l)) count++
  return count
}

export const bossFor = (level: number): BossId | null => {
  const kind = levelKind(level)
  if (kind === 'special') return 'shadow'
  if (kind !== 'boss') return null
  let met = 0
  for (let l = 1; l < level; l++) if (levelKind(l) === 'boss') met++
  return order[met % order.length]!
}

/** The fight's music. It changes after every boss, and bosses have their own. */
export const musicFor = (level: number) => {
  const kind = levelKind(level)
  if (kind === 'special') return 'shadow-loop'
  if (kind === 'meadow') return 'meadow-loop'
  const met = bossesBefore(level)
  if (kind === 'boss') return met % 2 ? 'boss-loop-2' : 'boss-loop'
  return ['trial-loop', 'trial-loop-2', 'trial-loop-3', 'trial-loop-4'][met % 4]!
}

/** How much fuller than usual a level is: the one before a boss, and the four before an empty one. */
export const crowding = (level: number) => {
  if (levelKind(level) !== 'normal') return 1
  const quiet = [1, 2, 3, 4].some((n) => levelKind(level + n) === 'meadow')
  const last = isBossLevel(level + 1) || levelKind(level + 1) === 'meadow'
  return (last ? 1.6 : 1) * (quiet ? 1.35 : 1)
}

export interface Spawn {
  id: FoeId
  traits: Trait[]
}
export interface Ledge {
  x: number
  y: number
  w: number
}
export interface Stretch {
  waves: Spawn[][]
  ledges: Ledge[]
}
export interface LevelPlan {
  level: number
  kind: LevelKind
  boss: BossId | null
  /** Which backdrop. It changes every five levels. */
  scene: number
  /** Width of each stretch. The player is held inside the one being fought over. */
  wide: number
  stretches: Stretch[]
}

const costs: Record<CommonId, number> = { blade: 1, bow: 1.4, runner: 1.6, spear: 1.6, shield: 2, seeker: 2, banner: 2.6, mage: 2.6, brute: 4 }
const firstMet: Record<CommonId, number> = { blade: 1, bow: 2, runner: 4, spear: 5, shield: 7, seeker: 9, banner: 11, mage: 13, brute: 15 }
/** How many of a kind fit in a wave before it stops being fair. */
const most: Partial<Record<CommonId, number>> = { bow: 3, seeker: 2, banner: 1, mage: 2, brute: 1, shield: 3 }
const traitFrom: Record<Trait, number> = { swift: 9, warded: 14, cinder: 19 }
const elites = (Object.keys(foes) as FoeId[]).filter((id): id is EliteId => foes[id].name !== undefined)

/** Groups that ask for more than one answer. A wave starts with one of these, and fills up with others. */
const squads: readonly { from: number; who: readonly CommonId[] }[] = [
  { from: 4, who: ['runner', 'bow'] },
  { from: 7, who: ['shield', 'bow', 'bow'] },
  { from: 8, who: ['shield', 'runner', 'spear'] },
  { from: 9, who: ['seeker', 'spear', 'blade'] },
  { from: 11, who: ['banner', 'blade', 'blade', 'blade'] },
  { from: 13, who: ['mage', 'shield', 'runner'] },
  { from: 14, who: ['banner', 'runner', 'runner', 'seeker'] },
  { from: 16, who: ['brute', 'mage', 'runner'] },
  { from: 18, who: ['shield', 'shield', 'mage', 'seeker'] },
  { from: 21, who: ['banner', 'brute', 'bow', 'seeker'] },
  { from: 26, who: ['banner', 'shield', 'shield', 'mage', 'runner'] },
]

/** How much one stretch spends on enemies. Rises quickly at first, then slowly forever. */
export const budget = (level: number) => 5 + 13 * (1 - power(0.945, level)) + level * 0.09

/**
 * Enemies and bosses get tougher with every level, a little faster the later it is. The player's own
 * levels and training keep up for a long time, but not forever: otherwise a strong run would never end.
 */
export const toughness = (level: number) => ({
  hp: (1 + 0.08 * (level - 1)) * power(1.026, level - 1),
  damage: (1 + 0.045 * (level - 1)) * power(1.017, level - 1),
})
/** How much sooner enemies strike, and how much faster they move. */
export const pace = (level: number) => ({ windup: Math.max(0.68, 1 - level * 0.006), speed: Math.min(1.35, 1 + level * 0.006) })

/** How many enemies may be attacking at once. */
export const attackers = (level: number) => Math.min(6, 2 + Math.floor(level / 8))

/** How likely one of the rare strong enemies comes along. */
export const eliteOdds = (level: number) => (level < 8 ? 0 : Math.min(0.3, 0.1 + level * 0.004))

const spawn = (rng: Rng, level: number, id: FoeId): Spawn => {
  const allowed = (Object.keys(traitFrom) as Trait[]).filter((trait) => level >= traitFrom[trait])
  const chance = Math.min(0.5, (level - 6) * 0.02)
  const count = allowed.length && roll(rng) < chance ? (level > 40 && roll(rng) < 0.35 ? 2 : 1) : 0
  return { id, traits: draw(rng, allowed, count) }
}

const makeWave = (rng: Rng, level: number, spend: number): Spawn[] => {
  const known = (Object.keys(costs) as CommonId[]).filter((id) => level >= firstMet[id])
  const cap = Math.min(14, 5 + Math.floor(level / 4))
  const wave: CommonId[] = []
  const add = (id: CommonId) => {
    wave.push(id)
    spend -= costs[id]
  }
  const fits = squads.filter(({ from, who }) => level >= from && who.reduce((sum, id) => sum + costs[id], 0) <= spend + 0.5)
  // The newest groups come most
  if (fits.length && roll(rng) < 0.6) for (const id of pick(rng, fits.slice(-5)).who) add(id)
  while (spend >= 1 && wave.length < cap) add(pick(rng, known.filter((id) => costs[id] <= spend + 0.7 && wave.filter((one) => one === id).length < (most[id] ?? 99))))
  return wave.map((id) => spawn(rng, level, id))
}

/** Steps to fight from, spread over the stretch. High ones only ever stand above a low one's reach. */
const makeLedges = (rng: Rng, wide: number): Ledge[] => {
  const places = Math.floor(wide / 420)
  const found: Ledge[] = []
  for (let i = 0; i < places; i++) {
    if (roll(rng) < 0.3) continue
    const x = Math.round((wide * (i + 0.5)) / places + between(rng, -60, 60))
    const low = { x, y: Math.round(between(rng, 92, 112)), w: Math.round(between(rng, 180, 270)) }
    found.push(low)
    if (roll(rng) < 0.4) found.push({ x: x + Math.round(between(rng, -90, 90)), y: low.y + Math.round(between(rng, 92, 108)), w: Math.round(between(rng, 150, 210)) })
  }
  return found
}

export const planLevel = (rng: Rng, level: number): LevelPlan => {
  const kind = levelKind(level)
  const boss = bossFor(level)
  const scene = Math.floor((level - 1) / 5) % 4
  if (boss) return { level, kind, boss, scene, wide: 1560, stretches: [{ waves: [[]], ledges: kind === 'special' ? [] : makeLedges(rng, 1560).filter(({ y }) => y < 130) }] }
  if (kind === 'meadow') return { level, kind, boss, scene, wide: 2600, stretches: [{ waves: [], ledges: [] }] }
  const count = level < 4 ? 1 : 2
  const waves = level < 10 ? 2 : 3
  const wide = 1680 + Math.min(720, level * 24)
  const spend = (budget(level) * crowding(level)) / waves
  const stretches = Array.from({ length: count }, () => ({
    waves: Array.from({ length: waves }, () => makeWave(rng, level, spend * between(rng, 0.85, 1.15))),
    ledges: makeLedges(rng, wide),
  }))
  if (roll(rng) < eliteOdds(level)) stretches.at(-1)!.waves.at(-1)!.push({ id: pick(rng, elites), traits: [] })
  return { level, kind, boss, scene, wide, stretches }
}
