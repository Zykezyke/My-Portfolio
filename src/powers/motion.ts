/** How much the artwork moves. `none` is a still picture: no animation of any kind. */
export type Motion = 'full' | 'reduced' | 'none'
export type Choice = Motion | 'auto'

export const choices: readonly Choice[] = ['auto', 'full', 'reduced', 'none']

export interface Specs {
  /** The visitor's system asks for less motion. */
  prefersStill: boolean
  savesData: boolean
  /** Processor threads and memory in GB. Browsers that hide either leave it out. */
  threads?: number
  memory?: number
}

/** The best starting mode for a visitor's system. The engine steps down from here if it struggles. */
export const pickMotion = ({ prefersStill, savesData, threads = 8, memory = 8 }: Specs): Motion => {
  if (prefersStill || threads <= 1 || memory <= 1) return 'none'
  if (savesData || threads <= 4 || memory <= 4) return 'reduced'
  return 'full'
}

export const readSpecs = (): Specs => {
  const { hardwareConcurrency, deviceMemory, connection } = navigator as Navigator & {
    deviceMemory?: number
    connection?: { saveData?: boolean }
  }
  return {
    prefersStill: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    savesData: connection?.saveData ?? false,
    threads: hardwareConcurrency || undefined,
    memory: deviceMemory,
  }
}

export const stepDown = (motion: Motion): Motion => (motion === 'full' ? 'reduced' : 'none')

const KEY = 'motion'
/** Storage can be blocked by the browser; the choice then lasts until the page is closed. */
export const loadChoice = (): Choice => {
  try {
    const saved = localStorage.getItem(KEY)
    return choices.find((choice) => choice === saved) ?? 'auto'
  } catch {
    return 'auto'
  }
}
export const saveChoice = (choice: Choice) => {
  try {
    localStorage.setItem(KEY, choice)
  } catch {
    // Not saved, which is fine
  }
}
