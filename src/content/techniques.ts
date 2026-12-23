import type { Blade } from './sections.ts'

/**
 * Technique names used by the series, as listed in PROJECT_INSTRUCTIONS.md section 4.
 * Kumeyuri's third is unrevealed, so it is left out. Never add an original idea here.
 */
export const techniqueNames = {
  enten: { kuro: 'Kuro', aka: 'Aka', nishiki: 'Nishiki' },
  kuregumo: { mei: 'Mei', yui: 'Yui', kou: 'Kou' },
  tobimune: { karasu: 'Karasu', fukuro: 'Fukuro', suzaku: 'Suzaku' },
  magatsumi: { kumo: 'Kumo', tonbo: 'Tonbo', mukade: 'Mukade', chou: 'Chou', hachi: 'Hachi', kodoku: 'Kodoku' },
  koyoi: { yuri: 'Yuri', 'yuri-type-0': 'Yuri: Type 0', mimosa: 'Mimosa', 'mimosa-type-0': 'Mimosa: Type 0' },
  kumeyuri: { en: 'En', yu: 'Yu' },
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
