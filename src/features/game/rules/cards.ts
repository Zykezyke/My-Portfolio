import { draw, roll, type Rng } from './rng.ts'
import type { Blade } from '../../../content/sections.ts'
import { realmsLeft, type RealmId } from './realms.ts'
import { power } from './steady.ts'

/* Cards offered between levels. Stat cards stack without limit, each copy adding less than the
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

/** All of these are original to this game. */
export const techniqueCards = {
  'long-cut': { name: 'Long Cut', does: 'Slashes reach a quarter further.' },
  'third-wave': { name: 'Third Wave', does: 'The third slash of a combo throws a flying cut.' },
  echo: { name: 'Echo', does: 'Your primary technique repeats at 40% strength.' },
  'quick-sheath': { name: 'Quick Sheath', does: 'Each defeated enemy takes half a second off your cooldowns.' },
  'falling-star': { name: 'Falling Star', does: 'An attack in the air drops you hard and shakes the ground.' },
  'ghost-step': { name: 'Ghost Step', does: 'Dashing through enemies cuts them.' },
  'second-step': { name: 'Second Step', does: 'Dash twice before it needs to recover.' },
  'sky-step': { name: 'Sky Step', does: 'Jump once more in the air.' },
  'thorn-guard': { name: 'Thorn Guard', does: 'Getting hit bursts back at everyone close.' },
  'ember-edge': { name: 'Ember Edge', does: 'Slashes set enemies on fire.' },
  'frost-edge': { name: 'Frost Edge', does: 'Slashes slow enemies.' },
  'steam-burst': { name: 'Steam Burst', does: 'Hitting an enemy that is both burning and slowed or frozen makes steam that hurts everyone near.' },
  'fifth-spark': { name: 'Fifth Spark', does: 'Every fifth slash that lands jumps to another enemy.' },
  overflow: { name: 'Overflow', does: 'The special gauge fills 35% faster.' },
  'last-stand': { name: 'Last Stand', does: 'Below 30% health, you deal 40% more damage.' },
  'red-thread': { name: 'Red Thread', does: 'Every tenth hit in a combo heals you a little.' },
  'opening-cut': { name: 'Opening Cut', does: 'Hitting an enemy that is about to attack does 60% more damage.' },
  'mirror-edge': { name: 'Mirror Edge', does: 'A parry cuts everyone close to you.', parry: true },
  'open-palm': { name: 'Open Palm', does: 'You have 60% more time to parry.', parry: true },
  'second-wind': { name: 'Second Wind', does: 'A parry heals you a little.', parry: true },
  riposte: { name: 'Riposte', does: 'Slashes in the second after a parry do twice the damage.', parry: true },
  'iron-stance': { name: 'Iron Stance', does: 'Blocking stops nearly all damage instead of most of it.', parry: true },
  'turning-tide': { name: 'Turning Tide', does: 'A parry takes a second and a half off your cooldowns.', parry: true },
  'still-water': { name: 'Still Water', does: 'A parry slows every enemy for 2 seconds.', parry: true },
  'long-shadow': { name: 'Long Shadow', does: 'A dash leaves your shadow behind, which cuts a moment later.' },
  crescendo: { name: 'Crescendo', does: 'Each hit of a combo adds 1% damage, up to 30%.' },
  'final-cut': { name: 'Final Cut', does: 'Enemies below a quarter of their health take 50% more damage.' },
  kindling: { name: 'Kindling', does: 'Burning enemies burst when beaten and set others on fire.' },
  shatter: { name: 'Shatter', does: 'Frozen and stunned enemies take 40% more damage.' },
  'first-breath': { name: 'First Breath', does: 'Every level starts with your special gauge at least half full.' },
  'iron-will': { name: 'Iron Will', does: 'Once a level, a hit that would beat you leaves you standing.' },
  'swallow-cut': { name: 'Swallow Cut', does: 'Slashes in the air do 50% more damage.' },
  'back-cut': { name: 'Back Cut', does: 'Slashes from behind do 35% more damage.' },
  'open-sleeve': { name: 'Open Sleeve', does: 'Your second technique is ready a third sooner.' },
  'heavy-hand': { name: 'Heavy Hand', does: 'Slashes push further and stagger bosses faster.' },
} as const satisfies Record<string, { name: string; does: string; parry?: true }>
export type TechniqueCardId = keyof typeof techniqueCards
export const techniqueCardIds = Object.keys(techniqueCards) as TechniqueCardId[]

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

export const deriveStats = (counts: StatCounts): Stats => ({
  maxHp: Math.round(100 + towards(200, counts.vigor, 0.09)),
  damage: 1 + towards(1.8, counts.edge, 0.08),
  speed: 1 + towards(0.4, counts.stride, 0.14),
  mend: 0.16 + towards(0.44, counts.mend, 0.14),
  taken: 1 - towards(0.6, counts.guard, 0.1),
  cooldown: 1 - towards(0.5, counts.focus, 0.12),
})

/** How often an offer has a True Realm in it, after a normal level and after a boss. */
const REALM_ODDS = [0.02, 0.07] as const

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
  if (!due) for (let i = found.length; i < 3; i++) if (afterBoss || roll(rng) < 0.38) count++
  found.push(...draw(rng, left, count).map((id): Card => ({ type: 'technique', id })))
  return [...found, ...draw(rng, statIds, 3 - found.length).map((id): Card => ({ type: 'stat', id }))]
}
