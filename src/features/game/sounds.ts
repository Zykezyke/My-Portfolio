import type { Blade } from '../../content/sections'
import type { Ability } from './rules/blades'
import type { Card } from './rules/cards'
import { kitWith } from './rules/realms'
import type { Run } from './sim/types'

/* Which sound file belongs to what in the game. Names follow the owner's sound guide. */

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-')

/** `enten-kuro`, `enten-kuro-tr` as a True Realm, or `enten-kuro-deep-shoal` as its variant. */
export const techniqueFile = (blade: Blade, { name, realm }: Pick<Ability, 'name' | 'realm'>) =>
  `${blade}-${realm === undefined ? slug(name) : realm === name ? `${slug(name)}-tr` : slug(realm)}`

/** What is heard when a card is taken. The later ones are for cards that have no sound of their own. */
export const cardFiles = (card: Card) => (card.type === 'realm' ? ['true-realm'] : card.type === 'technique' ? [`card-${card.id}`, 'reward'] : ['reward'])

/** Everything a fight needs, to be loaded before it starts. */
export const fightFiles = (run: Run) => [
  ...['slash-1', 'slash-2', 'slash-3', 'hit', 'hurt', 'dash', 'parry', 'thud', 'boss', 'defeat', 'reward', 'true-realm', 'trial-loop'],
  ...kitWith(run.blade, run.realms).abilities.map((ability) => techniqueFile(run.blade, ability)),
  ...{ enten: [], kuregumo: ['shatter'], tobimune: ['feathers', 'black-fire'], magatsumi: [], koyoi: ['bloom'], kumeyuri: [] }[run.blade],
]
