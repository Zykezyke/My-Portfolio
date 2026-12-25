import { bladeNames } from '../content/sections'

/* Which sounds a visitor can turn off together. */

/** On the site, and then in the game, which has sounds of its own. */
export const siteSets = {
  openings: 'Section openings',
  backgrounds: 'Section backgrounds',
  forge: 'Hammer and quench',
  small: 'Taps and unsheathing',
}
export const gameSets = {
  openings: 'Openings',
  music: 'Music',
  fight: 'Slashes, hits and dodges',
  techniques: 'Techniques',
  lingering: 'Lingering effects',
  cards: 'Cards and results',
}
export type SoundSet = keyof typeof siteSets | keyof typeof gameSets

/** Music, or what is heard behind a page: by far the largest files. */
export const isLoop = (name: string) => /-loop(-\d+)?$/.test(name)

/** The set a sound file or cue belongs to. */
export const setOf = (name: string): SoundSet => {
  if (name in bladeNames || name === 'trial-opening') return 'openings'
  if (name.endsWith('-linger')) return 'lingering'
  if (/^(furnace|hammer|quench)/.test(name)) return 'forge'
  if (name === 'tap' || name === 'unsheathe') return 'small'
  if (/^(card-|reward$|true-realm$|defeat$|level-up$|train$|clear$)/.test(name)) return 'cards'
  if (name.split('-')[0]! in bladeNames || ['shatter', 'feathers', 'black-fire', 'bloom'].includes(name)) return 'techniques'
  if (name.startsWith('garden-')) return 'techniques'
  return 'fight'
}
