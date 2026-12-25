import type { GiftKind } from '../sim/types.ts'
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
  /** What waits on the highest ledges, for whoever climbs them. */
  gifts: { x: number; y: number; kind: GiftKind }[]
}
export interface LevelPlan {
  level: number
  kind: LevelKind
  boss: BossId | null
  /** Which backdrop, and the hour and weather over it. */
  scene: number
  mood: Mood
  /** Width of each stretch. The player is held inside the one being fought over. */
  wide: number
  stretches: Stretch[]
}

const costs: Record<CommonId, number> = { blade: 1, bow: 1.4, runner: 1.6, spear: 1.6, shield: 2, seeker: 2, banner: 2.6, mage: 2.6, brute: 4 }
const firstMet: Record<CommonId, number> = { blade: 1, bow: 2, runner: 3, spear: 5, shield: 7, seeker: 9, banner: 11, mage: 13, brute: 15 }
/** How many of a kind fit in a wave before it stops being fair. */
const most: Partial<Record<CommonId, number>> = { seeker: 2, banner: 1, mage: 2, brute: 1, shield: 3 }
/** Archers are rare to begin with: few in a wave, and picked less often than the rest. */
const ARCHERS_RARE = 15
const mostOf = (id: CommonId, level: number) => (id === 'bow' ? (level < 9 ? 1 : level < ARCHERS_RARE ? 2 : 3) : (most[id] ?? 99))
const oftenOf = (id: CommonId, level: number) => (id === 'bow' && level < ARCHERS_RARE ? 1 : 4)
const traitFrom: Record<Trait, number> = { swift: 9, warded: 14, cinder: 19 }
const elites = (Object.keys(foes) as FoeId[]).filter((id): id is EliteId => foes[id].name !== undefined)

/** Groups that ask for more than one answer. A wave starts with one of these, and fills up with others. */
const squads: readonly { from: number; who: readonly CommonId[] }[] = [
  { from: 4, who: ['runner', 'blade', 'blade'] },
  { from: 6, who: ['runner', 'bow'] },
  { from: 7, who: ['shield', 'spear', 'blade'] },
  { from: 8, who: ['shield', 'runner', 'spear'] },
  { from: 9, who: ['seeker', 'spear', 'blade'] },
  { from: 11, who: ['banner', 'blade', 'blade', 'blade'] },
  { from: 12, who: ['shield', 'bow', 'bow'] },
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
 * What enemies gain besides, to keep up with a blade whose techniques awaken early: nothing on the first levels, and all of it once
 * most runs have all three. Only a little at a time, so a run without any is never suddenly behind.
 */
const STIRRED = { after: 5, over: 10, hp: 0.22, damage: 0.28 } as const
const stirred = (level: number) => Math.min(1, Math.max(0, (level - STIRRED.after) / STIRRED.over))

/**
 * Enemies and bosses get tougher with every level, a little faster the later it is. The player's own
 * levels and cards keep up for a long time, but not forever: otherwise a strong run would never end.
 */
export const toughness = (level: number) => ({
  hp: (1 + 0.095 * (level - 1)) * power(1.024, level - 1) * (1 + STIRRED.hp * stirred(level)),
  damage: (1 + 0.055 * (level - 1)) * power(1.016, level - 1) * (1 + STIRRED.damage * stirred(level)),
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
  while (spend >= 1 && wave.length < cap) add(pick(rng, known.filter((id) => costs[id] <= spend + 0.7 && wave.filter((one) => one === id).length < mostOf(id, level)).flatMap((id) => Array.from({ length: oftenOf(id, level) }, () => id))))
  return wave.map((id) => spawn(rng, level, id))
}

/** Shapes of ledges, about 520 wide each. Low ones are one jump up, the next tier a second, and what waits on top is worth it. */
const shapes: readonly (readonly (readonly [x: number, y: number, w: number])[])[] = [
  // Stairs up to a lookout
  [[-170, 100, 190], [10, 204, 170], [190, 306, 180]],
  // Two towers with a gap to leap
  [[-180, 106, 170], [-190, 214, 130], [180, 106, 170], [190, 214, 130]],
  // A long bridge over the fight, with a step at each end
  [[-240, 102, 130], [0, 204, 330], [240, 102, 130]],
  // A broad terrace with a roof
  [[0, 98, 380], [40, 208, 170]],
  // Stones across
  [[-200, 112, 130], [-20, 198, 130], [160, 112, 140]],
  // A tall post beside a low step
  [[-90, 100, 210], [110, 212, 120], [-40, 316, 130]],
]
const giftKinds: readonly GiftKind[] = ['heal', 'gauge', 'might']

const top = (ledges: readonly Ledge[]) => ledges.reduce((high, ledge) => (ledge.y > high.y ? ledge : high))

/** Shapes side by side over the stretch, each one different, with open ground left between some of them. */
const makeLedges = (rng: Rng, wide: number): Pick<Stretch, 'ledges' | 'gifts'> => {
  const places = Math.floor(wide / 560)
  const open = places > 2 ? Math.floor(roll(rng) * places) : -1
  const ledges: Ledge[] = []
  const tops: Ledge[] = []
  draw(rng, shapes, places).forEach((shape, i) => {
    if (i === open) return
    const flip = roll(rng) < 0.5 ? -1 : 1
    const middle = (wide * (i + 0.5)) / places + between(rng, -20, 20)
    const own = shape.map(([x, y, w]) => ({ x: Math.round(middle + x * flip), y: y + Math.round(between(rng, -5, 6)), w }))
    ledges.push(...own)
    tops.push(top(own))
  })
  return { ledges, gifts: draw(rng, tops, 1 + (tops.length > 2 ? 1 : 0)).map(({ x, y }) => ({ x, y, kind: pick(rng, giftKinds) })) }
}

/** Bosses are fought in the same few places, with somewhere to stand on both sides when the ground isn't safe. */
const arenas: readonly (readonly (readonly [x: number, y: number, w: number])[])[] = [
  [[0.18, 102, 230], [0.5, 208, 250], [0.82, 102, 230]],
  [[0.16, 104, 200], [0.36, 206, 170], [0.64, 206, 170], [0.84, 104, 200]],
  [[0.27, 100, 270], [0.73, 100, 270], [0.5, 214, 160]],
]
const makeArena = (rng: Rng, wide: number): Pick<Stretch, 'ledges' | 'gifts'> => {
  const ledges = pick(rng, arenas).map(([x, y, w]) => ({ x: Math.round(wide * x), y, w }))
  const { x, y } = top(ledges)
  return { ledges, gifts: [{ x, y, kind: 'heal' }] }
}

/** The hour and the weather. */
export type Mood = 'day' | 'dusk' | 'rain' | 'night' | 'mist'
const moods: readonly Mood[] = ['day', 'dusk', 'mist', 'night', 'rain']
/** Places in the order they are passed through. The numbers are those of the backdrops in view/art.ts. */
const journey = [0, 5, 1, 6, 2, 7, 3, 8] as const

/** Somewhere new every second level, and by the time a place comes back it is another hour there. */
const placeOf = (level: number) => {
  const leg = Math.floor((level - 1) / 2)
  return { scene: journey[leg % journey.length]!, mood: moods[(leg + Math.floor(leg / journey.length)) % moods.length]! }
}

/** Past the right end of a normal level: how far off its gate stands, and how much ground there is in all. */
const GATE = 420
export const YARD = 760
/** Where the level is left on foot: at the gate, or at the end of the empty field. Bosses have no such place. */
export const exitOf = ({ kind, stretches, wide }: LevelPlan) => stretches.length * wide + (kind === 'meadow' ? -150 : GATE)

export const planLevel = (rng: Rng, level: number): LevelPlan => {
  const kind = levelKind(level)
  const boss = bossFor(level)
  const place = placeOf(level)
  if (kind === 'special') return { level, kind, boss, scene: place.scene, mood: 'night', wide: 1560, stretches: [{ waves: [[]], ledges: [], gifts: [] }] }
  if (boss) return { level, kind, boss, ...place, wide: 1560, stretches: [{ waves: [[]], ...makeArena(rng, 1560) }] }
  if (kind === 'meadow') return { level, kind, boss, scene: place.scene, mood: 'day', wide: 2600, stretches: [{ waves: [], ledges: [], gifts: [] }] }
  const count = level < 4 ? 1 : 2
  const waves = level < 10 ? 2 : 3
  const wide = 1680 + Math.min(720, level * 24)
  const spend = (budget(level) * crowding(level)) / waves
  const stretches = Array.from({ length: count }, () => ({
    waves: Array.from({ length: waves }, () => makeWave(rng, level, spend * between(rng, 0.85, 1.15))),
    ...makeLedges(rng, wide),
  }))
  if (roll(rng) < eliteOdds(level)) stretches.at(-1)!.waves.at(-1)!.push({ id: pick(rng, elites), traits: [] })
  return { level, kind, boss, ...place, wide, stretches }
}
