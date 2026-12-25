export type Blade = 'enten' | 'kuregumo' | 'tobimune' | 'kumeyuri' | 'koyoi' | 'magatsumi'

/**
 * What visitors read, in the order every page lists the blades. Magatsumi always comes last.
 * The ids are older than these names and stay as they are: saved results and runs,
 * the database and the sound files all use them.
 */
export const bladeNames: Record<Blade, string> = {
  enten: 'Inkwater',
  kuregumo: 'Stormcoil',
  tobimune: 'Emberwing',
  kumeyuri: 'Nightrevel',
  koyoi: 'Palebloom',
  magatsumi: 'Thornswarm',
}

/** How an address names a blade. */
export const bladeSlug = (blade: Blade) => bladeNames[blade].toLowerCase()

/** The blade an address asks for, by its name or, in older links, by its id. */
export const bladeFromSlug = (slug: string | null) =>
  (Object.keys(bladeNames) as Blade[]).find((blade) => blade === slug || bladeSlug(blade) === slug)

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
  { id: 'skills', label: 'Skills', blade: 'kumeyuri' },
  { id: 'experience', label: 'Experience', blade: 'koyoi' },
  { id: 'contact', label: 'Contact', blade: 'magatsumi' },
] as const satisfies readonly SectionInfo[]
