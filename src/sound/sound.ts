import type { Surroundings } from './ambience'
import type { Cue, Studio } from './studio'

/*
 * Sound for the whole site. It is off until the visitor turns it on, and that choice is kept.
 * Nothing is recorded: studio.ts makes every sound as it plays, and is only loaded once needed.
 *
 *   play('slash')            one of the cues in cues.ts
 *   play((studio, at) => …)  a cue of your own, starting `at` that time
 *   setAmbience('koyoi')     what is heard quietly behind the page, or null for nothing
 */

type Cues = typeof import('./cues')
export type CueName = keyof Cues['cues']

const KEY = 'sound'
const load = () => {
  try {
    return localStorage.getItem(KEY) === 'on'
  } catch {
    return false
  }
}

let on = load()
let ambience: Surroundings | null = null
let context: AudioContext | null = null
let ready: { studio: Studio; cues: Cues['cues']; setScene: (blade: Surroundings | null) => void } | null = null
const listeners = new Set<() => void>()

/** Browsers only allow sound after a click, tap or key press, so this runs from one. */
const start = async () => {
  if (!on || typeof AudioContext === 'undefined') return
  if (context) return context.resume()
  context = new AudioContext({ latencyHint: 'interactive' })
  const [{ createStudio }, { cues }, { createAmbience }] = await Promise.all([import('./studio'), import('./cues'), import('./ambience')])
  const studio = createStudio(context)
  ready = { studio, cues, setScene: createAmbience(studio) }
  refresh()
}

/** Hearing only what should be heard now: nothing while sound is off or the tab is hidden. */
const refresh = () => {
  if (!context) return
  const heard = on && !document.hidden
  ready?.setScene(on ? ambience : null)
  void (heard ? context.resume() : context.suspend())
}

const wake = () => void start().catch(() => {})
if (typeof window !== 'undefined') {
  // Not `pointerdown`, which doesn't count as a tap on phones
  for (const kind of ['pointerup', 'keydown'] as const) window.addEventListener(kind, () => on && context?.state !== 'running' && wake())
  document.addEventListener('visibilitychange', refresh)
}

export const soundIsOn = () => on

export const setSound = async (next: boolean) => {
  on = next
  try {
    localStorage.setItem(KEY, next ? 'on' : 'off')
  } catch {
    // Not saved, which is fine
  }
  listeners.forEach((listen) => listen())
  if (next) await start()
  refresh()
}

/** Tells you whenever sound is turned on or off. Returns how to stop. */
export const onSound = (listen: () => void) => {
  listeners.add(listen)
  return () => void listeners.delete(listen)
}

/** Plays a sound now, or `wait` seconds from now. Silent while sound is off, and never saved up for later. */
export const play = (cue: CueName | Cue, wait = 0) => {
  if (!on || !ready || context?.state !== 'running') return
  const sound = typeof cue === 'function' ? cue : ready.cues[cue]
  sound(ready.studio, context.currentTime + 0.01 + wait)
}

/** Sets which blade's surroundings are heard behind the page. */
export const setAmbience = (blade: Surroundings | null) => {
  if (ambience === blade) return
  ambience = blade
  refresh()
}
