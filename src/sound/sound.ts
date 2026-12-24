import type { createAmbience, Surroundings } from './ambience'
import type { Cue, Studio } from './studio'

/*
 * Sound for the whole site. It is off until the visitor turns it on, and that choice is kept.
 * A sound with a file in src/sound/files plays that. Any other is made by studio.ts as it plays.
 *
 *   play('slash')            one of the cues in cues.ts, or its file
 *   play((studio, at) => …)  a cue of your own, starting `at` that time
 *   playFile('card-riposte') a file only. False if it can't be heard right now
 *   prepare(['hammer-1'])    files that are about to be needed
 *   setAmbience('koyoi')     what is heard quietly behind the page, or null for nothing
 *   ownSwitch('name', true)  a switch for this page alone, as the game has
 */

type Cues = typeof import('./cues')
export type CueName = keyof Cues['cues']
type Heard = Parameters<ReturnType<typeof createAmbience>>

let key = 'sound'
const load = (otherwise = false) => {
  try {
    const kept = localStorage.getItem(key)
    return kept ? kept === 'on' : otherwise
  } catch {
    return otherwise
  }
}

let on = load()
let ambience: Heard = [null]
/** Files asked for before there was anything to load them with. */
const wanted = new Set<string>()
let context: AudioContext | null = null
let ready: { studio: Studio; cues: Cues; setScene: (...heard: Heard) => void } | null = null
const listeners = new Set<() => void>()

/** Browsers only allow sound after a click, tap or key press, so this runs from one. */
const start = async () => {
  if (!on || typeof AudioContext === 'undefined') return
  if (context) return context.resume()
  context = new AudioContext({ latencyHint: 'interactive' })
  const [{ createStudio }, cues, { createAmbience }] = await Promise.all([import('./studio'), import('./cues'), import('./ambience')])
  const studio = createStudio(context)
  ready = { studio, cues, setScene: createAmbience(studio) }
  prepare([...Object.keys(cues.cues), ...wanted])
  refresh()
}

/** Hearing only what should be heard now: nothing while sound is off or the tab is hidden. */
const refresh = () => {
  if (!context) return
  const heard = on && !document.hidden
  if (on) ready?.setScene(...ambience)
  else ready?.setScene(null)
  void (heard ? context.resume() : context.suspend())
}

const wake = () => void start().catch(() => {})
if (typeof window !== 'undefined') {
  // Not `pointerdown`, which doesn't count as a tap on phones
  for (const kind of ['pointerup', 'keydown'] as const) window.addEventListener(kind, () => on && context?.state !== 'running' && wake())
  document.addEventListener('visibilitychange', refresh)
}

export const soundIsOn = () => on

/** Gives this page a sound switch of its own, kept apart from the rest of the site's. `otherwise` is where it starts. */
export const ownSwitch = (name: string, otherwise: boolean) => {
  key = name
  on = load(otherwise)
  listeners.forEach((listen) => listen())
}

export const setSound = async (next: boolean) => {
  on = next
  try {
    localStorage.setItem(key, next ? 'on' : 'off')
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
  const { studio, cues } = ready
  const at = context.currentTime + 0.01 + wait
  if (typeof cue === 'function') cue(studio, at)
  else if (!studio.recording(cue, at + (cues.starts[cue] ?? 0))) cues.cues[cue](studio, at)
}

/** Plays a sound file. Returns false if there is none or it can't be heard right now. */
export const playFile = (name: string, wait = 0, gain = 1) =>
  on && ready !== null && context?.state === 'running' && ready.studio.recording(name, context.currentTime + 0.01 + wait, gain)

/** Loads sound files ahead of time, once sound is on. Names without a file are skipped. */
export const prepare = (names: readonly string[]) => {
  for (const name of names) {
    if (ready) void ready.studio.load(name)
    else wanted.add(name)
  }
}

/** Sets which blade's surroundings are heard behind the page. `music` is a file to play in their place, if there is one. */
export const setAmbience = (blade: Surroundings | null, music?: string) => {
  if (ambience[0] === blade && ambience[1] === music) return
  ambience = [blade, music]
  refresh()
}
