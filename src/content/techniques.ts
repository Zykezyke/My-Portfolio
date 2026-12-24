import type { Blade } from './sections.ts'

/**
 * This site's own names for the techniques, as listed in PROJECT_INSTRUCTIONS.md section 4. The ids stay
 * as they are, because saved results and the sound files use them. Kumeyuri's third is unrevealed in the
 * series, so it is left out.
 */
export const techniqueNames = {
  enten: { kuro: 'Inkstream', aka: 'Scarlet Maw', nishiki: 'Threefold Veil' },
  kuregumo: { mei: 'Skybreak', yui: 'Frostlock', kou: 'Floodwall' },
  tobimune: { karasu: 'Plumeshift', fukuro: 'Golden Gaze', suzaku: 'Pyre Mantle' },
  magatsumi: { kumo: 'Snareweb', tonbo: 'Needle Flight', mukade: 'Carapace Rush', chou: 'Flutterfall', kodoku: 'Devouring Garden' },
  koyoi: { yuri: 'White Requiem', 'yuri-type-0': 'White Requiem: Unbound', mimosa: 'Blinding Blush', 'mimosa-type-0': 'Blinding Blush: Unbound' },
  kumeyuri: { en: 'Heady Haze', yu: 'Puppet Waltz' },
} as const satisfies Record<Blade, Record<string, string>>

type Named = typeof techniqueNames
export type TechniqueId = { [B in Blade]: keyof Named[B] }[Blade]

export interface Technique {
  id: TechniqueId
  name: string
  blade: Blade
}

const list = (blade: Blade) =>
  Object.entries(techniqueNames[blade]).map(([id, name]): Technique => ({ id: id as TechniqueId, name, blade }))

export const techniques: Record<Blade, readonly Technique[]> = {
  enten: list('enten'),
  kuregumo: list('kuregumo'),
  tobimune: list('tobimune'),
  magatsumi: list('magatsumi'),
  koyoi: list('koyoi'),
  kumeyuri: list('kumeyuri'),
}
