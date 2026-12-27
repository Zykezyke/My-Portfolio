import type { Blade } from '../../content/sections'
import type { Ability } from './rules/blades'
import type { Card } from './rules/cards'
import { isShadow, musicFor } from './rules/levels'
import { costs } from './rules/pool'
import { kitWith, type Slot } from './rules/realms'
import { WREATH } from './sim/abilities'
import { TICK } from './sim/world'
import type { Burst, Run, Status, World } from './sim/types'

/* Which sound file belongs to what in the game. Names follow the owner's sound guide. */

/** `enten-kuro`, `enten-kuro-tr` as a True Realm, or `enten-kuro-deep-shoal` as its variant. */
export const techniqueFile = (blade: Blade, { sound }: Pick<Ability, 'sound'>) => `${blade}-${sound}`

/** The same for the technique about to be used: Magatsumi's sound different at each stage. */
export const castFile = ({ run, kit }: Pick<World, 'run' | 'kit'>, slot: Slot) => {
  const file = techniqueFile(run.blade, kit.abilities[slot])
  // Endless Coil is the centipede as it always sounds, only more of it
  const plain = kit.abilities[slot].sound === ENDLESS_SOUND ? 'magatsumi-mukade' : kit.abilities[slot].realm ? null : file
  if (run.blade !== 'magatsumi' || !plain) return file
  if (slot === 2) return run.evo === 0 ? 'garden-open' : file
  const stage = Math.min(2, run.evo)
  const paid = run.evo === 3 || run.pool >= costs[slot]
  if (stage === 1 || (stage === 2 && !paid)) return plain
  return stage === 2 && plain !== file && slot === 1 ? coils[0] : `${plain}-${stage + 1}`
}
const ENDLESS_SOUND = 'mukade-3'
/** Endless Coil's three wraps, each tighter and heavier. */
const coils = ['magatsumi-coil', 'magatsumi-coil-2', 'magatsumi-coil-3'] as const
/** What is heard as the centipede wraps around the player without a new cast: Endless Coil's next wrap, or the end of Iron Coil. */
export const wreathFile = ({ kit, zones }: Pick<World, 'kit' | 'zones'>) => {
  if (kit.abilities[1].sound !== ENDLESS_SOUND) return 'magatsumi-iron'
  const again = zones.filter(({ kind, life }) => kind === 'wreath' && life > 0).at(-1)?.slash?.again ?? 0
  return coils[Math.max(1, 2 - again)]!
}
/** What only Magatsumi's garden and its stages sound like. */
const garden = ['magatsumi-tonbo-1', 'magatsumi-tonbo-3', 'magatsumi-mukade-1', 'magatsumi-mukade-3', ...coils, 'magatsumi-iron', 'magatsumi-eclosion', 'magatsumi-eclosion-cut', 'magatsumi-eclosion-sheath', 'magatsumi-eclosion-after', 'garden-open', 'garden-close', 'garden-evolve', 'garden-reborn']

/** Seconds from a technique taking effect until what its sound is about: Aka giving back what it swallowed, the water reaching the player, the first eruption. */
export const lands: Partial<Record<string, number>> = { 'enten-aka': 40 * TICK, 'kuregumo-kou': 13 * TICK, 'magatsumi-mukade-3': WREATH.closes * TICK, 'magatsumi-coil': WREATH.closes * TICK }

/** What is heard when something takes effect by itself, and how loud: something picked up, a card at work, or a technique that goes on after its own sound. */
const effects: Partial<Record<Burst, readonly [file: string, gain?: number]>> = {
  land: ['thud'], plunge: ['thud'], tide: ['tide'], steam: ['steam'], thorn: ['thorn'], cinder: ['cinder'],
  shoal: ['enten-shoal', 0.5], boost: ['enten-unleash'], bolt: ['kuregumo-bolt'], crow: ['tobimune-crow'], recall: ['tobimune-crow', 0.7], flames: ['tobimune-rebirth'], ashes: ['tobimune-ashes'],
  mukade: ['magatsumi-lash'], erupt: ['magatsumi-erupt', 0.7], lily: ['koyoi-lily'], petals: ['koyoi-petals'], bloom: ['koyoi-bloom', 0.8], union: ['koyoi-union'], call: ['kumeyuri-round'],
  // Only Echo and its like bring the haze up again
  haze: ['kumeyuri-en', 0.5],
}
const gifts = ['gift-heal', 'gift-gauge', 'gift-might'] as const
/** Null for what makes no sound, or is already part of its technique's. */
export const effectOf = (kind: Burst, r: number, kit: World['kit']): readonly [file: string, gain?: number] | null => {
  if (kind === 'gift') return [gifts[r] ?? gifts[0]]
  // Unless it is Awakened, the goldfish gives back what it swallowed within its own sound
  if (kind === 'aka') return kit.abilities[1].realm ? ['enten-return'] : null
  return effects[kind] ?? null
}

/** The techniques whose effects last, each with a quiet loop of its own. */
export const lingers = [
  'enten-kuro', 'enten-aka', 'enten-nishiki', 'kuregumo-mei', 'kuregumo-yui', 'kuregumo-kou', 'tobimune-fukuro', 'tobimune-suzaku',
  'magatsumi-mukade', 'magatsumi-kodoku', 'koyoi-yuri', 'koyoi-mimosa', 'koyoi-yuri-type-0', 'kumeyuri-en', 'kumeyuri-yu', 'kumeyuri-last-call',
].map((name) => `${name}-linger`)

/** Ticks over which a lingering sound fades as its effect runs out. */
const FADES = 30
/** How loud it is when the effect is on the enemies rather than around the player. */
const AFAR = 0.6

/** Which lingering sounds belong to this moment of the fight, and how loud each is. */
export const lingeringIn = ({ run, player: p, zones, foes, phase }: World): Record<string, number> => {
  if (phase === 'won' || phase === 'over') return {}
  const { blade } = run
  const zone = (kind: World['zones'][number]['kind']) => Math.max(0, ...zones.filter((one) => one.kind === kind).map(({ life }) => life))
  const on = (status: Status) => Math.max(0, ...foes.filter(({ hp }) => hp > 0).map((foe) => foe.status[status]))
  const heard: Record<string, number> = {}
  const add = (name: string, left: number, afar = 0) => {
    const loud = Math.max(Math.min(1, left / FADES), Math.min(1, afar / FADES) * AFAR)
    if (loud > 0) heard[`${blade}-${name}-linger`] = loud
  }
  switch (blade) {
    case 'enten':
      add('kuro', p.imbue)
      add('aka', Math.max(p.guard, p.boost))
      add('nishiki', p.cloak)
      break
    case 'kuregumo':
      add('mei', p.imbue)
      add('yui', p.rime, on('frozen'))
      add('kou', p.rain, zone('pool'))
      break
    case 'tobimune':
      add('fukuro', Math.max(p.hush, p.night), on('marked'))
      add('suzaku', p.flames)
      break
    case 'magatsumi':
      add('mukade', p.coil)
      add('kodoku', run.open ? FADES : 0)
      break
    case 'koyoi':
      add('yuri', Math.max(p.imbue, zone('bed')))
      add('mimosa', p.pollen, zone('smoke'))
      add('yuri-type-0', zone('lily'))
      break
    case 'kumeyuri':
      add('en', Math.max(p.imbue, p.venom), on('drunk'))
      add('yu', Math.max(p.mask, p.dance))
      add('last-call', Math.max(p.share, p.rounds))
  }
  return heard
}

/** What is heard when a card is taken. The later ones are for cards that have no sound of their own. */
export const cardFiles = (card: Card) => (card.type === 'realm' ? ['true-realm'] : [`card-${card.id}`, 'reward'])

/** The music of this level and the next. The largest files, so never more than are about to be heard. */
export const loopsAhead = (level: number) => [...new Set([musicFor(level), ...(isShadow(level) ? ['shadow-loop-2', 'shadow-loop-3'] : []), musicFor(level + 1)])]

const common = [
  ...['slash-1', 'slash-2', 'slash-3', 'hit', 'hurt', 'dash', 'sprint', 'pogo', 'parry', 'parry-2', 'parry-3', 'thud', 'boss', 'defeat', 'reward', 'true-realm', 'level-up', 'train', 'combo-lost'],
  ...['charge-gather', 'charge-gather-quick', 'charge-gather-snap', 'charge-home', 'charge-full', 'charge-draw', 'charge-flash', 'charge-slice', 'charge-flesh', 'charge-flesh-2', 'charge-flesh-3'],
  ...['e', 'd', 'c', 'b', 'a'].map((rank) => `rank-${rank}`),
  ...['jump', 'jump-air', 'ward', 'block', 'warn', 'beaten', 'clear', ...gifts, 'steam', 'thorn', 'cinder'],
  ...['juggle-launch', 'juggle-fall', 'arrow-snap'],
  ...['foe-swing', 'foe-shoot', 'foe-cast', 'foe-wisp', 'foe-rush', 'shield-clang', 'shield-break', 'banner', 'elite-arrive'],
]
const forBosses = ['beaten-boss', 'tide', 'boss-intro', 'seal-up', 'seal-break', 'boss-rise']
const forShadow = ['intro', 'butterfly', 'draw', 'grasp', 'needle', 'swarm', 'snare', 'flutter', 'garden', 'gale', 'storm', 'stance', 'harvest', 'coil', 'crimson', 'eclosion', 'eclosion-cut', 'eclosion-sheath', 'eclosion-after', 'omen'].map((name) => `shadow-${name}`)

/** Whether a fight can start without it: the music and the lingering sounds are most of the download. */
export const canWait = (name: string) => /-(loop(-\d+)?|linger)$/.test(name)

/** Everything a fight needs, to be loaded before it starts. */
export const fightFiles = (run: Pick<Run, 'blade' | 'realms'> & { level?: number }) => [
  ...common,
  // From a level before they are needed
  ...((run.level ?? 1) >= 9 ? forBosses : []),
  ...(isShadow(run.level ?? 1) || isShadow((run.level ?? 1) + 1) ? forShadow : []),
  ...kitWith(run.blade, run.realms).abilities.map((ability) => techniqueFile(run.blade, ability)),
  ...lingers.filter((name) => name.startsWith(run.blade)),
  ...{ enten: ['enten-aka-parry', 'enten-shoal', 'enten-return', 'enten-unleash'], kuregumo: ['shatter', 'zap', 'kuregumo-bolt'], tobimune: ['feathers', 'black-fire', 'tobimune-crow', 'tobimune-rebirth', 'tobimune-ashes'], magatsumi: [...garden, 'magatsumi-lash', 'magatsumi-erupt'], koyoi: ['bloom', 'koyoi-lily', 'koyoi-petals', 'koyoi-bloom', 'koyoi-union'], kumeyuri: ['kumeyuri-round'] }[run.blade],
]
