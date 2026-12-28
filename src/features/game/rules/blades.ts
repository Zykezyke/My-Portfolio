import type { Blade } from '../../../content/sections.ts'
import { techniqueNames } from '../../../content/techniques.ts'

/* What each blade does in the game. The techniques are inspired by the series. Their names and
   what they do here are this site's own, and the page says so. */

export interface Ability {
  name: string
  /** What its sound file is called, after the blade's id. Sound files keep the names of the owner's sound guide. */
  sound: string
  /** One sentence for the player. */
  does: string
  /** Ticks (60 a second) before it can be used again. The special costs a full gauge instead. */
  cooldown: number
  /** Ticks from pressing the key until it takes effect, and until the player can act again. */
  windup: number
  lasts: number
  /** Its full name once a True Realm card has changed it. */
  realm?: string
}

/** Always at work, whatever cards the run has. All six are this game's own. sim/passives.ts plays them. */
interface Passive {
  name: string
  does: string
}

export interface Kit {
  /** Primary (K), secondary (L) and special (I). */
  abilities: readonly [Ability, Ability, Ability]
  passive: Passive
  /** How the plain slashes differ, as multipliers. */
  damage: number
  reach: number
  speed: number
  style: string
}

const { enten, kuregumo, tobimune, magatsumi, koyoi, kumeyuri } = techniqueNames

export const kits: Record<Blade, Kit> = {
  enten: {
    style: 'Even, with slowing ink',
    passive: { name: 'Goldfish Wake', does: 'After any technique, your next two slashes each send a small slash of black ink flying on. It slows everyone it goes through.' },
    damage: 1.44,
    reach: 1,
    speed: 1,
    abilities: [
      { name: enten.kuro, sound: 'kuro', does: 'A flying slash of black ink that cuts through everyone in its path.', cooldown: 150, windup: 8, lasts: 22 },
      { name: enten.aka, sound: 'aka', does: 'A red goldfish swallows attacks for a moment, then goes back at each attacker with their own force.', cooldown: 360, windup: 2, lasts: 48 },
      { name: enten.nishiki, sound: 'nishiki', does: 'A tricolor goldfish cloaks you: faster, stronger, and both techniques are ready again.', cooldown: 0, windup: 10, lasts: 24 },
    ],
  },
  kuregumo: {
    style: 'Control the field',
    passive: { name: 'Gathering Rain', does: 'The last slash of each combo soaks those it hits. Lightning jumps between soaked enemies, and ice holds them longer. Soaked, drenched, zapped and frozen enemies do 25% less damage to you. You do 35% more damage to bosses.' },
    damage: 0.79,
    reach: 1,
    speed: 1,
    abilities: [
      { name: kuregumo.mei, sound: 'mei', does: 'Lightning strikes the three nearest enemies around you, and one more with each level. It jumps between soaked ones and leaves them zapped: hurt again and again, and halted each time. In a frozen enemy it shatters the ice: a hard blow, cuts for everyone close, and 25% more damage taken for 5 seconds.', cooldown: 190, windup: 12, lasts: 26 },
      { name: kuregumo.yui, sound: 'yui', does: 'Ice runs along the ground, freezing enemies, and arrows and spells in the air above it. It runs further with each level, and both ways from level 5. On a zapped enemy it shatters at once.', cooldown: 330, windup: 10, lasts: 26 },
      { name: kuregumo.kou, sound: 'kou', does: 'Two walls of water rush across the field and leave everyone drenched, for only half the gauge: slowed, and hurt 50% more by every other effect. The drenched stay frozen longer. Zaps do two and a half times as much to them, and make hits on them spread to those close by.', cooldown: 0, windup: 14, lasts: 34 },
    ],
  },
  tobimune: {
    style: 'Dash and charge',
    passive: { name: 'Growing Wings', does: 'Every dash, every technique and every second hit grows a feather on your back, up to six. Three lift your jumps a quarter higher, and all six charge attacks 30% faster. A charged attack spends them, each for 25% more damage and 5% more reach. Pyre Mantle grows all six and sets them on fire, so they burn whoever it cuts.' },
    damage: 1.2,
    reach: 0.95,
    speed: 1.1,
    abilities: [
      { name: tobimune.karasu, sound: 'karasu', does: 'Trade places with a feather behind the nearest enemy, and cut on arrival. If it lands, it comes back almost twice as soon.', cooldown: 170, windup: 5, lasts: 18 },
      { name: tobimune.fukuro, sound: 'fukuro', does: 'Owl eyes open in the sky. Enemies slow down, take more damage and hit you 15% weaker.', cooldown: 540, windup: 8, lasts: 20 },
      { name: tobimune.suzaku, sound: 'suzaku', does: 'Flames circle you, healing you at once and then on, by well over a third of your health in all. They burn enemies and take a fifth off every hit. Your slashes set enemies on fire, too.', cooldown: 0, windup: 10, lasts: 26 },
    ],
  },
  magatsumi: {
    style: 'Weak early, strongest late',
    passive: { name: 'Sole Survivor', does: 'You start with 10,000 life in a pool that holds up to 1,000,000. It heals you at every stage, up to three times as fast the more you are hurt, for 18 life a point, and less with every evolution, down to 14. Your blade grows darker with each one, and hits harder. Every 10,000 in it adds 9% damage, and 1% past 100,000, and what hits you is 35% weaker, and half a percent more for every 10,000, up to 45% at 200,000. That is where it is fully grown: you gain 50 health, and each Awakened technique makes everything you do hit 18% harder, and bosses 25%. It is not at its strongest yet. All the way to 1,000,000, more life makes you hit harder, your techniques most of all, take less damage, heal faster, and adds up to 150 more health, a little less with every step.' },
    // Starts out weak and grows slowly (rules/growth.ts), since the life pool makes up for all of it later
    damage: 0.86,
    reach: 1.05,
    speed: 0.92,
    abilities: [
      { name: magatsumi.tonbo, sound: 'tonbo', does: 'A small dragonfly darts ahead. After 50,000 life, two pierce everyone and break wards. After 100,000, three great ones stun, for 350 life. After 200,000 they blind too, and every hit heals you a little.', cooldown: 170, windup: 9, lasts: 24 },
      { name: magatsumi.mukade, sound: 'mukade', does: 'A centipede crawls along the ground. After 50,000 life it bursts out on every side. After 100,000 it wraps around you, drags everyone along and lets go in one great slash all around, above and below too, for 900 life. After 200,000 it also breaks arrows and spells, and whoever the slash hits is slowed and takes 25% more damage.', cooldown: 390, windup: 12, lasts: 30 },
      { name: magatsumi.kodoku, sound: 'kodoku', does: 'Press to open or close a garden that follows you and cuts whoever is near and drinks from them, harder with three or fewer to share it. It takes 100 life a second, and 750 at the third stage. From 50,000 life on it saps life straight from the living, more at every stage and most from bosses, and gets less from those who fall. It evolves at 50,000, 100,000 and 200,000 life. Fully grown, it stays open and costs nothing, and this button calls Black Eclosion instead: wings of ink open, fold into your blade, and one cut goes through everything on the map. It takes 50,000 life and 75 seconds to come back, whatever cards you hold.', cooldown: 0, windup: 10, lasts: 24 },
    ],
  },
  koyoi: {
    style: 'Short reach, heals the most',
    passive: { name: 'Borrowed Strength', does: 'The less health you have left, the harder you hit, up to 35%. Parry an attack or dash through one, and you heal a little and hit as if you had no health left, for 6 seconds or until a hit hurts you. Its dash starts even in the middle of a cut, keeps you safe for longer, and can be used three times in a row.' },
    // Its blade is short: it reaches about two thirds as far as the others, and makes up for that up close
    damage: 1.1,
    reach: 0.7,
    speed: 1.18,
    abilities: [
      { name: koyoi.yuri, sound: 'yuri', does: 'A bed of lilies spreads out ahead and slows everyone in it. Lilies climb up whoever steps there, or flies above it, and burst within half a second, hurting everyone near, much harder with nobody near to share it. Whoever has flowers on them hits 25% weaker. It grows wider with each level.', cooldown: 300, windup: 6, lasts: 22 },
      { name: koyoi.mimosa, sound: 'mimosa', does: 'Mimosa flowers burst ahead and blind enemies. They can’t tell where you are and strike out blindly, which can still hit you. Bosses still have a rough idea, and only aim worse. It hurts more with nobody near to share it. Breathe in the pollen to get faster and stronger.', cooldown: 420, windup: 8, lasts: 22 },
      { name: koyoi['yuri-type-0'], sound: 'yuri-type-0', does: 'White Requiem fully unleashed: a giant lily strikes again and again, harder at whoever is alone, and shields you under it. It blooms wider with each level, until it covers the whole field. It costs 6% of your full health.', cooldown: 0, windup: 14, lasts: 30 },
    ],
  },
  kumeyuri: {
    style: 'Drunk crowds, charged cuts',
    passive: { name: 'One More Cup', does: 'Drunk enemies take 20% more damage and hit you half as hard. When one falls, the two nearest get drunk. With nobody left to turn on, the last one takes 40% more instead, and your techniques hit it 40% harder. A full charged attack makes everyone it passes drunk.' },
    damage: 1.22,
    reach: 1,
    speed: 1,
    abilities: [
      { name: kumeyuri.en, sound: 'en', does: 'A banquet haze rolls out, further with each level until it fills the field. Enemies in it get drunk and hit each other, and each one heals you a little.', cooldown: 220, windup: 8, lasts: 24 },
      { name: kumeyuri.yu, sound: 'yu', does: 'Everyone nearby, and in the end on the whole field, is called to dance and stumbles into one spot in front of you. Nobody can hurt you as they come.', cooldown: 330, windup: 8, lasts: 24 },
      { name: 'Last Call', sound: 'last-call', does: 'The whole field gets one last round, hardest on the drunk. Copies of you join in for 9 seconds, each doing 15% of your damage, and enemies other than bosses go for whichever of you is closest. You take a fifth less while they stand.', cooldown: 0, windup: 16, lasts: 36 },
    ],
  },
}
