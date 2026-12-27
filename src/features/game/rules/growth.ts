import type { Blade } from '../../../content/sections.ts'
import type { Slot } from './realms.ts'
import type { ExtraId } from './cards.ts'

/* How a player grows during a run. Beaten enemies give experience, experience gives levels, and
   each level gives stats. The blade's three techniques level up along with the player, all at once.
   Ability cards grow by taking them again. */

/** A card is dealt on every fourth of the player's own levels. */
export const CARD_EVERY = 4
/** The highest the blade's techniques get, and how many of the player's levels each of theirs takes. */
export const SKILL_CAP = 10
export const SKILL_EVERY = 4
/** Every third level of them adds something new. */
export const EXTRA_EVERY = 3
/** How many copies of an ability card stack, and with which ones it gains something new. */
export const CARD_CAP = 5
export const CARD_EXTRAS = [3, 5] as const

/** The levels of the three techniques at a level of the player's own. */
export const skillsAt = (grade: number): [number, number, number] => {
  const level = Math.min(SKILL_CAP, 1 + Math.floor((grade - 1) / SKILL_EVERY))
  return [level, level, level]
}

/** Levels of the normal attack above its first form, and how many of the player's own each takes. */
export const SLASH_CAP = 9
export const SLASH_EVERY = 2
export const slashLevel = (grade: number) => Math.min(SLASH_CAP, Math.floor(grade / SLASH_EVERY))
/** What normal attacks do and how fast they are, in hundredths. They start out weak, and are as they were meant from level 3 on. */
export const slashGrowth = (level: number) => 85 + 5 * level

/** Experience from one level to the next. Each level asks a little more than the last. */
export const needed = (grade: number) => 50 + 24 * (grade - 1)

/** What a run starts with, and what each level of the player's own adds to it. */
const usual = { health: 150, healthier: 0.035, stronger: 0.024, taken: 0.92 } as const
/** Magatsumi's life pool makes up for a weaker start, and it gains the most strength with each level. Koyoi has to stand closer than anyone and pays for its skills with health, so it has the most health.
    It gains less of it than the others later on, since it heals the most. Kumeyuri and Kuregumo have less, because whoever is under their effects hurts them far less, and Kumeyuri cuts through enemies out of their reach.
    Enten has nothing like that, so less of each attack gets through. Tobimune's owl does it for a part of the time. */
const builds: Partial<Record<Blade, { health: number; healthier: number; stronger: number; taken: number }>> = {
  magatsumi: { health: 95, healthier: 0.02, stronger: 0.026, taken: 1 },
  koyoi: { ...usual, health: 185, healthier: 0.01, taken: 0.89 },
  kumeyuri: { ...usual, health: 150, taken: 0.95 },
  enten: { ...usual, health: 188, taken: 0.92 },
  kuregumo: { ...usual, health: 115, healthier: 0.018, taken: 1 },
  tobimune: { ...usual, health: 155, taken: 1.03 },
}

/** Health that every blade but Magatsumi gets back each second, more with every third level of the player's own. */
export const regenAt = (grade: number) => 1 + 0.5 * Math.floor(grade / 3)
/** The same in words, with what it is at a level if one is given. */
export const regenText = (blade: Blade, grade?: number) =>
  blade === 'magatsumi' ? 'Your health comes back from the life pool, faster the less of it is left.' : `You heal by yourself, 1 health a second and half a point more with every 3rd level of your own${grade === undefined ? '.' : `: ${regenAt(grade)} a second right now.`}`

/** What each Awakened technique adds to full health and takes off every hit. Magatsumi gets none, since its life pool already does that. */
export const AWAKENED = { health: 0.08, tough: 0.05 } as const
/** The same for having the techniques at their highest level. Magatsumi gets only the health. */
export const MASTERED = { health: 0.2, tough: 0.1 } as const
const healthy = ({ health }: { health: number }) => `${Math.round(health * 100)}% more health`
const sturdy = (gain: { health: number; tough: number }) => `${healthy(gain)}, and ${Math.round(gain.tough * 100)}% less damage taken`
export const awakenedText = sturdy(AWAKENED)
export const masteredText = (blade: Blade) => (blade === 'magatsumi' ? healthy : sturdy)(MASTERED)

/** The full health to begin with, what a level of the player's own multiplies their health and damage by, and the share of damage that gets through. */
export const growth = (grade: number, blade?: Blade) => {
  const { health, healthier, stronger, taken } = (blade && builds[blade]) ?? usual
  return { base: health, health: 1 + healthier * (grade - 1), damage: 1 + stronger * (grade - 1), taken }
}

/** What each level of a technique adds. */
export const skillDamage = (level: number) => 1 + 0.07 * (level - 1)
export const skillCooldown = (level: number) => 1 - 0.02 * (level - 1)

/** The width of the widest level, so what reaches this far each way covers all of any level from anywhere in it. */
export const FIELD = 2400
/** How much of the way to the whole field each level of a technique has come. */
const OPENS = [0, 0.05, 0.11, 0.19, 0.29, 0.42, 0.58, 0.78, 1, 1] as const
/** How far a technique reaches each way that starts out at `from` and in the end covers the whole field. */
export const reachAt = (from: number, level: number) => Math.round(from + (FIELD - from) * OPENS[Math.min(SKILL_CAP, Math.max(1, level)) - 1]!)

/** Skybreak: how many it strikes, and how far around the player it finds them. */
export const strikesAt = (level: number) => 2 + level
export const boltReach = (level: number) => 440 + 80 * level
/** Frostlock: spikes in a row, and the level from which the ice runs both ways. */
export const spikesAt = (level: number) => 5 + level
export const BOTH_WAYS = 5
/** Last Call: how many copies of the player answer it, and the share of the player's damage that each does. */
export const clonesAt = (level: number) => 2 + Math.floor((level - 1) / 3)
export const CLONE_DAMAGE = { usual: 0.15, awakened: 0.25 } as const

/** What the first technique gains at level 3, one for each blade. */
const signatures: Record<Blade, string> = {
  enten: 'A second slash of ink follows the first.',
  kuregumo: 'Lightning also strikes the two enemies furthest away, wherever they are.',
  tobimune: 'It marks the three nearest enemies, who then take more damage.',
  magatsumi: 'It stuns everyone close ahead for a moment.',
  koyoi: 'It heals you a little.',
  kumeyuri: 'Everyone nearby gets drunk.',
}

/** How much of the special gauge a special takes. Kuregumo's is weaker, but there are two in a full one. */
export const gaugeOf = (blade: Blade) => (blade === 'kuregumo' ? 50 : 100)

/** What a technique gains at levels 3, 6 and 9. */
export const skillExtras = (blade: Blade, slot: Slot): readonly [string, string, string] =>
  slot === 0
    ? [signatures[blade], 'It repeats at a third of its strength.', 'Every enemy you beat brings it back a second sooner.']
    : slot === 1
      ? ['Using it heals 4% of your health.', 'Nothing can hurt you for a moment after using it.', 'It readies your first technique.']
      : blade === 'magatsumi'
        ? ['Every enemy you beat gives 20% more life.', 'The garden cuts a third faster.', 'It cuts 30% harder.']
        : ['It readies your other two techniques.', 'You do 25% more damage for 8 seconds after it.', 'It leaves a quarter of the gauge.']

/** What ability cards gain at 3 and 5 copies: small effects that add up across cards. */
export const extras: Record<ExtraId, string> = {
  reach: 'Slashes reach 8% further.',
  sharp: 'You do 5% more damage.',
  swift: 'You move 5% faster.',
  tough: 'You take 5% less damage.',
  quick: 'Techniques come back 6% sooner.',
  gauge: 'The special gauge fills 12% faster.',
  leech: 'Each beaten enemy heals 1% of your health.',
  ember: 'Every fourth slash that lands sets its target on fire.',
  chill: 'Every fourth slash that lands slows its target.',
  crit: 'Every eighth hit does double damage.',
  linger: 'Your combo lasts half a second longer.',
  shock: 'A dash, a parry or getting hit shakes everyone close to you.',
  wise: 'You gain 10% more experience.',
}

/** The same for a blade: one with a life pool has no gauge to fill. */
export const extraText = (id: ExtraId, blade: Blade) => (id === 'gauge' && blade === 'magatsumi' ? 'Your life pool fills 12% faster.' : extras[id])
