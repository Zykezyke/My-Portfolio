/* Keeping enemies in the air. A slash upwards throws them up, and every blow that lands on them up there keeps them
   up a little longer, each less than the one before, until they come down no matter what. */

/** How hard they are thrown up, and how fast they fall. Slower than the player, so there is time to follow. */
export const LAUNCH = { up: 10.8, falls: 0.42, fastest: 11 } as const
/** What a blow gives an enemy in the air, and the share of that which each one before it has used up. */
const POP = { up: 6, tires: 0.145 } as const
/** How much of all that is left for a boss, who is far heavier. */
export const HEAVY = 0.72
/** The upward speed that the blow after `count` others gives. */
export const popOf = (count: number, boss = false) => Math.max(0, POP.up * (1 - POP.tires * count)) * (boss ? HEAVY : 1)
/** How high above the player's feet a blow still lifts anyone, so that nobody is knocked out of reach. */
export const CEILING = 170

/** How much more damage they take in the air, from anything at all: at once, with each blow that kept them up, and at most. */
const EXPOSED = { first: 0.06, each: 0.04, most: 0.3 } as const
export const exposed = (count: number) => 1 + Math.min(EXPOSED.most, EXPOSED.first + EXPOSED.each * count)
/** What a hit on someone in the air counts for in the combo. */
export const AIR_COMBO = 1.5

/** Ticks they lie stunned after coming down: at least, for each blow that kept them up, and at most. Bosses have their own time to recover. */
const DAZED = { least: 24, each: 13, most: 120 } as const
export const dazed = (count: number) => Math.min(DAZED.most, DAZED.least + DAZED.each * count)
/** Ticks after that in which they can't be thrown up again. They can be hurt as ever. */
export const ROOTED = 100
/** The same for a boss, from when it lands. */
export const BOSS_ROOTED = 45
/** How much longer a boss that was brought down by its own mechanic stays open while it is in the air: only every second tick counts. */
export const BOSS_SLOWS = 2

/** A blow in the air holds the player up as well, for as long as it still lifts the enemy. */
export const HOLDS = 3.6
/** How far behind the last enemy on its way a cut as quick as lightning comes to a stop. */
export const PAST = 52
