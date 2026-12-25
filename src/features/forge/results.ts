import type { Blade } from '../../content/sections'
import type { TechniqueId } from '../../content/techniques'
import type { Trait } from './result'

export const traitNames: Record<Trait, string> = {
  precision: 'Precision',
  adaptability: 'Adaptability',
  aggression: 'Aggression',
  control: 'Control',
  resilience: 'Resilience',
  versatility: 'Versatility',
  instinct: 'Instinct',
}

/** What each blade says about the answers. About the quiz, not about who the visitor is. */
export const readings: Record<Blade, string> = {
  enten: 'You picked your moment, then used whatever the other side gave you. Inkwater’s three goldfish work the same way.',
  kuregumo: 'You kept coming, never the same way twice, and always on your terms. Stormcoil answers with lightning, ice and water.',
  tobimune: 'You trusted your gut, moved when you had to and planned to still be standing at the end. Emberwing burns, heals and is suddenly somewhere else.',
  magatsumi: 'You waited, watched and struck once, hard. Thornswarm has a web for the waiting and a centipede for the rest.',
  koyoi: 'You jumped first and asked how deep it was later. Palebloom is a prototype, and it holds nothing back either.',
  kumeyuri: 'You turned most problems into a party and stayed the host. Nightrevel makes everyone a guest at its banquet.',
}

/** What each technique does in the series, in one line. Sources are listed in README.md. */
export const techniqueNotes: Record<TechniqueId, string> = {
  kuro: 'A black goldfish and a slash that flies far past the blade’s reach.',
  aka: 'A red goldfish that swallows an attack, so it can be sent back.',
  nishiki: 'A tricolor goldfish that wraps its wielder in speed and strength.',
  mei: 'A bolt of lightning, stronger the longer it is charged.',
  yui: 'Ice that freezes a target or rises as walls and spikes.',
  kou: 'A flood of water that carries the lightning further and feeds the ice.',
  karasu: 'Trade places with any of the blade’s black feathers in an instant.',
  fukuro: 'Owl eyes open in the sky and find whoever they are looking for.',
  suzaku: 'Feathers catch fire. The flames burn enemies and heal the wielder.',
  kumo: 'A web spreads over the ground and holds whatever it catches.',
  tonbo: 'The dragonfly: a single piercing strike, placed exactly.',
  mukade: 'A centipede shoots out and cuts straight through the earth.',
  chou: 'The butterfly: a slash that lands wherever its wielder wants, and no armor stops it.',
  kodoku: 'Marks an area, drains the life of everything in it and hands it to the wielder.',
  yuri: 'A giant white lily opens.',
  'yuri-type-0': 'The lily fully unleashed. The wielder’s own body pays for it.',
  mimosa: 'Mimosa flowers burst and blind enemies, while their pollen strengthens the wielder.',
  'mimosa-type-0': 'The mimosa fully unleashed. The wielder’s own body pays for it.',
  en: 'A banquet that leaves its guests drunk and seeing things.',
  yu: 'A game in which the wielder moves everything around them at will.',
}
