export type Blade = 'enten' | 'kuregumo' | 'tobimune' | 'magatsumi' | 'koyoi' | 'kumeyuri'

export const bladeNames: Record<Blade, string> = {
  enten: 'Enten',
  kuregumo: 'Kuregumo',
  tobimune: 'Tobimune',
  magatsumi: 'Magatsumi',
  koyoi: 'Koyoi',
  kumeyuri: 'Kumeyuri',
}

export interface SectionInfo {
  id: string
  label: string
  blade: Blade
}

/** Page order. The blade sets each section's palette; labels stay plain. */
export const sections = [
  { id: 'intro', label: 'Intro', blade: 'enten' },
  { id: 'about', label: 'About', blade: 'kuregumo' },
  { id: 'projects', label: 'Projects', blade: 'tobimune' },
  { id: 'skills', label: 'Skills', blade: 'magatsumi' },
  { id: 'experience', label: 'Experience', blade: 'koyoi' },
  { id: 'contact', label: 'Contact', blade: 'kumeyuri' },
] as const satisfies readonly SectionInfo[]
