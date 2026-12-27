import { SHEATHING } from './sheathing.ts'
import type { Blade } from '../../../content/sections.ts'
import type { Slot } from './realms.ts'

/* Magatsumi's life pool. It takes the place of the special gauge: the garden is switched on and off, and
   what it absorbs heals the player, makes them stronger, and lets all three techniques evolve. */

/** What a run starts with, the most it holds, and what it never goes below once the garden is fully grown. That happens at 200,000, but it goes on growing. */
export const POOL_START = 10_000
export const POOL_CAP = 1_000_000
export const POOL_FLOOR = 150_000
/** Life for each enemy beaten while the garden is open, before what its stage and the combo multiply it by. Bosses give more. */
export const PER_KILL = 1_000
export const PER_BOSS = 5_000
/** How much more a kill is worth in a combo: half as much again at 60 hits, and no more than that. */
export const comboLife = (combo: number) => 1 + Math.min(0.5, combo / 120)
/** Health it gives back each second at each stage. The final form heals twice as fast as its stage would. */
export const MENDS = [2.7, 3.3, 4, 4.1] as const
/** The less health is left, the faster it comes back: up to three times as fast. */
export const mendsAt = (evo: Evo, left: number, pool = 0) => (MENDS[evo] + (evo === 3 ? GROWN.mends * beyond(pool) : 0)) * (1 + 2 * (1 - Math.min(1, Math.max(0, left))))
/** Life for one point of health, less with every stage. */
export const PER_HEALTH = [18, 17, 16, 14] as const
/** What the open garden takes each second. From 100,000 on it is far hungrier, or it would be fully grown too soon. Fully grown, it costs nothing. */
export const PER_SECOND = [100, 120, 750, 0] as const
/** What a full point of the gauge is worth to a blade that has none. */
export const PER_CHARGE = 60

/** The life at which the garden evolves. The other two techniques evolve with it. Reached once, it lasts for the run. */
export const EVOLVES = [50_000, 100_000, 200_000] as const
export type Evo = 0 | 1 | 2 | 3
/** How much of what life past the last evolution gives is there: none at 200,000, 40% at 400,000, two thirds at 600,000, and all of it at a million. */
export const beyond = (pool: number) => {
  const far = Math.min(1, Math.max(0, (pool - EVOLVES[2]) / (POOL_CAP - EVOLVES[2])))
  return (2 * far) / (far + 1)
}
/** How far the garden reaches each way, how hard each of its cuts is, what a kill's life is multiplied by, and the life each cut drinks from
    everyone it hits. From 50,000 on most of it comes from the living, more with every stage, and less from those who fall. */
export const gardens = [
  { reach: 150, damage: 4, life: 0.5, drinks: 4 },
  { reach: 230, damage: 3.4, life: 0.45, drinks: 24 },
  { reach: 310, damage: 3.2, life: 0.45, drinks: 110 },
  { reach: 400, damage: 3.6, life: 0.45, drinks: 130 },
] as const
/** How much more there is to drink from a boss, so that a long fight with one feeds the garden as well as a crowd does. Less once it is fully grown, or one long fight would do for what should take many levels. */
export const BOSS_DRINKS = [4, 4, 4, 2.9] as const
/** The share of all it gains that is left once fully grown, so that what comes after has to be earned over many levels. */
export const SATED = 0.85
/** How much harder it drinks and cuts with only a few to share it: alone, in twos and in threes. */
const FOCUS = [1.7, 1.4, 1.2] as const
export const focusOn = (count: number) => FOCUS[count - 1] ?? 1
/** Ticks between two of its cuts. */
export const GARDEN_EVERY = 30
/** Ticks before it can be opened or closed again. */
export const GARDEN_REST = 30

/** What the last two stages of the first two techniques cost. */
export const costs: Record<Exclude<Slot, 2>, number> = { 0: 350, 1: 900 }

/* The first two techniques evolve with the garden, and their Awakened versions along with them: only a little better than the
   techniques themselves at first, and far stronger later. The last stage hits no harder than the one before. What it adds are
   side effects. Times are in ticks. */

/** What a hit of the first technique's last stage does besides. `heals` is a share of full health, `sooner` what it takes off the wait for the second technique. */
interface Touch {
  blinds: number
  slows: number
  heals: number
  sooner: number
}
const touch = (more: Partial<Touch> = {}): Touch => ({ blinds: 0, slows: 0, heals: 0, sooner: 0, ...more })
/** The dragonflies' last stage, without an awakening. */
export const DARTS = touch({ blinds: 150, heals: 0.0025 })
/** Needle Flight: how many dragonflies, how hard each hits, and how long whoever they pierce takes more damage. */
export const NEEDLES = [
  { count: 2, damage: 16, cracks: 120, besides: touch() },
  { count: 3, damage: 28, cracks: 180, besides: touch() },
  { count: 5, damage: 50, cracks: 300, besides: touch() },
  { count: 5, damage: 50, cracks: 300, besides: touch({ blinds: 120, sooner: 4 }) },
] as const
/** Crimson Wings: how large it is, how hard it hits each way, whether it comes back, how long it stuns, and whether everyone it passes is thrown towards the player. */
export const WINGS = [
  { size: 44, damage: 28, returns: false, stuns: 40, gathers: false, besides: touch() },
  { size: 52, damage: 42, returns: true, stuns: 60, gathers: false, besides: touch() },
  { size: 64, damage: 98, returns: true, stuns: 75, gathers: false, besides: touch() },
  { size: 64, damage: 98, returns: true, stuns: 75, gathers: true, besides: touch({ slows: 240 }) },
] as const

/** The slash that ends a wreath: how far it goes to every side, above and below too, how hard it is, how high it throws, and how many more wreaths follow. */
export interface Slash {
  reach: number
  damage: number
  lift: number
  again: number
  /** The life each hit gives. */
  life: number
  /** How long it stuns, slows, and leaves enemies open to more damage. */
  stuns: number
  slows: number
  cracks: number
  /** What each hit takes off the technique's own wait. */
  sooner: number
  /** Whether the wreath drags in the whole field, and whether it breaks arrows and spells. */
  field: boolean
  breaks: boolean
}
const slash = (reach: number, damage: number, more: Partial<Slash> = {}): Slash => ({ reach, damage, lift: 8, again: 0, life: 0, stuns: 45, slows: 0, cracks: 0, sooner: 0, field: false, breaks: false, ...more })
/** From 100,000 life on, the second technique wraps around the player and ends in one round slash, Awakened or not. How wide it begins, and that slash. */
interface Wreath {
  wide: number
  slash: Slash
}
type Later = readonly [Wreath, Wreath]
export const RUSH: Later = [
  { wide: 330, slash: slash(450, 74) },
  { wide: 330, slash: slash(450, 74, { slows: 300, cracks: 240, breaks: true }) },
]
/** Iron Coil: how long it stays wrapped around the player, what is left of a hit on its shell, what it does every second, what each hit on the shell heals, and how it ends. */
export const IRON = [
  { lasts: 240, shell: 0.85, crawls: 7, lashes: 0, heals: 0, ends: null },
  { lasts: 300, shell: 0.82, crawls: 0, lashes: 0.5, heals: 0, ends: null },
  { lasts: 360, shell: 0.8, crawls: 0, lashes: 0.8, heals: 0, ends: { wide: 340, slash: slash(510, 90) } },
  { lasts: 360, shell: 0.8, crawls: 0, lashes: 0.8, heals: 0.02, ends: { wide: 340, slash: slash(510, 90, { cracks: 300, breaks: true }) } },
] as const
/** What each hit on the shell adds to that slash, and how many count. */
export const GRUDGE = { each: 0.1, most: 10 } as const
/** Endless Coil: a centipede each way at first, then two bursts, and then three wreaths in a row. */
export const ENDLESS = { crawls: 16, bursts: 0.85, apart: 26 } as const
export const ENDLESS_ENDS: Later = [
  { wide: 270, slash: slash(370, 74, { lift: 11, life: 100, again: 2 }) },
  { wide: 270, slash: slash(370, 74, { lift: 11, life: 100, again: 2, stuns: 100, sooner: 6, field: true, breaks: true }) },
]
/** How much wider and harder each of its slashes is than the one before. */
export const TIGHTER = 0.2
/** Devouring Garden, at each of the garden's own stages: its reach, how hard it cuts, and what a kill's life is multiplied by. */
export const DEVOURS = [
  { reach: 280, cuts: 0.9, life: 1.1 },
  { reach: 480, cuts: 0.9, life: 1.15 },
  { reach: 800, cuts: 0.9, life: 1.2 },
  { reach: 3000, cuts: 0.85, life: 1.2 },
] as const
/** Last One Standing: how many of the nearest it wears down, how hard it cuts, what life is multiplied by, and ticks for which those stay slow and open to more damage. */
export const WEARS = [
  { count: 2, cuts: 1, life: 1.1, lasts: 60 },
  { count: 4, cuts: 1, life: 1.15, lasts: 75 },
  { count: 99, cuts: 0.95, life: 1.2, lasts: 90 },
  { count: 99, cuts: 0.95, life: 1.2, lasts: 120 },
] as const

/** How much harder normal attacks hit at each stage, as the ink runs down the blade. */
export const INKS = [1, 1.02, 1.04, 1.06] as const

/** What the pool multiplies all damage by: 9% for every 10,000, only 1% past 100,000, and past 200,000 up to `GROWN.stronger` in all. */
export const poolStrength = (pool: number) => 1 + (Math.min(pool, 100_000) * 9 + Math.min(100_000, Math.max(0, pool - 100_000))) / 1_000_000 + GROWN.stronger * beyond(pool)

/** What the final form multiplies all damage by, what each Awakened technique adds to that, and what it adds against bosses.
    `health` is added to full health. It starts out weaker than it ends up: the rest is what a full pool adds (see `beyond`) to its damage, to that
    of its techniques once more, to its health, to what it heals each second, and to the share of every hit it takes off. */
export const GROWN = { strength: 0.57, awakened: 0.18, bosses: 0.25, health: 50, stronger: 0.8, skills: 0.25, healthier: 150, mends: 1.8, tougher: 0.09 } as const
/** The health the final form adds, with so much life in the pool. */
export const grownHealth = (pool: number) => GROWN.health + Math.round(GROWN.healthier * beyond(pool))
/** What it multiplies the damage of its techniques by. */
export const grownSkills = (pool: number) => 1 + GROWN.skills * beyond(pool)

/** The share of every hit that the pool takes off: 35%, half a percent more for every 10,000 up to 45%, and past 200,000 up to 54%. */
export const poolShield = (pool: number) => 0.35 + Math.min(pool, EVOLVES[2]) / 2_000_000 + GROWN.tougher * beyond(pool)

/** The final form's pace. */
export const ASCENDED = { speed: 1.28, revives: 0.5 } as const

/** The final form's own move, in place of the garden, which stays open by itself: wings of ink open, are pressed into the blade, and one cut goes
    through everything on the map. What it takes from the pool, ticks until it can be used again, which nothing shortens, how hard it hits,
    and the ticks at which the wings are open, begin to fold, are in the blade, cut, at which the cut takes effect, and at which it is over. */
export const ECLOSION = { name: 'Black Eclosion', costs: 50_000, rests: 4500, damage: 420, open: 30, folds: 42, pressed: 78, cuts: 96, lands: 96 + SHEATHING.lands, lasts: 96 + SHEATHING.lands + 34 } as const

/** Ticks of a technique until it takes effect and until it is over. The centipede hardly needs a moment from 100,000 life on. */
export const castTimes = ({ blade, evo }: { blade: Blade; evo: number }, kit: { abilities: readonly { windup: number; lasts: number }[] }, slot: Slot) =>
  blade === 'magatsumi' && slot === 1 && evo >= 2 ? { windup: 5, lasts: 16 } : kit.abilities[slot]!
