export type Blade = 'enten' | 'kuregumo' | 'tobimune' | 'magatsumi' | 'koyoi' | 'kumeyuri'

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
