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
export interface Passive {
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
    style: 'Balanced',
    passive: { name: 'Goldfish Wake', does: 'After any technique, your next two slashes each send a small black goldfish flying on.' },
    damage: 1.25,
    reach: 1,
    speed: 1,
    abilities: [
      { name: enten.kuro, sound: 'kuro', does: 'A black goldfish rides a flying slash that cuts through everyone in its path.', cooldown: 150, windup: 8, lasts: 22 },
      { name: enten.aka, sound: 'aka', does: 'A red goldfish swallows attacks for a moment, then goes back at each attacker with their own force.', cooldown: 360, windup: 2, lasts: 48 },
      { name: enten.nishiki, sound: 'nishiki', does: 'A tricolor goldfish cloaks you: faster, stronger, and both techniques are ready again.', cooldown: 0, windup: 10, lasts: 24 },
    ],
  },
  kuregumo: {
    style: 'Control the field',
    passive: { name: 'Gathering Rain', does: 'The last slash of each combo soaks those it hits. Lightning jumps between soaked enemies, and ice holds them longer.' },
    damage: 1.12,
    reach: 1,
    speed: 1,
    abilities: [
      { name: kuregumo.mei, sound: 'mei', does: 'Lightning strikes the three nearest enemies ahead and jumps between soaked ones. It leaves them zapped: hurt again and again, and halted each time.', cooldown: 190, windup: 12, lasts: 26 },
      { name: kuregumo.yui, sound: 'yui', does: 'Ice runs along the ground and freezes what it reaches. Soaked enemies stay frozen longer.', cooldown: 330, windup: 10, lasts: 26 },
      { name: kuregumo.kou, sound: 'kou', does: 'Two walls of water rush out, one each way, and soak everyone they hit.', cooldown: 0, windup: 14, lasts: 34 },
    ],
  },
  tobimune: {
    style: 'Fast and slippery',
    passive: { name: 'Tailwind', does: 'For a second after a dash, your slashes hit 40% harder.' },
    damage: .93,
    reach: 0.95,
    speed: 1.1,
    abilities: [
      { name: tobimune.karasu, sound: 'karasu', does: 'Trade places with a feather behind the nearest enemy, and cut on arrival. If it lands, it comes back almost twice as soon.', cooldown: 170, windup: 5, lasts: 18 },
      { name: tobimune.fukuro, sound: 'fukuro', does: 'Owl eyes open in the sky. Enemies slow down and take more damage.', cooldown: 540, windup: 8, lasts: 20 },
      { name: tobimune.suzaku, sound: 'suzaku', does: 'Flames circle you, burning enemies and healing you by a quarter of your health.', cooldown: 0, windup: 10, lasts: 26 },
    ],
  },
  magatsumi: {
    style: 'Weak at first',
    passive: { name: 'Sole Survivor', does: 'You start with 10,000 life in a pool that holds 200,000. It heals you slowly, 50 life for each point of health. Every 1,000 in it adds 1% damage, and every 2,000 takes 1% off what hits you, up to 75%.' },
    // Starts out weak and grows slowly (rules/growth.ts), since the life pool makes up for all of it later
    damage: 0.8,
    reach: 1.05,
    speed: 0.92,
    abilities: [
      { name: magatsumi.tonbo, sound: 'tonbo', does: 'A small dragonfly darts ahead. After 50,000 life, two pierce everyone and break wards. After 100,000, three great ones stun, for 1,000 life.', cooldown: 170, windup: 9, lasts: 24 },
      { name: magatsumi.mukade, sound: 'mukade', does: 'A centipede crawls along the ground. After 50,000 life it bursts out on every side. After 100,000 it closes in around you, drags everyone along and bursts, for 2,500 life.', cooldown: 390, windup: 12, lasts: 30 },
      { name: magatsumi.kodoku, sound: 'kodoku', does: 'Press to open or close a garden that follows you and cuts whoever is near. It takes 100 life a second, and every enemy you beat gives some back, more at every stage. It evolves at 50,000, 100,000 and 200,000 life.', cooldown: 0, windup: 10, lasts: 24 },
    ],
  },
  koyoi: {
    style: 'Short, but strong',
    passive: { name: 'Borrowed Strength', does: 'The less health you have left, the harder you hit, up to 30%.' },
    // Its blade is short: it reaches half as far as the others, and makes up for that up close
    damage: 1.18,
    reach: 0.5,
    speed: 1.18,
    abilities: [
      { name: koyoi.yuri, sound: 'yuri', does: 'A bed of lilies creeps out from your feet, cutting up and slowing everyone caught in it.', cooldown: 300, windup: 6, lasts: 22 },
      { name: koyoi.mimosa, sound: 'mimosa', does: 'Mimosa flowers burst ahead and blind enemies, so they can’t attack. Breathe in the pollen to get faster and stronger.', cooldown: 420, windup: 8, lasts: 22 },
      { name: koyoi['yuri-type-0'], sound: 'yuri-type-0', does: 'White Requiem fully unleashed: a giant lily strikes again and again, and shields you under it. It costs a tenth of your full health.', cooldown: 0, windup: 14, lasts: 30 },
    ],
  },
  kumeyuri: {
    style: 'Turn them on each other',
    passive: { name: 'One More Cup', does: 'Drunk enemies take 20% more damage and hit you a third softer. When one falls, the two nearest get drunk.' },
    damage: 1.25,
    reach: 1,
    speed: 1,
    abilities: [
      { name: kumeyuri.en, sound: 'en', does: 'A banquet haze rolls out. Enemies in it get drunk: they strike out at random, and hit each other.', cooldown: 220, windup: 8, lasts: 24 },
      { name: kumeyuri.yu, sound: 'yu', does: 'Everyone nearby is called to dance, stumbling into one spot in front of you. Nobody can hurt you as they come.', cooldown: 330, windup: 8, lasts: 24 },
      { name: 'Last Call', sound: 'last-call', does: 'The whole field gets one last round. It hits drunk enemies hardest.', cooldown: 0, windup: 16, lasts: 36 },
    ],
  },
}
