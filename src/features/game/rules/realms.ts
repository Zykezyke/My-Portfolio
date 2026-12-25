import type { Blade } from '../../../content/sections.ts'
import { kits, type Kit } from './blades.ts'

/* True Realms, which players know as Awakened techniques: very rare cards that turn one of the blade's three techniques into something else
   for the rest of the run. Each technique has two of them, a first and a variant, and can only hold
   one. They don't take up a technique slot. All of them are this game's own. */

export type Slot = 0 | 1 | 2
export type RealmId = `${Blade}-${Slot}` | `${Blade}-${Slot}-b`

interface Realm {
  does: string
  /** As in Ability. */
  cooldown: number
  windup: number
  lasts: number
}

const realm = (does: string, cooldown: number, windup: number, lasts: number): Realm => ({ does, cooldown, windup, lasts })

const first: Record<Blade, readonly [Realm, Realm, Realm]> = {
  enten: [
    realm('The black goldfish swims with your sword for 8 seconds. Every slash you make throws an Inkstream of its own.', 780, 8, 20),
    realm('The red goldfish circles you for 4 seconds and swallows everything, even while you attack. Then it goes back at everyone who attacked you, half as strong again.', 1080, 2, 14),
    realm('A longer, deeper cloak. Your techniques recover twice as fast and every slash heals you.', 0, 10, 24),
  ],
  kuregumo: [
    realm('Skybreak strikes, and the lightning stays in you for 8 seconds: faster slashes, longer reach, quicker feet, and a dash that shocks and stuns everyone it passes through.', 900, 8, 18),
    realm('The whole field freezes over for 3 seconds, even arrows and spells in the air, and the cold keeps biting. Hit a frozen enemy and the ice shatters, hurting it badly and cutting everyone beside it.', 780, 14, 30),
    realm('Rain pours over the whole field for 10 seconds. It keeps hurting, drenching and slowing everyone under it. It takes half the gauge.', 0, 14, 30),
  ],
  tobimune: [
    realm('You become the flock. Strike five times in a row, from feather to feather, and nothing can touch you.', 420, 5, 14),
    realm('The owl sees everything. For 7 seconds enemies and their arrows crawl, even ones who arrive late, and every hit on them lands far harder.', 900, 8, 20),
    realm('A far wider fire that burns for 7 seconds and heals you by two fifths of your health. If you fall while it burns, you rise from the ashes with a third of your health.', 0, 10, 26),
  ],
  magatsumi: [
    realm('Five dragonflies in a row, each piercing the whole field in a blink. They hit harder with every stage of your life pool.', 330, 9, 30),
    realm('The centipede coils around you for 6 seconds, bursting out again every second, harder with every stage of your life pool.', 900, 12, 26),
    realm('The garden covers the whole field, and every enemy you beat gives a quarter more life.', 0, 10, 24),
  ],
  koyoi: [
    realm('Lilies follow your sword for 8 seconds. Every slash blooms, wider with each level, cutting everyone around it.', 780, 6, 18),
    realm('One giant mimosa pops and blinds every enemy, leaving clouds of pollen across the field. Touch one and for 10 seconds you hit harder, move faster, take less damage and recover sooner.', 960, 12, 28),
    realm('The giant lily covers the whole field at once, lasts longer and follows you, and every strike that lands heals you. It costs 12% of your full health.', 0, 14, 30),
  ],
  kumeyuri: [
    realm('The haze rolls out, and the banquet moves into your sword for 8 seconds. You are quicker, every slash makes enemies drunk, and drunk ones take twice as much from it.', 720, 8, 20),
    realm('Everyone on the field dances to your side, then takes a heavy blow and stands there dazed for 2 seconds. Nobody can hurt you as they come.', 660, 8, 24),
    realm('Not one last round but three, each harder on the drunk. One more copy of you joins in, and each does 25% of your damage.', 0, 16, 36),
  ],
}

interface Variant extends Realm {
  /** Follows the technique's name. */
  title: string
  /** Follows the technique's sound file name. */
  sound: string
}
const variant = (title: string, does: string, cooldown: number, windup: number, lasts: number, sound: string): Variant => ({ title, does, cooldown, windup, lasts, sound })

const second: Record<Blade, readonly [Variant, Variant, Variant]> = {
  enten: [
    variant('Deep Shoal', 'Ten black goldfish scatter across the field and burst into small slashes. After the first burst, an enemy takes half the damage from the others.', 480, 8, 22, 'deep-shoal'),
    variant('Divine Protection', 'The red goldfish swallows attacks for 2 seconds and keeps them. Use it again to take them in: for 8 seconds your damage, speed, toughness and recovery all double, and grow further with every extra attack, up to 10 times.', 1200, 2, 14, 'divine-protection'),
    variant('Torn Scales', 'For 6 seconds you hit over twice as hard and your techniques recover five times as fast, but you take 25% more damage.', 0, 10, 24, 'torn-scales'),
  ],
  kuregumo: [
    variant('Dark Current', 'Skybreak strikes, and black lightning runs through you for only 5 seconds. Slashes hit far harder and jump to two more enemies, or up to five at higher levels, and your dash stuns for longer. It takes longer to come back.', 1260, 8, 18, 'black-lightning'),
    variant('Rime', 'Frost covers you for 6 seconds. Nothing can hurt you, enemies close by slow down, and arrows and spells freeze in the air around you. Every attack the frost stops brings the next Rime a second and a half closer.', 840, 10, 22, 'rime'),
    variant('Maelstrom', 'A whirlpool opens ahead for 5 seconds, wider with each level. It drags everyone in, and drenches and grinds them. It takes half the gauge.', 0, 14, 30, 'maelstrom'),
  ],
  tobimune: [
    variant('Hunting Flock', 'Black feathers cover everything while nothing can touch you. Then they scatter, and every enemy takes a massive hit.', 1500, 5, 85, 'hunting-crows'),
    variant('Moonless Night', 'The eyes close, and for three and a half seconds nothing moves but you. Every hit does twice the damage, and as the eyes open again, everyone is cut at once.', 1020, 8, 20, 'moonless-night'),
    variant('Black Fire', 'The phoenix burns black for 7 seconds. Any damage you take grows straight back, and you are stronger, faster and recover sooner. When it dies down, it takes a quarter of the health you have left.', 0, 10, 26, 'black-fire'),
  ],
  magatsumi: [
    variant('Crimson Wings', 'One giant dragonfly crosses the field, then comes back. It stuns everyone it passes through, both times, and hits harder with every stage of your life pool.', 480, 12, 28, 'crimson-wings'),
    variant('Undermine', 'The centipede goes underground and bursts out under five enemies at a time, three times over, harder with every stage of your life pool.', 540, 12, 26, 'undermine'),
    variant('Last One Standing', 'Everyone in the garden is drunk and turns on each other. It cuts half again as hard, and every enemy you beat gives half again as much life.', 0, 10, 24, 'last-one-standing'),
  ],
  koyoi: [
    variant('Black Lily', 'For 6 seconds every slash opens a black lily, far sharper and wider with each level. Each one costs 1% of your full health.', 780, 6, 18, 'black-lily'),
    variant('Golden Grove', 'No smoke and no blinding: you breathe all of the pollen yourself. For 10 seconds you are far stronger and faster, and you heal.', 840, 8, 22, 'golden-grove'),
    variant('Full Wither', 'One bloom covers the whole field and strikes a single time, with everything it has. It costs 15% of your full health, and gives back 4% for each enemy it hits, up to 20%.', 0, 18, 36, 'full-wither'),
  ],
  kumeyuri: [
    variant('Poisoned Cup', 'Everyone on the field drinks. For 8 seconds they are drunk, and drunk enemies keep losing health.', 900, 8, 24, 'poisoned-cup'),
    variant('Masked Guest', 'The dancers get drunk, and you slip away among them. For 4 seconds nobody can find or hurt you, and your slashes hit three times as hard.', 840, 8, 20, 'masked-guest'),
    variant('Shared Cup', 'For 8 seconds everyone drinks from one cup: more than half of what you do to one enemy happens to all the others too. Copies of you join in, as before.', 0, 16, 32, 'shared-cup'),
  ],
}

const split = (id: RealmId) => {
  const [blade, slot, other] = id.split('-') as [Blade, string, string?]
  return { blade, slot: Number(slot) as Slot, varies: other === 'b' }
}
const slots = [0, 1, 2] as const

export const slotOf = (id: RealmId) => split(id).slot

/** Every True Realm a blade can get: two for each technique. */
export const realmsOf = (blade: Blade): RealmId[] => slots.flatMap((slot) => [`${blade}-${slot}`, `${blade}-${slot}-b`] as const)

/** The ones still open to a run. A technique that already has one can't get another. */
export const realmsLeft = (blade: Blade, owned: readonly RealmId[]) => {
  const taken = owned.map(slotOf)
  return realmsOf(blade).filter((id) => !taken.includes(slotOf(id)))
}

export const realmCard = (id: RealmId) => {
  const { blade, slot, varies } = split(id)
  const { name } = kits[blade].abilities[slot]
  const { does, title } = varies ? second[blade][slot] : { ...first[blade][slot], title: '' }
  const full = title ? `${name}, ${title}` : name
  return { name: `Awakened: ${full}`, short: full, move: name, does }
}

/** The blade's kit with the run's True Realms in place. */
export const kitWith = (blade: Blade, owned: readonly RealmId[]): Kit => {
  const kit = kits[blade]
  const abilities = slots.map((slot) => {
    const id = owned.find((one) => slotOf(one) === slot)
    if (!id) return kit.abilities[slot]
    const varies = split(id).varies
    const { does, cooldown, windup, lasts } = (varies ? second : first)[blade][slot]
    const sound = `${kit.abilities[slot].sound}-${varies ? second[blade][slot].sound : 'tr'}`
    return { ...kit.abilities[slot], does, cooldown, windup, lasts, sound, realm: realmCard(id).short }
  }) as unknown as Kit['abilities']
  return { ...kit, abilities }
}
