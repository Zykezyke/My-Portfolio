import { draw, roll, type Rng } from './rng.ts'
import { power } from './steady.ts'

/* Cards offered between levels. Stat cards stack without limit, each copy adding less than the
   one before. Technique cards are unique, and five can be equipped. */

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
  'heavy-hand': { name: 'Heavy Hand', does: 'Slashes push further and stagger bosses faster.' },
} as const
export type TechniqueCardId = keyof typeof techniqueCards
export const techniqueCardIds = Object.keys(techniqueCards) as TechniqueCardId[]

export type Card = { type: 'stat'; id: StatId } | { type: 'technique'; id: TechniqueCardId }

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

/** Three different cards. Beating a boss makes them all techniques, while there are any left. */
export const offerCards = (rng: Rng, owned: readonly TechniqueCardId[], afterBoss: boolean): Card[] => {
  const left = techniqueCardIds.filter((id) => !owned.includes(id))
  let count = 0
  for (let i = 0; i < 3; i++) if (afterBoss || roll(rng) < 0.34) count++
  const found = draw(rng, left, count).map((id): Card => ({ type: 'technique', id }))
  return [...found, ...draw(rng, statIds, 3 - found.length).map((id): Card => ({ type: 'stat', id }))]
}
