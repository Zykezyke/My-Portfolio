import type { Blade } from '../../../content/sections.ts'
import type { Slot } from './realms.ts'
import type { ExtraId } from './cards.ts'

/* How a player grows during a run. Beaten enemies give experience, experience gives levels, and
   each level gives stats and one point to train a technique or an ability card with. */

/** A card is dealt on every fifth of the player's own levels. */
export const CARD_EVERY = 5
/** The highest a technique and an ability card can be trained. */
export const SKILL_CAP = 10
export const CARD_CAP = 6
/** Every third level of either adds something new. */
export const EXTRA_EVERY = 3

/** Experience from one level to the next. Each level asks a little more than the last. */
export const needed = (grade: number) => 40 + 20 * (grade - 1)

/** What a level of the player's own multiplies their health and damage by. */
export const growth = (grade: number) => ({ health: 1 + 0.04 * (grade - 1), damage: 1 + 0.045 * (grade - 1) })

/** What each level of a technique adds. */
export const skillDamage = (level: number) => 1 + 0.1 * (level - 1)
export const skillCooldown = (level: number) => 1 - 0.03 * (level - 1)

/** What the first technique gains at level 3, one for each blade. */
const signatures: Record<Blade, string> = {
  enten: 'A second goldfish follows the first.',
  kuregumo: 'Lightning also strikes the two enemies furthest away.',
  tobimune: 'It marks the three nearest enemies, who then take more damage.',
  magatsumi: 'It stuns everyone close ahead for a moment.',
  koyoi: 'It heals you a little.',
  kumeyuri: 'Everyone nearby gets drunk.',
}

/** What a technique gains at levels 3, 6 and 9. */
export const skillExtras = (blade: Blade, slot: Slot): readonly [string, string, string] =>
  slot === 0
    ? [signatures[blade], 'It repeats at a third of its strength.', 'Every enemy you beat brings it back a second sooner.']
    : slot === 1
      ? ['Using it heals 4% of your health.', 'Nothing can hurt you for a moment after using it.', 'It readies your first technique.']
      : ['It readies your other two techniques.', 'You do 25% more damage for 8 seconds after it.', 'It leaves a quarter of the gauge.']

/** What ability cards gain at levels 3 and 6: small effects that add up across cards. */
export const extras: Record<ExtraId, string> = {
  reach: 'Slashes reach 8% further.',
  sharp: 'You do 7% more damage.',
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
