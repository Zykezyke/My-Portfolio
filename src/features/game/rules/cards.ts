import { draw, roll, type Rng } from './rng.ts'
import type { Blade } from '../../../content/sections.ts'
import { pairedWith, realmsLeft, type RealmId } from './realms.ts'
import { AWAKENED, CARD_CAP, CARD_EXTRAS, growth, MASTERED, SKILL_CAP, skillsAt } from './growth.ts'
import { grownHealth } from './pool.ts'
import { power } from './steady.ts'

/* Cards offered between levels, one for every four of the player's own. Stat cards come once five ability cards are held, and stack without limit,
   each copy adding less than the one before. Five different technique cards can be held, and copies of one stack up to a cap. True Realms are in realms.ts. */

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
  /** `{}` stands for its number, which grows with every copy. */
  does: string
  /** The number with one copy, what each further one adds, and how it reads. */
  value: readonly [number, number]
  unit: '%' | 's' | 'n'
  /** What it gains at 3 and 5 copies. The words are in growth.ts. */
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
  'second-step': { name: 'Second Step', does: 'Dash once more before you need to recover, which takes {} less time.', value: [0.1, 0.08], unit: '%', extras: ['swift', 'shock'] },
  'sky-step': { name: 'Sky Step', does: 'Jump a third time in the air. Slashes in the air do {} more damage.', value: [0.1, 0.05], unit: '%', extras: ['swift', 'sharp'] },
  'thorn-guard': { name: 'Thorn Guard', does: 'Getting hit bursts back at everyone close for {} damage.', value: [16, 6], unit: 'n', extras: ['tough', 'shock'] },
  'ember-edge': { name: 'Ember Edge', does: 'Slashes set enemies on fire for {}.', value: [3, 0.5], unit: 's', extras: ['sharp', 'ember'] },
  'frost-edge': { name: 'Frost Edge', does: 'Slashes slow enemies for {}.', value: [2, 0.5], unit: 's', extras: ['tough', 'chill'] },
  'steam-burst': { name: 'Steam Burst', does: 'Hitting a burning enemy that is also slowed, frozen, drunk, zapped or blinded makes steam that does {} damage to everyone near.', value: [16, 6], unit: 'n', extras: ['ember', 'chill'] },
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
  'long-shadow': { name: 'Long Shadow', does: 'A dash leaves a cut hanging along its way. Half a second later it slashes everyone on it for {} damage.', value: [17, 6], unit: 'n', extras: ['swift', 'sharp'] },
  crescendo: { name: 'Crescendo', does: 'Each hit of a combo adds 1% damage, up to {}.', value: [0.3, 0.06], unit: '%', extras: ['linger', 'sharp'], about: 'combo' },
  'final-cut': { name: 'Final Cut', does: 'Enemies below a quarter of their health take {} more damage.', value: [0.5, 0.1], unit: '%', extras: ['crit', 'leech'] },
  kindling: { name: 'Kindling', does: 'Burning enemies burst when beaten for {} damage and set others on fire.', value: [15, 5], unit: 'n', extras: ['ember', 'sharp'] },
  shatter: { name: 'Shatter', does: 'Frozen, stunned, drunk, zapped and blinded enemies take {} more damage.', value: [0.4, 0.08], unit: '%', extras: ['chill', 'crit'] },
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

/** How many copies of each held card there are. Those not listed have one. */
export type CardStacks = Partial<Record<TechniqueCardId, number>>

/** The card's number with so many copies. */
export const valueOf = (id: TechniqueCardId, copies: number) => {
  const [base, step] = techniqueCards[id].value
  return base + step * (copies - 1)
}
/** What the gauge's cards do for Magatsumi, which has a life pool instead. */
const pooled: Partial<Record<TechniqueCardId, string>> = {
  overflow: 'Your life pool fills {} faster.',
  'first-breath': 'Every level starts with at least {} of 20,000 life in your pool.',
  applause: 'Reaching a new combo rank heals {} of your health and adds 600 life to your pool.',
}
/** What a card does with so many copies, in words. */
export const cardText = (id: TechniqueCardId, copies = 1, blade?: Blade) => {
  const { unit } = techniqueCards[id]
  const does = (blade === 'magatsumi' && pooled[id]) || techniqueCards[id].does
  const value = valueOf(id, copies)
  const short = (n: number) => String(Math.round(n * 10) / 10)
  return does.replace('{}', unit === '%' ? `${short(value * 100)}%` : unit === 's' ? `${short(value)} seconds` : short(value))
}

/** How many times each small effect is at work, from cards stacked high enough. */
export const extrasOf = (techniques: readonly TechniqueCardId[], stacks: CardStacks) => {
  const found: Partial<Record<ExtraId, number>> = {}
  for (const id of techniques)
    techniqueCards[id].extras.forEach((extra, i) => {
      if ((stacks[id] ?? 1) >= CARD_EXTRAS[i]!) found[extra] = (found[extra] ?? 0) + 1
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

/** What the cards, the player's own level and so many Awakened techniques come to. */
export const deriveStats = (counts: StatCounts, grade = 1, small: Partial<Record<ExtraId, number>> = {}, blade?: Blade, awakened = 0, evo = 0, pool = 0): Stats => {
  const { base, health, damage, taken } = growth(grade, blade)
  const awake = blade === 'magatsumi' ? 0 : awakened
  const mastered = skillsAt(grade)[0] === SKILL_CAP ? 1 : 0
  return {
    maxHp: Math.round((base + towards(200, counts.vigor, 0.15)) * health * (1 + AWAKENED.health * awake + MASTERED.health * mastered)) + (blade === 'magatsumi' && evo === 3 ? grownHealth(pool) : 0),
    damage: (1 + towards(1.3, counts.edge, 0.13)) * damage * (1 + 0.05 * (small.sharp ?? 0)),
    speed: 1 + towards(0.3, counts.stride, 0.2) + 0.05 * (small.swift ?? 0),
    mend: 0.14 + towards(0.36, counts.mend, 0.2),
    taken: taken * (1 - towards(0.5, counts.guard, 0.15)) * power(0.95, small.tough ?? 0) * power(1 - AWAKENED.tough, awake) * (blade === 'magatsumi' ? 1 : 1 - MASTERED.tough * mastered),
    cooldown: (1 - towards(0.42, counts.focus, 0.18)) * power(0.94, small.quick ?? 0),
  }
}

/** The same for a run. Without its small effects, for comparing what one card changes. */
export const statsOf = (run: { stats: StatCounts; grade: number; blade: Blade; realms: readonly RealmId[]; evo: number; pool: number }, small?: Partial<Record<ExtraId, number>>) =>
  deriveStats(run.stats, run.grade, small, run.blade, run.realms.length, run.evo, run.pool)

/** How likely each place of an offer is a True Realm, after a normal level and after a boss, for as long as any of the
    blade's techniques is without one. That makes about two in three offers have one, and after a boss five in six. */
const REALM_ODDS = [0.2, 0.3] as const
/** The most of them in one offer, so there is always something else to choose. */
const MOST_REALMS = 3
/** How often a new ability card is one that goes with a True Realm the run has. */
const PAIR_ODDS = 0.3

export interface Owned {
  blade: Blade
  techniques: readonly TechniqueCardId[]
  realms: readonly RealmId[]
  stacks: CardStacks
  /** The ability card taken last. Its next copy is sure to be on offer. */
  latest: TechniqueCardId | null
}

/** How many cards are dealt at a time, and how often each place can be dealt again. */
export const HAND = 5
export const REROLLS = 2

const same = (a: Card, b: Card) => a.type === b.type && a.id === b.id

/** Whether another copy of this ability card can be taken. */
const grows = ({ techniques, stacks }: Owned, id: TechniqueCardId) => techniques.includes(id) && (stacks[id] ?? 1) < CARD_CAP

/** One card that isn't among those `out` already. `room` says whether it may be a True Realm. Bosses leave ability cards, for as long as there are any. */
const dealOne = (rng: Rng, owned: Owned, afterBoss: boolean, out: readonly Card[], room: boolean): Card => {
  const fresh = <T extends Card>(cards: T[]) => cards.filter((card) => !out.some((one) => same(one, card)))
  const realms = fresh(realmsLeft(owned.blade, owned.realms).map((id) => ({ type: 'realm' as const, id })))
  const copies = fresh(owned.techniques.filter((id) => grows(owned, id)).map((id) => ({ type: 'technique' as const, id })))
  const others = fresh(techniqueCardIds.filter((id) => !owned.techniques.includes(id)).map((id) => ({ type: 'technique' as const, id })))
  const stats = fresh(statIds.map((id) => ({ type: 'stat' as const, id })))
  const luck = roll(rng)
  if (room && realms.length && luck < REALM_ODDS[afterBoss ? 1 : 0]) return draw(rng, realms, 1)[0]!
  const paired = others.filter(({ id }) => pairedWith(id, owned.realms).length > 0)
  const wants = roll(rng)
  // Those already held come more often once there is little room for others
  const pools: Card[][] = wants < (owned.techniques.length >= MAX_TECHNIQUES ? 0.45 : 0.18) ? [copies, others, stats] : wants < 0.68 || afterBoss ? [others, copies, stats] : [stats, others, copies]
  // Stat cards wait until every slot for ability cards is taken
  const pool = pools.find((one) => one.length && (one !== stats || owned.techniques.length >= MAX_TECHNIQUES))!
  return draw<Card>(rng, pool === others && paired.length && roll(rng) < PAIR_ODDS ? paired : pool, 1)[0]!
}

const hasRoom = (hand: readonly Card[]) => hand.filter(({ type }) => type === 'realm').length < MOST_REALMS

/** Five different cards: the next copy of the ability card taken last, while it can still grow, and four others. */
export const offerCards = (rng: Rng, owned: Owned, afterBoss: boolean): Card[] => {
  const found: Card[] = []
  if (owned.latest && grows(owned, owned.latest)) found.push({ type: 'technique', id: owned.latest })
  while (found.length < HAND) found.push(dealOne(rng, owned, afterBoss, found, hasRoom(found)))
  return found
}

/** Deals one place of the hand again. Neither what lies there nor any card that was dealt away from this hand, `gone`, can come up. */
export const dealAgain = (rng: Rng, owned: Owned, afterBoss: boolean, hand: readonly Card[], at: number, gone: readonly Card[]): Card =>
  dealOne(rng, owned, afterBoss, [...hand, ...gone], hasRoom(hand.filter((_, i) => i !== at)))
