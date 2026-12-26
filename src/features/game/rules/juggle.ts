/* Keeping enemies in the air. A slash upwards throws them up, and every blow that lands on them up there keeps them
   up a little longer, each less than the one before, until they come down no matter what. */

/** How hard they are thrown up, and how fast they fall. Slower than the player, so there is time to follow. */
export const LAUNCH = { up: 10.8, falls: 0.42, fastest: 11 } as const
/** What a blow gives an enemy in the air, and the share of that which each one before it has used up. */
const POP = { up: 6, tires: 0.145 } as const
/** The share of it that the last slash of a combo gives, so that it doesn't end with them out of reach. */
export const ENDS = 0.6
/** How much of all that is left for a boss, who is far heavier. */
export const HEAVY = 0.72
/** The upward speed that the blow after `count` others gives. */
export const popOf = (count: number, boss = false) => Math.max(0, POP.up * (1 - POP.tires * count)) * (boss ? HEAVY : 1)
/** How high above the player's feet a blow still lifts anyone, so that nobody is knocked out of reach. */
export const CEILING = 170

/** What a charged cut gives them instead, and the least that is left of it, however often they have been hit. */
const DRAWN = { up: 9.4, least: 0.5 } as const
export const drawnPopOf = (count: number, boss = false) => DRAWN.up * Math.max(DRAWN.least, 1 - POP.tires * count) * (boss ? HEAVY : 1)
/** How high above the player's feet a charged cut still lifts them. */
export const DRAWN_CEILING = 260

/** Keeping someone in the air makes the player stronger: how much more damage they do at once, with each more blow, and at most, and for
    how many ticks after the last one. */
const ELAN = { first: 0.06, each: 0.03, most: 0.27 } as const
export const ELAN_LASTS = 210
export const elanOf = (count: number) => (count > 0 ? Math.min(ELAN.most, ELAN.first + ELAN.each * (count - 1)) : 0)
/** The blows it takes until the next charge gathers faster, and how many times faster. Once for each time the player gets that strong. */
export const QUICKENS = { from: 3, times: 3 } as const
/** What a hit on someone in the air counts for in the combo. */
export const AIR_COMBO = 1.5

/** Ticks they take to get back up. They can be hurt as ever, but not thrown up again, and go right on with the fight after it. */
export const RECOVERS = 30
/** Ticks a boss stays open once its own mechanic has brought it down. */
export const BOSS_OPENS = 165
/** How much longer a boss that was brought down by its own mechanic stays open while it is in the air: only every second tick counts. */
export const BOSS_SLOWS = 2

/** A blow in the air holds the player up as well, for as long as it still lifts the enemy. */
export const HOLDS = 3.6
/** Ticks both of them hang there after it, the fewer the less it lifts, and the share of their weight that is left meanwhile. */
export const HANGS = { ticks: 16, weight: 0.4 } as const
/** Ticks until another slash upwards can throw anyone up. Until then it takes the player up instead. */
export const RISES_AGAIN = 90
/** How far behind the last enemy on its way a cut as quick as lightning comes to a stop. */
export const PAST = 52
