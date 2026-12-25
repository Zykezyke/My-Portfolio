import type { Blade } from '../../../content/sections.ts'
import type { Slot } from './realms.ts'

/* Magatsumi's life pool. It takes the place of the special gauge: the garden is switched on and off, and
   what it absorbs heals the player, makes them stronger, and lets all three techniques evolve. */

/** What a run starts with, the most it holds, and what it never goes below once the garden is fully grown. */
export const POOL_START = 10_000
export const POOL_CAP = 200_000
export const POOL_FLOOR = 150_000
/** Life for each enemy beaten while the garden is open, before what its stage and the combo multiply it by. Bosses give more. */
export const PER_KILL = 1_000
export const PER_BOSS = 5_000
/** How much more a kill is worth in a combo: half as much again at 60 hits, and no more than that. */
export const comboLife = (combo: number) => 1 + Math.min(0.5, combo / 120)
/** Health it gives back each second at each stage. The final form heals twice as fast as its stage would. */
export const MENDS = [0.5, 1, 1.5, 4] as const
/** Life for one point of health, and what the open garden takes each second. */
export const PER_HEALTH = 50
export const PER_SECOND = 100
/** What a full point of the gauge is worth to a blade that has none. */
export const PER_CHARGE = 60

/** The life at which the garden evolves. The other two techniques evolve at the first two. Reached once, it lasts for the run. */
export const EVOLVES = [50_000, 100_000, 200_000] as const
export type Evo = 0 | 1 | 2 | 3
/** How far the garden reaches each way, how hard each of its cuts is, what life is multiplied by, and what a living enemy loses to it. */
export const gardens = [
  { reach: 150, damage: 4, life: 0.5, drinks: 0 },
  { reach: 230, damage: 7, life: 0.75, drinks: 0 },
  { reach: 330, damage: 10, life: 1, drinks: 10 },
  { reach: 430, damage: 14, life: 1.35, drinks: 25 },
] as const
/** Ticks between two of its cuts. */
export const GARDEN_EVERY = 30
/** Ticks before it can be opened or closed again. */
export const GARDEN_REST = 30

/** The stage of the first two techniques, and what the last one of each costs. */
export const stageOf = (evo: number) => Math.min(2, evo) as 0 | 1 | 2
export const costs: Record<Exclude<Slot, 2>, number> = { 0: 1_000, 1: 2_500 }
/** How strong the Awakened versions are at each stage. */
export const tiers = [0.55, 1, 1.7] as const

/** What the pool multiplies all damage by: 1% for every 1,000. */
export const poolStrength = (pool: number) => 1 + pool / 100_000

/** The share of every hit that the pool takes off: 1% for every 2,000, up to three quarters. */
export const poolShield = (pool: number) => Math.min(0.75, pool / 200_000)

/** The final form's pace. */
export const ASCENDED = { speed: 1.28, revives: 0.5 } as const

/** Ticks of a technique until it takes effect and until it is over. The centipede hardly needs a moment in its last stage. */
export const castTimes = ({ blade, evo }: { blade: Blade; evo: number }, kit: { abilities: readonly { windup: number; lasts: number }[] }, slot: Slot) =>
  blade === 'magatsumi' && slot === 1 && stageOf(evo) === 2 ? { windup: 5, lasts: 16 } : kit.abilities[slot]!
