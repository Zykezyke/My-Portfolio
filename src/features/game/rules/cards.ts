import { draw, roll, type Rng } from './rng.ts'
import type { Blade } from '../../../content/sections.ts'
import { realmsLeft, type RealmId } from './realms.ts'
import { EXTRA_EVERY, growth } from './growth.ts'
import { power } from './steady.ts'

/* Cards offered between levels, one for every five of the player's own. Stat cards stack without limit, each copy adding less than the
   one before. Technique cards are unique, and five can be equipped. True Realms are in realms.ts. */

export const MAX_TECHNIQUES = 5

export const statCards = {
  vigor: { name: 'Vigor', does: 'More health' },
  edge: { name: 'Edge', does: 'More damage' },
  stride: { name: 'Stride', does: 'Faster movement' },
  mend: { name: 'Mend', does: 'More healing after each level and enemy' },
  guard: { name: 'Guard', does: 'Less damage taken' },
  focus: { name: 'Focus', does: 'Shorter technique cooldowns' },
} as const
export type StatId = keyof typeof statCards
export type StatCounts = Record<StatId, number>
export const statIds = Object.keys(statCards) as StatId[]

export type ExtraId = 'reach' | 'sharp' | 'swift' | 'tough' | 'quick' | 'gauge' | 'leech' | 'ember' | 'chill' | 'crit' | 'linger' | 'shock' | 'wise'

interface TechniqueCard {
  name: string
  /** `{}` stands for its number, which grows as the card is trained. */
  does: string
  /** The number at level 1, what each further level adds, and how it reads. */
  value: readonly [number, number]
  unit: '%' | 's' | 'n'
  /** What it gains at levels 3 and 6. The words are in growth.ts. */
  extras: readonly [ExtraId, ExtraId]
  /** Which kind it is, for those built around parrying or the combo. */
  about?: 'parry' | 'combo'
}

/** The numbers are what the cards say. */
export const techniqueCards = {
  'long-cut': { name: 'Long Cut', does: 'Slashes reach {} further.', value: [0.25, 0.05], unit: '%', extras: ['reach', 'sharp'] },
  'third-wave': { name: 'Third Wave', does: 'The third slash of a combo throws a flying cut for {} damage.', value: [12, 4], unit: 'n', extras: ['sharp', 'crit'] },
  echo: { name: 'Echo', does: 'Your first technique repeats at {} strength.', value: [0.4, 0.1], unit: '%', extras: ['quick', 'gauge'] },
  'quick-sheath': { name: 'Quick Sheath', does: 'Each defeated enemy takes {} off your cooldowns.', value: [0.5, 0.15], unit: 's', extras: ['quick', 'leech'] },
  'falling-star': { name: 'Falling Star', does: 'Slashing downwards in the air drops you hard and shakes the ground for {} damage.', value: [22, 6], unit: 'n', extras: ['sharp', 'shock'] },
  'ghost-step': { name: 'Ghost Step', does: 'Dashing through enemies cuts them for {} damage.', value: [13, 5], unit: 'n', extras: ['swift', 'crit'] },
  'second-step': { name: 'Second Step', does: 'Dash twice before it needs to recover, which takes {} less time.', value: [0.1, 0.08], unit: '%', extras: ['swift', 'shock'] },
  'sky-step': { name: 'Sky Step', does: 'Jump a third time in the air. Slashes in the air do {} more damage.', value: [0.1, 0.05], unit: '%', extras: ['swift', 'sharp'] },
  'thorn-guard': { name: 'Thorn Guard', does: 'Getting hit bursts back at everyone close for {} damage.', value: [16, 6], unit: 'n', extras: ['tough', 'shock'] },
  'ember-edge': { name: 'Ember Edge', does: 'Slashes set enemies on fire for {}.', value: [3, 0.5], unit: 's', extras: ['sharp', 'ember'] },
  'frost-edge': { name: 'Frost Edge', does: 'Slashes slow enemies for {}.', value: [2, 0.5], unit: 's', extras: ['tough', 'chill'] },
  'steam-burst': { name: 'Steam Burst', does: 'Hitting an enemy that is both burning and slowed or frozen makes steam that does {} damage to everyone near.', value: [16, 6], unit: 'n', extras: ['ember', 'chill'] },
  'fifth-spark': { name: 'Fifth Spark', does: 'Every fifth slash that lands jumps to another enemy for {} damage.', value: [12, 5], unit: 'n', extras: ['crit', 'gauge'] },
  overflow: { name: 'Overflow', does: 'The special gauge fills {} faster.', value: [0.35, 0.07], unit: '%', extras: ['gauge', 'quick'] },
  'last-stand': { name: 'Last Stand', does: 'Below 30% health, you deal {} more damage.', value: [0.4, 0.1], unit: '%', extras: ['tough', 'leech'] },
  'red-thread': { name: 'Red Thread', does: 'Every tenth hit in a combo heals {} of your health.', value: [0.03, 0.007], unit: '%', extras: ['leech', 'linger'], about: 'combo' },
  'opening-cut': { name: 'Opening Cut', does: 'Hitting an enemy that is about to attack does {} more damage.', value: [0.6, 0.12], unit: '%', extras: ['crit', 'sharp'] },
  'mirror-edge': { name: 'Mirror Edge', does: 'A parry cuts everyone close to you for {} damage.', value: [22, 7], unit: 'n', extras: ['shock', 'sharp'], about: 'parry' },
  'open-palm': { name: 'Open Palm', does: 'You have {} more time to parry.', value: [0.6, 0.12], unit: '%', extras: ['tough', 'quick'], about: 'parry' },
  'second-wind': { name: 'Second Wind', does: 'A parry heals {} of your health.', value: [0.04, 0.01], unit: '%', extras: ['leech', 'tough'], about: 'parry' },
  riposte: { name: 'Riposte', does: 'Slashes in the second after a parry do {} more damage.', value: [1, 0.2], unit: '%', extras: ['sharp', 'crit'], about: 'parry' },
  'iron-stance': { name: 'Iron Stance', does: 'Blocking stops {} of the damage.', value: [0.94, 0.01], unit: '%', extras: ['tough', 'shock'], about: 'parry' },
  'turning-tide': { name: 'Turning Tide', does: 'A parry takes {} off your cooldowns.', value: [1.5, 0.3], unit: 's', extras: ['quick', 'gauge'], about: 'parry' },
  'still-water': { name: 'Still Water', does: 'A parry slows every enemy for {}.', value: [2, 0.4], unit: 's', extras: ['chill', 'tough'], about: 'parry' },
  'long-shadow': { name: 'Long Shadow', does: 'A dash leaves your shadow behind, which cuts a moment later for {} damage.', value: [17, 6], unit: 'n', extras: ['swift', 'sharp'] },
  crescendo: { name: 'Crescendo', does: 'Each hit of a combo adds 1% damage, up to {}.', value: [0.3, 0.06], unit: '%', extras: ['linger', 'sharp'], about: 'combo' },
  'final-cut': { name: 'Final Cut', does: 'Enemies below a quarter of their health take {} more damage.', value: [0.5, 0.1], unit: '%', extras: ['crit', 'leech'] },
  kindling: { name: 'Kindling', does: 'Burning enemies burst when beaten for {} damage and set others on fire.', value: [15, 5], unit: 'n', extras: ['ember', 'sharp'] },
  shatter: { name: 'Shatter', does: 'Frozen and stunned enemies take {} more damage.', value: [0.4, 0.08], unit: '%', extras: ['chill', 'crit'] },
  'first-breath': { name: 'First Breath', does: 'Every level starts with your special gauge at least {} full.', value: [0.5, 0.08], unit: '%', extras: ['gauge', 'wise'] },
  'iron-will': { name: 'Iron Will', does: 'Once a level, a hit that would beat you leaves you standing with {} of your health.', value: [0.05, 0.05], unit: '%', extras: ['tough', 'leech'] },
  'swallow-cut': { name: 'Swallow Cut', does: 'Slashes in the air do {} more damage.', value: [0.5, 0.1], unit: '%', extras: ['swift', 'crit'] },
  'back-cut': { name: 'Back Cut', does: 'Slashes from behind do {} more damage.', value: [0.35, 0.08], unit: '%', extras: ['swift', 'sharp'] },
  'open-sleeve': { name: 'Open Sleeve', does: 'Your second technique is ready {} sooner.', value: [0.33, 0.04], unit: '%', extras: ['quick', 'wise'] },
  'heavy-hand': { name: 'Heavy Hand', does: 'Slashes push further and stagger enemies {} faster.', value: [0.5, 0.12], unit: '%', extras: ['reach', 'shock'] },
  encore: { name: 'Encore', does: 'Your combo multiplies your score {} more.', value: [0.5, 0.1], unit: '%', extras: ['linger', 'wise'], about: 'combo' },
  momentum: { name: 'Momentum', does: 'Each combo rank makes you {} faster, and your techniques come back that much sooner.', value: [0.03, 0.006], unit: '%', extras: ['swift', 'quick'], about: 'combo' },
  'long-breath': { name: 'Long Breath', does: 'Your combo lasts {} longer.', value: [0.6, 0.12], unit: '%', extras: ['linger', 'gauge'], about: 'combo' },
  unbroken: { name: 'Unbroken', does: 'Your combo survives two more hits, and each costs it {} less time.', value: [0.5, 0.1], unit: '%', extras: ['tough', 'linger'], about: 'combo' },
  'fever-pitch': { name: 'Fever Pitch', does: 'From combo rank C, every slash throws a flying cut for {} damage.', value: [10, 4], unit: 'n', extras: ['reach', 'crit'], about: 'combo' },
  'grand-finale': { name: 'Grand Finale', does: 'Your special hits up to {} harder, the longer your combo is.', value: [0.6, 0.12], unit: '%', extras: ['gauge', 'sharp'], about: 'combo' },
  applause: { name: 'Applause', does: 'Reaching a new combo rank heals {} of your health and fills a tenth of your gauge.', value: [0.05, 0.01], unit: '%', extras: ['leech', 'gauge'], about: 'combo' },
} as const satisfies Record<string, TechniqueCard>
export type TechniqueCardId = keyof typeof techniqueCards
export const techniqueCardIds = Object.keys(techniqueCards) as TechniqueCardId[]

/** How high each held card has been trained. Those not listed are at 1. */
export type CardLevels = Partial<Record<TechniqueCardId, number>>

/** The card's number at a level. */
export const valueOf = (id: TechniqueCardId, level: number) => {
  const [base, step] = techniqueCards[id].value
  return base + step * (level - 1)
}
/** What a card does at a level, in words. */
export const cardText = (id: TechniqueCardId, level = 1) => {
  const { does, unit } = techniqueCards[id]
  const value = valueOf(id, level)
  const short = (n: number) => String(Math.round(n * 10) / 10)
  return does.replace('{}', unit === '%' ? `${short(value * 100)}%` : unit === 's' ? `${short(value)} seconds` : short(value))
}

/** How many times each small effect is at work, from cards trained far enough. */
export const extrasOf = (techniques: readonly TechniqueCardId[], levels: CardLevels) => {
  const found: Partial<Record<ExtraId, number>> = {}
  for (const id of techniques)
    techniqueCards[id].extras.forEach((extra, i) => {
      if ((levels[id] ?? 1) >= EXTRA_EVERY * (i + 1)) found[extra] = (found[extra] ?? 0) + 1
    })
  return found
}

export type Card = { type: 'stat'; id: StatId } | { type: 'technique'; id: TechniqueCardId } | { type: 'realm'; id: RealmId }

export const noStats = (): StatCounts => ({ vigor: 0, edge: 0, stride: 0, mend: 0, guard: 0, focus: 0 })

/** Approaches `cap` as copies add up: each closes the same share of what's left. */
const towards = (cap: number, copies: number, share: number) => cap * (1 - power(1 - share, copies))

export interface Stats {
  maxHp: number
  /** Multipliers, except `mend`, which is a share of full health healed after a level. */
  damage: number
  speed: number
  mend: number
  /** Share of damage that gets through. */
  taken: number
  cooldown: number
}

/** What the cards and the player's own level come to. */
export const deriveStats = (counts: StatCounts, grade = 1, small: Partial<Record<ExtraId, number>> = {}): Stats => {
  const { health, damage } = growth(grade)
  return {
    maxHp: Math.round((100 + towards(200, counts.vigor, 0.15)) * health),
    damage: (1 + towards(1.8, counts.edge, 0.14)) * damage * (1 + 0.07 * (small.sharp ?? 0)),
    speed: 1 + towards(0.4, counts.stride, 0.2) + 0.05 * (small.swift ?? 0),
    mend: 0.16 + towards(0.44, counts.mend, 0.22),
    taken: (1 - towards(0.6, counts.guard, 0.16)) * power(0.95, small.tough ?? 0),
    cooldown: (1 - towards(0.5, counts.focus, 0.2)) * power(0.94, small.quick ?? 0),
  }
}

/** How often an offer has a True Realm in it, after a normal level and after a boss. */
const REALM_ODDS = [0.05, 0.14] as const

export interface Owned {
  blade: Blade
  techniques: readonly TechniqueCardId[]
  realms: readonly RealmId[]
}

/** The ability card that is sure to be a True Realm. Techniques and True Realms both count. */
const SURE_REALM = 5

/**
 * Three different cards. Beating a boss makes them all techniques, while there are any left.
 * One of them is now and then a True Realm. With four ability cards held, every ability card on offer
 * is one, so the fifth is sure to be.
 */
export const offerCards = (rng: Rng, { blade, techniques, realms }: Owned, afterBoss: boolean): Card[] => {
  const left = techniqueCardIds.filter((id) => !techniques.includes(id))
  const asleep = realmsLeft(blade, realms)
  const lucky = roll(rng) < REALM_ODDS[afterBoss ? 1 : 0]
  const held = techniques.length + realms.length
  // Older saved runs can hold more without one
  const due = asleep.length > 0 && (held === SURE_REALM - 1 || (held >= SURE_REALM && realms.length === 0))
  const found: Card[] = lucky || due ? draw(rng, asleep, due && afterBoss ? 3 : 1).map((id) => ({ type: 'realm', id })) : []
  let count = 0
  if (!due) for (let i = found.length; i < 3; i++) if (afterBoss || roll(rng) < 0.7) count++
  found.push(...draw(rng, left, count).map((id): Card => ({ type: 'technique', id })))
  return [...found, ...draw(rng, statIds, 3 - found.length).map((id): Card => ({ type: 'stat', id }))]
}
