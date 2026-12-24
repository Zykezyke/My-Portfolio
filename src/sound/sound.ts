import type { createAmbience, Surroundings } from './ambience'
import type { Cue, Studio } from './studio'
import { setOf, type SoundSet } from './sets'

/*
 * Sound for the whole site. It is on until the visitor turns it off, and that choice is kept. Browsers
 * hold it back until the first click, tap or key press. Sets of sounds (sets.ts) can be off on their own.
 * A sound with a file in src/sound/files plays that. Any other is made by studio.ts as it plays.
 *
 *   play('slash')            one of the cues in cues.ts, or its file
 *   play((studio, at) => …)  a cue of your own, starting `at` that time
 *   playOpening('enten')     the same, and returns how to fade it out early
 *   playFile('card-riposte') a file only. False if it can't be heard right now
 *   prepare(['hammer-1'])    files that are about to be needed
 *   linger({ name: 1 })      loops that go with effects that last, and how loud each is
 *   setAmbience('koyoi')     what is heard quietly behind the page, or null for nothing
 *   ownSwitch('name', true)  a switch for this page alone, as the game has
 */

type Cues = typeof import('./cues')
export type CueName = keyof Cues['cues']
type Heard = Parameters<ReturnType<typeof createAmbience>>

let key = 'sound'
const load = (otherwise = true) => {
  try {
    const kept = localStorage.getItem(key)
    return kept ? kept === 'on' : otherwise
  } catch {
    return otherwise
  }
}

let on = load()
let ambience: Heard = [null]

const loadOff = (): SoundSet[] => {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem('sound-sets-off') ?? '[]')
    return Array.isArray(kept) ? kept : []
  } catch {
    return []
  }
}
let off = new Set(loadOff())
export const setIsOn = (set: SoundSet) => !off.has(set)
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
  // The game has music where the site has a blade's surroundings
  if (on && setIsOn(key === 'sound' ? 'backgrounds' : 'music')) ready?.setScene(...ambience)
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

/** Turns one set of sounds on or off. */
export const switchSet = (set: SoundSet, next: boolean) => {
  off = new Set(off)
  if (next) off.delete(set)
  else off.add(set)
  try {
    localStorage.setItem('sound-sets-off', JSON.stringify([...off]))
  } catch {
    // Not saved, which is fine
  }
  listeners.forEach((listen) => listen())
  refresh()
}

/** Tells you whenever sound, or a set of sounds, is turned on or off. Returns how to stop. */
export const onSound = (listen: () => void) => {
  listeners.add(listen)
  return () => void listeners.delete(listen)
}

/** Seconds ahead that sounds are put on the audio clock. */
const SOON = 0.01
/** When to play something so that it is heard `wait` seconds from now, even through a headset that takes a while. */
const heardIn = (wait: number) => context!.currentTime + SOON + wait - Math.min(wait, context!.outputLatency || 0)

/** Plays a sound now, or `wait` seconds from now. Silent while sound is off, and never saved up for later. */
export const play = (cue: CueName | Cue, wait = 0, set: SoundSet = typeof cue === 'string' ? setOf(cue) : 'openings') => {
  if (!on || !setIsOn(set) || !ready || context?.state !== 'running') return
  sound(ready.studio, cue, wait)
}

const sound = (studio: Studio, cue: CueName | Cue, wait: number) => {
  const { cues } = ready!
  if (typeof cue === 'function') cue(studio, heardIn(wait))
  else if (!studio.recording(cue, heardIn(wait + (cues.strikes[cue] ?? 0)))) cues.cues[cue](studio, heardIn(wait))
}

/** Plays the sound of an opening. Returns how to end it early, with whatever it still had to come. */
export const playOpening = (cue: CueName | Cue) => {
  if (!on || !setIsOn('openings') || !ready || context?.state !== 'running') return () => {}
  const { studio } = ready
  const { currentTime } = context
  const level = context.createGain()
  level.gain.setValueAtTime(1, currentTime)
  level.connect(studio.out)
  // The same studio, but everything it makes goes through this one opening's level
  const own: Studio = {
    ...studio,
    out: level,
    tone: (shape) => studio.tone({ into: level, ...shape }),
    hiss: (shape) => studio.hiss({ into: level, ...shape }),
    pluck: (shape) => studio.pluck({ into: level, ...shape }),
    recording: (name, at, gain) => studio.recording(name, at, gain, level),
  }
  sound(own, cue, 0)
  return () => {
    level.gain.setTargetAtTime(0, studio.ctx.currentTime, 0.04)
    window.setTimeout(() => level.disconnect(), 400)
  }
}

/** Plays a sound file so that it lands `wait` seconds from now. Returns false if there is none or it can't be heard right now. */
export const playFile = (name: string, wait = 0, gain = 1) =>
  on && setIsOn(setOf(name)) && ready !== null && context?.state === 'running' && ready.studio.recording(name, heardIn(wait), gain)

/** Stops a sound file that is playing. */
export const silence = (name: string) => ready?.studio.silence(name)

const lingering = new Map<string, { level: GainNode; loud: number; stop: (() => void) | null }>()
/** Keeps these loops going, each as loud as given from 0 to 1, and lets every other one fade out. */
export const linger = (levels: Readonly<Record<string, number>>) => {
  if (!ready || !context) return
  const { studio } = ready
  const wanted = on && setIsOn('lingering') ? levels : {}
  for (const [name, loud] of Object.entries(wanted)) {
    let one = lingering.get(name)
    if (!one) {
      const level = context.createGain()
      level.gain.value = 0
      level.connect(studio.out)
      one = { level, loud: 0, stop: studio.loop(name, level) }
      lingering.set(name, one)
    }
    if (Math.abs(one.loud - loud) < 0.04) continue
    // Comes in slowly from under the technique's own sound, and leaves with the effect
    one.level.gain.setTargetAtTime(loud, context.currentTime, loud > one.loud ? 0.25 : 0.06)
    one.loud = loud
  }
  for (const [name, { level, stop }] of lingering) {
    if (name in wanted) continue
    lingering.delete(name)
    level.gain.cancelScheduledValues(context.currentTime)
    level.gain.setTargetAtTime(0, context.currentTime, 0.06)
    window.setTimeout(() => {
      stop?.()
      level.disconnect()
    }, 400)
  }
}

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
