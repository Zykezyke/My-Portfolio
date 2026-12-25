/* The parry: how long it lasts, and the strength that parries in a row give. */

export const PARRY = {
  /** Ticks after pressing the button in which it parries rather than blocks: a quarter of a second. */
  ticks: 15,
  /** Ticks added to that at the full strength. */
  more: 5,
  /** Ticks until the next try after a miss. */
  rests: 24,
} as const

/** What parries in a row build up. Each one adds a step and starts the time again, and a hit that hurts takes one away. */
export const POISE = {
  most: 3,
  /** Ticks it lasts: seven seconds. */
  lasts: 420,
  /** What each step adds to damage and speed, and takes off damage taken. */
  damage: 0.08,
  speed: 0.05,
  tough: 0.06,
  /** What a parry at the full strength gives on top: ticks off both cooldowns, and special gauge. */
  cools: 60,
  gauge: 12,
} as const

/** For the page's own words. */
export const poiseText = `Each parry makes you ${POISE.damage * 100}% stronger, ${POISE.speed * 100}% faster and ${POISE.tough * 100}% tougher for ${POISE.lasts / 60} seconds, up to ${POISE.most} times over. A hit you neither parry nor block takes one of those away. With all ${POISE.most}, you have a little longer to parry, and every attack you parry yourself takes ${POISE.cools / 60} second off your cooldowns and fills more of your special.`
