import { useSyncExternalStore } from 'react'

const query = () => window.matchMedia('(width < 40rem)')
const watch = (changed: () => void) => {
  const width = query()
  width.addEventListener('change', changed)
  return () => width.removeEventListener('change', changed)
}

/** Whether the window is as narrow as a phone. */
export const useNarrow = () => useSyncExternalStore(watch, () => query().matches)
