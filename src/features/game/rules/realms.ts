import type { Blade } from '../../../content/sections.ts'
import { kits, type Kit } from './blades.ts'

/* True Realms: very rare cards that turn one of the blade's three techniques into something else
   for the rest of the run. They don't take up a technique slot. All of them are this game's own. */

export type Slot = 0 | 1 | 2
export type RealmId = `${Blade}-${Slot}`

interface Realm {
  does: string
  /** As in Ability. */
  cooldown: number
  windup: number
  lasts: number
}

const realm = (does: string, cooldown: number, windup: number, lasts: number): Realm => ({ does, cooldown, windup, lasts })

const realms: Record<Blade, readonly [Realm, Realm, Realm]> = {
  enten: [
    realm('The black goldfish swims with your sword for 8 seconds. Every slash you make throws a Kuro of its own.', 780, 8, 20),
    realm('The red goldfish circles you for 4 seconds and swallows everything, even while you attack. Then it gives it all back, both ways.', 1080, 2, 14),
    realm('A longer, deeper cloak. Your techniques recover twice as fast and every slash heals you.', 0, 10, 24),
  ],
  kuregumo: [
    realm('Lightning runs through you for 8 seconds: faster slashes, longer reach, quicker feet, and a dash that shocks and stuns everyone it passes through.', 900, 8, 18),
    realm('The whole field freezes over at once, and nobody on it moves for 3 seconds.', 780, 14, 30),
    realm('Three tides roll out both ways, one after another, and soak and sweep away everyone.', 0, 14, 34),
  ],
  tobimune: [
    realm('You become the flock. Strike five times in a row, from feather to feather, and nothing can touch you.', 420, 5, 14),
    realm('The owl sees everything. For 7 seconds enemies and their arrows crawl, even ones who arrive late, and every hit on them lands far harder.', 900, 8, 20),
    realm('A far wider fire that burns for 7 seconds. If you fall while it burns, you rise from the ashes with a third of your health.', 0, 10, 26),
  ],
  magatsumi: [
    realm('Five dragonflies in a row, each piercing the whole field in a blink.', 330, 9, 30),
    realm('The centipede coils around you for 6 seconds, bursting out again every second.', 900, 12, 26),
    realm('The whole field becomes the jar. Everyone in it is drained, and you can drink from five at once.', 0, 16, 34),
  ],
  koyoi: [
    realm('Lilies follow your sword for 8 seconds. Every slash blooms, cutting everyone around it.', 780, 6, 18),
    realm('A mimosa bursts on every enemy, up to five. All of them are blinded, and you breathe the pollen for 10 seconds.', 780, 8, 22),
    realm('The giant lily blooms bigger, lasts longer and follows you. It costs 12% of your full health.', 0, 14, 30),
  ],
  kumeyuri: [
    realm('The banquet moves into your sword for 8 seconds. You are quicker, every slash makes enemies drunk, and drunk ones take far more from it.', 780, 8, 20),
    realm('Everyone on the field dances to your side, then stands there dazed for 2 seconds.', 780, 8, 24),
    realm('Not one last round but three, each harder on enemies who are already drunk.', 0, 16, 36),
  ],
}

const split = (id: RealmId) => {
  const [blade, slot] = id.split('-') as [Blade, string]
  return { blade, slot: Number(slot) as Slot }
}
const slots = [0, 1, 2] as const

export const realmsOf = (blade: Blade): RealmId[] => slots.map((slot) => `${blade}-${slot}` as const)

export const realmCard = (id: RealmId) => {
  const { blade, slot } = split(id)
  const { name } = kits[blade].abilities[slot]
  return { name: `True Realm: ${name}`, move: name, does: realms[blade][slot].does }
}

/** The blade's kit with the run's True Realms in place. */
export const kitWith = (blade: Blade, owned: readonly RealmId[]): Kit => {
  const kit = kits[blade]
  const abilities = slots.map((slot) =>
    owned.includes(`${blade}-${slot}`) ? { ...kit.abilities[slot], ...realms[blade][slot], realm: true as const } : kit.abilities[slot],
  ) as unknown as Kit['abilities']
  return { ...kit, abilities }
}
