import type { Blade } from '../content/sections'

const NAME = 'replay-opening'

/** Asks for a blade's opening to play again. The engine listens, once it has loaded. */
export const replay = (blade: Blade) => window.dispatchEvent(new CustomEvent<Blade>(NAME, { detail: blade }))

/** Runs `play` whenever a replay is asked for. Returns how to stop listening. */
export const onReplay = (play: (blade: Blade) => void) => {
  const listen = (event: Event) => play((event as CustomEvent<Blade>).detail)
  window.addEventListener(NAME, listen)
  return () => window.removeEventListener(NAME, listen)
}
