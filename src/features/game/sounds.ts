import type { Blade } from '../../content/sections'
import type { Ability } from './rules/blades'
import type { Card } from './rules/cards'
import { isShadow, musicFor } from './rules/levels'
import { costs, stageOf } from './rules/pool'
import { kitWith, type Slot } from './rules/realms'
import { WREATH } from './sim/abilities'
import { TICK } from './sim/world'
import type { Run, Status, World } from './sim/types'

/* Which sound file belongs to what in the game. Names follow the owner's sound guide. */

/** `enten-kuro`, `enten-kuro-tr` as a True Realm, or `enten-kuro-deep-shoal` as its variant. */
export const techniqueFile = (blade: Blade, { sound }: Pick<Ability, 'sound'>) => `${blade}-${sound}`

/** The same for the technique about to be used: Magatsumi's sound different at each stage. */
export const castFile = ({ run, kit }: Pick<World, 'run' | 'kit'>, slot: Slot) => {
  const file = techniqueFile(run.blade, kit.abilities[slot])
  if (run.blade !== 'magatsumi' || kit.abilities[slot].realm) return file
  if (slot === 2) return run.evo === 0 ? 'garden-open' : file
  const stage = stageOf(run.evo)
  const paid = run.evo === 3 || run.pool >= costs[slot]
  return stage === 1 || (stage === 2 && !paid) ? file : `${file}-${stage + 1}`
}
/** What only Magatsumi's garden and its stages sound like. */
const garden = ['magatsumi-tonbo-1', 'magatsumi-tonbo-3', 'magatsumi-mukade-1', 'magatsumi-mukade-3', 'garden-open', 'garden-close', 'garden-evolve', 'garden-reborn']

/** Seconds from a technique taking effect until what its sound is about: Aka giving back what it swallowed, the water reaching the player, the first eruption. */
export const lands: Partial<Record<string, number>> = { 'enten-aka': 40 * TICK, 'kuregumo-kou': 13 * TICK, 'magatsumi-mukade-undermine': 28 * TICK, 'magatsumi-mukade-3': WREATH.closes * TICK }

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
      add('mukade', Math.max(p.coil, p.burrow))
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
export const cardFiles = (card: Card) => (card.type === 'realm' ? ['true-realm'] : card.type === 'technique' ? [`card-${card.id}`, 'reward'] : ['reward'])

/** The music of this level and the next. The largest files, so never more than are about to be heard. */
export const loopsAhead = (level: number) => [...new Set([musicFor(level), ...(isShadow(level) ? ['shadow-loop-2', 'shadow-loop-3'] : []), musicFor(level + 1)])]

const common = [
  ...['slash-1', 'slash-2', 'slash-3', 'hit', 'hurt', 'dash', 'sprint', 'pogo', 'parry', 'parry-2', 'parry-3', 'thud', 'boss', 'defeat', 'reward', 'true-realm', 'level-up', 'train', 'combo-lost'],
  ...['charge-gather', 'charge-gather-quick', 'charge-gather-snap', 'charge-home', 'charge-full', 'charge-draw', 'charge-flash', 'charge-slice', 'charge-flesh', 'charge-flesh-2', 'charge-flesh-3'],
  ...['e', 'd', 'c', 'b', 'a'].map((rank) => `rank-${rank}`),
  ...['foe-swing', 'foe-shoot', 'foe-cast', 'foe-wisp', 'foe-rush', 'shield-clang', 'shield-break', 'banner', 'elite-arrive'],
]
const forBosses = ['boss-intro', 'seal-up', 'seal-break', 'boss-rise']
const forShadow = ['intro', 'butterfly', 'draw', 'grasp', 'needle', 'swarm', 'snare', 'flutter', 'garden', 'gale', 'storm', 'stance', 'harvest'].map((name) => `shadow-${name}`)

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
  ...{ enten: ['enten-aka-parry'], kuregumo: ['shatter', 'zap'], tobimune: ['feathers', 'black-fire'], magatsumi: garden, koyoi: ['bloom'], kumeyuri: [] }[run.blade],
]
