import type { Blade } from '../../../content/sections.ts'
import { kits, type Kit } from './blades.ts'
import type { TechniqueCardId } from './cards.ts'

/* True Realms, which players know as Awakened techniques: cards that turn one of the blade's three techniques into something else
   for the rest of the run. Each technique has two of them, a first and a variant, and can only hold
   one. They don't take up a technique slot. The two always lead to different ways of playing, and each
   has two ability cards that go with it. All of them are this game's own. */

export type Slot = 0 | 1 | 2
export type RealmId = `${Blade}-${Slot}` | `${Blade}-${Slot}-b`

interface Realm {
  does: string
  /** Follows the technique's name. Every variant has one. */
  title?: string
  /** As in Ability. */
  cooldown: number
  windup: number
  lasts: number
  /** The way of playing it leads to, in a word or two. */
  path: string
  /** The ability cards made for it. Each one held brings the technique back sooner. */
  pairs: Pairs
}
type Pairs = readonly [TechniqueCardId, TechniqueCardId]

/** Black Lily and Golden Grove together: ticks they both last, whichever is used, and the share of its strength that each has left. */
export const UNITED = { lasts: 900, share: 0.5 } as const

/** How much sooner each of its two cards brings an Awakened technique back, or fills the gauge for a special. */
export const PAIRED = 0.1

const realm = (path: string, pairs: Pairs, does: string, cooldown: number, windup: number, lasts: number): Realm => ({ does, cooldown, windup, lasts, path, pairs })

const first: Record<Blade, readonly [Realm, Realm, Realm]> = {
  enten: [
    realm('Combo', ['crescendo', 'long-breath'], 'A small black goldfish swims around your sword for 8 seconds. Every slash throws an Inkstream of its own, a tenth stronger with each combo rank.', 780, 8, 20),
    realm('Parry', ['mirror-edge', 'second-wind'], 'The red goldfish circles you for 3 seconds and swallows everything, even while you attack. Each attack counts as a parry, and goes back at whoever made it, a quarter stronger.', 1440, 2, 14),
    realm('Healing', ['red-thread', 'quick-sheath'], 'A longer, deeper cloak. Your techniques recover twice as fast and every slash heals you. As it falls, 30% of all the damage you did under it comes again, shared among everyone left.', 0, 10, 24),
  ],
  kuregumo: [
    realm('Dash', ['second-step', 'ghost-step'], 'Skybreak strikes, and the lightning stays in you for 8 seconds: health that comes back half as fast again, faster slashes, longer reach, quicker feet, and a dash that shocks and stuns everyone it passes through, ready again twice as soon.', 1080, 8, 18),
    realm('Breaking ice', ['shatter', 'heavy-hand'], 'The whole field freezes over for 3 seconds, even arrows and spells in the air, and for 4 seconds after that the ground freezes whoever breaks free. Hit a frozen enemy and the ice shatters: a hard blow, cuts for everyone beside it, and 25% more damage taken for 5 seconds. Every shatter brings the next Frostlock a second closer.', 480, 14, 30),
    realm('Drenching', ['ember-edge', 'steam-burst'], 'Rain pours over the whole field for 10 seconds. It keeps hurting, drenching and slowing everyone under it, and fire and lightning hurt the drenched far more. Every second, lightning strikes the two with the most health left. It takes half the gauge.', 0, 14, 30),
  ],
  tobimune: [
    realm('Dash', ['ghost-step', 'long-shadow'], 'You become the flock. Strike five times in a row, from feather to feather, and nothing can touch you. Each strike counts as a dash. If all five hit, it comes back 40% sooner.', 420, 5, 14),
    realm('Openings', ['opening-cut', 'back-cut'], 'The owl sees everything. For 7 seconds enemies and their arrows are a third slower, even bosses and ones who arrive late. All the while they take 40% more damage, and hit 15% weaker. The time to strike as they begin an attack, or from behind.', 840, 8, 20),
    realm('Fire', ['kindling', 'ember-edge'], 'A far wider fire that burns for 7 seconds, sets everyone near alight, takes a fifth off every hit and heals you by over half of your health, some of it at once. Your slashes burn twice as hot. Every full charged attack blazes up around you, burning everyone close and healing you. If you fall while it burns, you rise from the ashes with a third of your health.', 0, 10, 26),
  ],
  magatsumi: [
    realm('Combo', ['red-thread', 'long-breath'], 'Two dragonflies in a row, each piercing the whole field in a blink and adding to your combo. Whoever they pierce takes 25% more damage for 2 seconds. After 50,000 life there are three. After 100,000, five great ones hit far harder, and it lasts 5 seconds. After 200,000 they blind too, and every hit brings your second technique back a little sooner.', 330, 9, 30),
    { ...realm('Armor', ['thorn-guard', 'iron-stance'], 'The centipede is your armor for 4 seconds and sends little ones out both ways. After 50,000 life it lashes out on every side for 5. After 100,000 it lasts 6, then drags everyone near along, tightens, and lets go in one huge round slash, up to twice as strong for the hits its shell took. After 200,000 those hits heal you, and the slash leaves everyone taking 25% more damage.', 900, 12, 26), title: 'Iron Coil' },
    realm('Life', ['overflow', 'encore'], 'The garden reaches almost twice as far, though it cuts a little softer, and every enemy you beat gives a tenth more life. It spreads with every stage. From 100,000 life on it covers the whole field, and gives a fifth more.', 0, 10, 24),
  ],
  koyoi: [
    realm('Set and burst', ['heavy-hand', 'turning-tide'], 'Five petals fly at the enemy with the least health left and stick in the first one they meet, with no limit to how many. Echo sends more. A charged attack, a parry, a slash that throws them up, your second technique or your special makes them all burst, hurting everyone near and healing you a little. They hurt someone who is alone more. Petals that weren’t needed to beat someone fly on to whoever has the least health then.', 300, 6, 18),
    realm('Blinding', ['shatter', 'steam-burst'], 'One giant mimosa pops and blinds every enemy, so they strike out blindly and bosses aim worse. It hurts whoever is alone more, and leaves clouds of pollen across the field. Touch one and for 10 seconds you hit harder, move faster, take less damage and recover sooner.', 960, 12, 28),
    realm('Whole field', ['overflow', 'first-breath'], 'The giant lily covers the whole field at once, lasts longer and follows you, and every strike that lands heals you. It hits whoever is alone harder. It costs 7% of your full health.', 0, 14, 30),
  ],
  kumeyuri: [
    realm('Drunken slashes', ['long-cut', 'shatter'], 'The haze rolls out, and the banquet moves into your sword for 8 seconds. You are quicker, every slash makes enemies drunk, and drunk ones take twice as much from it.', 540, 8, 20),
    realm('Gathering', ['falling-star', 'third-wave'], 'Everyone on the field dances to your side, then takes a heavy blow and stands there dazed for 2 seconds. Nobody can hurt you as they come.', 480, 8, 24),
    realm('Copies', ['overflow', 'crescendo'], 'Not one last round but three, the first the hardest, and all harder on the drunk. One more copy of you joins in, and each does 25% of your damage. Enemies go for them, too.', 0, 16, 36),
  ],
}

interface Variant extends Realm {
  /** Follows the technique's name. */
  title: string
  /** Follows the technique's sound file name. */
  sound: string
}
const variant = (title: string, path: string, pairs: Pairs, does: string, cooldown: number, windup: number, lasts: number, sound: string): Variant => ({ ...realm(path, pairs, does, cooldown, windup, lasts), title, sound })

const second: Record<Blade, readonly [Variant, Variant, Variant]> = {
  enten: [
    variant('Deep Shoal', 'Blinding', ['shatter', 'steam-burst'], 'Ten black goldfish scatter across the field and burst into small slashes. The ink blinds everyone it hits for two and a half seconds, and for 6 seconds they take 35% more damage. The first burst hits an enemy hardest, and each one after it does less.', 420, 8, 22, 'deep-shoal'),
    variant('Divine Protection', 'Stored strength', ['open-palm', 'turning-tide'], 'The red goldfish swallows attacks for 2 seconds and keeps them. Use it again to take them in: for 5 seconds your damage, speed, toughness and recovery all double, and grow further with every extra attack, up to 10 times. Attacks that land together count as one.', 1560, 2, 14, 'divine-protection'),
    variant('Torn Scales', 'Snowball', ['final-cut', 'last-stand'], 'For 6 seconds you hit more than twice as hard, slash twice as fast and your techniques recover four times as fast, but you take 15% more damage. Every enemy you beat keeps it up half a second longer.', 0, 10, 24, 'torn-scales'),
  ],
  kuregumo: [
    variant('Dark Current', 'Chain lightning', ['fifth-spark', 'crescendo'], 'Skybreak strikes, and black lightning runs through your sword for only 5 seconds. Your health comes back twice as fast, slashes are faster, hit far harder and jump to two more enemies, or up to five at higher levels. It takes longer to come back.', 1260, 8, 18, 'black-lightning'),
    variant('Rime', 'Untouchable', ['mirror-edge', 'turning-tide'], 'Frost covers you for 5 seconds. Nothing can hurt you, enemies close by slow down, and arrows and spells freeze in the air around you. Every attack the frost stops brings the next Rime a second and a half closer.', 900, 10, 22, 'rime'),
    variant('Maelstrom', 'Gathering', ['falling-star', 'third-wave'], 'A whirlpool opens ahead for 4 seconds, wider with each level. It drags everyone in, drenches and grinds them, and your slashes hurt those inside 20% more. It takes half the gauge.', 0, 14, 30, 'maelstrom'),
  ],
  tobimune: [
    variant('Scattered Feathers', 'Throw and return', ['final-cut', 'quick-sheath'], 'Throw six feathers ahead in a fan. They cut whoever they pass and stay where they land. Use it again, and they all fly back to you from wherever they are, cutting far deeper, so stand where your enemies are in between. After 3 seconds they come back by themselves. Whoever is cut takes 35% more damage for 5 seconds, and every feather that comes back grows on your wings. If all six hit on the way back, it comes back 40% sooner.', 600, 8, 20, 'hunting-crows'),
    variant('Moonless Night', 'Time stop', ['shatter', 'crescendo'], 'The eyes close, and for one second nobody moves but you. Bosses only slow down. Every hit does 40% more damage in that second, and as the eyes open again, everyone is cut at once.', 720, 8, 20, 'moonless-night'),
    variant('Black Fire', 'Risk', ['last-stand', 'thorn-guard'], 'The phoenix burns black for 7 seconds, heals you at once and takes a fifth off every hit. Your slashes leave black flames, which burn less but make enemies take 20% more damage. Any damage you take grows straight back, and you are stronger, faster and recover sooner. When it dies down, it takes 15% of the health you have left, and a third of that less for every enemy you beat in the meantime. Beat three, and it’s free.', 0, 10, 26, 'black-fire'),
  ],
  magatsumi: [
    variant('Crimson Wings', 'Stunning', ['shatter', 'final-cut'], 'One red dragonfly crosses the field and stuns everyone it passes through. After 50,000 life it is larger, and comes back for them. After 100,000 it is a giant that hits far harder, both ways. After 200,000 its wind throws everyone towards you and slows them.', 480, 12, 28, 'crimson-wings'),
    variant('Endless Coil', 'Launching', ['swallow-cut', 'sky-step'], 'A centipede crawls out each way. After 50,000 life it bursts out on every side, twice. After 100,000 it wraps around you, drags everyone near along and lets go in a round slash that throws them into the air, three times, each wider and harder. After 200,000 it drags in the whole field, dazes for twice as long, and every hit brings it back sooner.', 540, 12, 26, '3'),
    variant('Last One Standing', 'Weakening', ['grand-finale', 'steam-burst'], 'The two enemies nearest to you in the garden slow down and take 25% more damage from everything, and stay that way for a second after they get out. You get a tenth more life. After 50,000 life it is four of them. From 100,000 on it is everyone nearby, for longer, and you get a fifth more life.', 0, 10, 24, 'last-one-standing'),
  ],
  koyoi: [
    variant('Black Lily', 'Risk', ['last-stand', 'iron-will'], 'For 10 seconds every slash opens a sharp black lily, wider with each level, and no hit can stop you. They cut deeper into whoever is alone. Each lily costs a third of a percent of your full health, and each enemy they beat gives back 3%. With Golden Grove, either one starts both: half as strong, for 15 seconds.', 780, 6, 18, 'black-lily'),
    variant('Golden Grove', 'Speed', ['momentum', 'long-cut'], 'No smoke and no blinding: you breathe all of the pollen yourself. For 10 seconds you hit far harder, move and slash faster, recover twice as fast, and heal. With Black Lily, either one starts both: half as strong, for 15 seconds.', 840, 8, 22, 'golden-grove'),
    variant('Full Wither', 'Finisher', ['grand-finale', 'crescendo'], 'One bloom covers the whole field and strikes a single time, with everything it has, half as hard again below half health, and harder at whoever is alone. Whoever is left takes 25% more damage for 5 seconds. It costs 8% of your full health, and gives back 3% for each enemy it hits, up to 12%.', 0, 18, 36, 'full-wither'),
  ],
  kumeyuri: [
    variant('Poisoned Cup', 'Poison', ['frost-edge', 'ember-edge'], 'Everyone on the field drinks. For 8 seconds they all stay drunk, bosses and latecomers too, and keep losing health, half as much again if they burn or are slowed.', 600, 8, 24, 'poisoned-cup'),
    variant('Masked Guest', 'Ambush', ['back-cut', 'final-cut'], 'The dancers get drunk, and you slip away among them. For 4 seconds nobody can find or hurt you, and your slashes hit three times as hard.', 840, 8, 20, 'masked-guest'),
    variant('Shared Cup', 'Shared pain', ['fever-pitch', 'final-cut'], 'For 8 seconds everyone drinks from one cup: 90% of what you do to one enemy happens to all the others too, everyone stays drunk, and the last one left drinks it all alone. Copies of you join in, as before.', 0, 16, 32, 'shared-cup'),
  ],
}

const split = (id: RealmId) => {
  const [blade, slot, other] = id.split('-') as [Blade, string, string?]
  return { blade, slot: Number(slot) as Slot, varies: other === 'b' }
}
export const slots = [0, 1, 2] as const
/** What the player calls each of them. */
export const slotNames = ['first technique', 'second technique', 'special'] as const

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
  const { does, title, path, pairs } = varies ? second[blade][slot] : { title: '', ...first[blade][slot] }
  const full = title ? `${name}, ${title}` : name
  return { name: `Awakened: ${full}`, short: full, move: name, title, does, path, pairs }
}
/** Which of a run's Awakened techniques this ability card goes with. */
export const pairedWith = (id: TechniqueCardId, realms: readonly RealmId[]) => realms.filter((realm) => realmCard(realm).pairs.includes(id))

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
