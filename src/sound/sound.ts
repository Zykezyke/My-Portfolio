import type { createAmbience, Surroundings } from './ambience'
import type { Cue, Studio } from './studio'
import { isLoop, setOf, type SoundSet } from './sets'

/*
 * Sound for the whole site. It is on until the visitor turns it off, and that choice is kept. Browsers
 * hold it back until the first click, tap or key press, so everything is loaded before that and only has to
 * start. Sets of sounds (sets.ts) can be off on their own.
 * A sound with a file in src/sound/files plays that. Any other is made by studio.ts as it plays.
 *
 *   play('slash')            one of the cues in cues.ts, or its file
 *   play((studio, at) => …)  a cue of your own, starting `at` that time
 *   playOpening('enten')     an opening's, which is joined partway if it can't be heard at once. Returns how to end it early
 *   playFile('card-riposte') a file only. False if it can't be heard right now
 *   playAlone('trial-rift')  the same, with everything else fading out around it. endHush() ends that early
 *   prepare(['hammer-1'])    files that are about to be needed
 *   prepareLater(['a-loop']) files that can wait until sound is heard
 *   whenLoaded(['enten'])    resolves once these can play at once, or won't be heard at all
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
let context: AudioContext | null = null
let ready: { studio: Studio; cues: Cues; setScene: (...heard: Heard) => void } | null = null
/** Whether the browser lets the page make sound. */
let allowed = false
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((listen) => listen())

/** A visitor who saves data. */
const network = (): { saveData?: boolean } => (navigator as Navigator & { connection?: object }).connection ?? {}

/** Files to load, in this order, and those that can wait until there is something to hear. */
const queue = ['unsheathe', 'tap']
const later: string[] = []
/** How many are loaded at a time, so that the first ones aren't held up by the rest. */
const AT_ONCE = 3
let loading = 0
const fill = () => {
  if (!ready || !on) return
  const { studio } = ready
  while (loading < AT_ONCE) {
    const heard = context?.state === 'running'
    // Many visitors never turn sound on, so someone who saves data only downloads what they will hear
    const name = heard || !network().saveData ? (queue.shift() ?? (heard ? later.shift() : undefined)) : undefined
    if (!name) return
    loading++
    // Loops take a lot of memory once decoded, so only the one that plays is
    void (isLoop(name) ? studio.fetchAhead(name) : studio.load(name)).finally(() => {
      loading--
      fill()
    })
  }
}

let opening: Promise<void> | null = null
/** Gets everything ready to be heard, without making a sound. */
const open = () =>
  (opening ??= (async () => {
    if (!context) {
      context = new AudioContext({ latencyHint: 'interactive' })
      context.addEventListener('statechange', () => {
        if (context?.state === 'running') {
          allowed = true
          refresh()
          joinOpening()
          fill()
        }
        tell()
      })
    }
    const [{ createStudio }, cues, { createAmbience }] = await Promise.all([import('./studio'), import('./cues'), import('./ambience')])
    const studio = createStudio(context)
    ready = { studio, cues, setScene: createAmbience(studio) }
    fill()
    refresh()
    joinOpening()
    tell()
  })().catch(() => {
    // Tried again with the next click
    opening = null
  }))

/** Browsers only allow sound after a click, tap or key press, so this runs from one. */
const start = async () => {
  if (!on || typeof AudioContext === 'undefined') return
  allowed = true
  const opened = open()
  await Promise.all([context?.resume(), opened])
}

/** Hearing only what should be heard now: nothing while sound is off or the tab is hidden. */
const refresh = () => {
  if (!context) return
  const heard = on && !document.hidden
  // The game has music where the site has a blade's surroundings
  if (context.state === 'running') {
    if (on && setIsOn(key === 'sound' ? 'backgrounds' : 'music')) ready?.setScene(...ambience)
    else ready?.setScene(null)
  }
  if (!heard) void context.suspend()
  else if (allowed) void context.resume()
}

/** Loads what the page needs before it can be heard, once the page itself has loaded. */
const openEarly = () => {
  if (on && typeof AudioContext !== 'undefined' && document.readyState === 'complete') void open()
}

/** Whether sound was still waiting when the press going on now began, which is what that press is for. */
let pressWoke = false
if (typeof window !== 'undefined') {
  const wake = () => on && context?.state !== 'running' && void start().catch(() => {})
  const press = (event: Event) => {
    pressWoke = soundState() === 'waiting'
    // Touching the screen isn't enough for a browser until the finger is lifted
    if ((event as PointerEvent).pointerType !== 'touch') wake()
  }
  // Ahead of the page, which may keep some of these to itself
  for (const kind of ['pointerdown', 'keydown'] as const) window.addEventListener(kind, press, true)
  for (const kind of ['pointerup', 'click'] as const) window.addEventListener(kind, wake, true)
  // The page has had its click by now
  window.addEventListener('click', () => (pressWoke = false))
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) joinOpening = nothing
    refresh()
  })
  window.addEventListener('load', () => openEarly(), { once: true })
}

export const soundIsOn = () => on

/** What a visitor can expect: 'waiting' is on, but held back by the browser until they click, tap or press a key. */
export const soundState = () => (!on ? 'off' : typeof AudioContext === 'undefined' || context?.state === 'running' ? 'on' : 'waiting')

/** Gives this page a sound switch of its own, kept apart from the rest of the site's. `otherwise` is where it starts. */
export const ownSwitch = (name: string, otherwise: boolean) => {
  key = name
  on = load(otherwise)
  openEarly()
  tell()
}

export const setSound = async (next: boolean) => {
  on = next
  try {
    localStorage.setItem(key, next ? 'on' : 'off')
  } catch {
    // Not saved, which is fine
  }
  tell()
  if (next) await start()
  refresh()
}

/** What the sound button does. If sound was still waiting, the click has started it, and must not turn it off again. */
export const toggleSound = async () => {
  const wake = on && (pressWoke || soundState() === 'waiting')
  pressWoke = false
  const asked = performance.now()
  await (wake ? start() : setSound(!on))
  if (performance.now() - asked < 300) play('tap')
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
  tell()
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
const heardIn = (wait: number) => context!.currentTime + SOON + wait - Math.max(0, Math.min(wait, context!.outputLatency || 0))

const canPlay = () => ready !== null && context?.state === 'running'

/** Plays a sound now, or `wait` seconds from now. Silent while sound is off, and never saved up for later. */
export const play = (cue: CueName | Cue, wait = 0, set: SoundSet = typeof cue === 'string' ? setOf(cue) : 'openings') => {
  if (set === 'openings' && !wait) return void playOpening(cue)
  if (on && setIsOn(set) && canPlay()) sound(ready!.studio, cue, wait)
}

const sound = (studio: Studio, cue: CueName | Cue, wait: number, lands?: number) => {
  const { cues } = ready!
  if (typeof cue === 'function') cue(studio, heardIn(wait))
  else if (!studio.recording(cue, heardIn(wait + (lands ?? cues.strikes[cue] ?? 0)))) cues.cues[cue](studio, heardIn(wait))
}

const nothing = () => {}
/** Begins the sound of an opening that is playing in silence, once it can be heard. */
let joinOpening = nothing
/** Seconds after which an opening is as good as over, unless it lands later than that. */
const OVER = 2.2

/** Plays the sound of an opening. If it can't be heard yet, it is joined at the point the opening has reached. `lands` is when the moment it leads up to is seen, for one that can last longer or shorter. Returns how to end it early, with whatever it still had to come. */
export const playOpening = (cue: CueName | Cue, lands = typeof cue === 'string' ? undefined : cue.lands) => {
  joinOpening = nothing
  if (!on || !setIsOn('openings')) return nothing
  const began = performance.now()
  const late = () => (performance.now() - began) / 1000
  let ended = false
  let end = () => {}

  const begin = () => {
    if (ended || !on || late() > Math.max(OVER, lands ?? 0)) return
    if (!canPlay()) {
      joinOpening = begin
      return
    }
    joinOpening = nothing
    const { studio } = ready!
    const coming = (typeof cue === 'string' ? [cue] : (cue.files ?? [])).filter(studio.expects)
    if (coming.length) {
      void Promise.all(coming.map(studio.load)).then(begin)
      return
    }
    const level = studio.ctx.createGain()
    level.gain.setValueAtTime(1, studio.ctx.currentTime)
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
    sound(own, cue, -late(), lands)
    end = () => {
      level.gain.setTargetAtTime(0, studio.ctx.currentTime, 0.04)
      window.setTimeout(() => level.disconnect(), 400)
    }
  }
  begin()
  return () => {
    ended = true
    end()
  }
}

/** Plays a sound file so that it lands `wait` seconds from now. Returns false if there is none or it can't be heard right now. */
export const playFile = (name: string, wait = 0, gain = 1) =>
  on && setIsOn(setOf(name)) && canPlay() && ready!.studio.recording(name, heardIn(wait), gain)

/** Seconds over which everything else falls silent before a sound that is heard alone, how long it stays silent once that lands, and how long it takes to return. */
const HUSH = { fades: 0.7, holds: 2.1, returns: 1.6 }
/** Plays a sound file so that it lands `wait` seconds from now, and lets everything else, music included, fade out around it. */
export const playAlone = (name: string, wait = 0, gain = 1) => {
  if (!on || !setIsOn(setOf(name)) || !canPlay()) return false
  const { ctx, rest, alone, recording } = ready!.studio
  const at = heardIn(wait)
  if (!recording(name, at, gain, alone)) return false
  const [from, quiet] = [Math.max(ctx.currentTime, at - HUSH.fades - 0.12), Math.max(ctx.currentTime + 0.05, at - 0.12)]
  rest.gain.cancelScheduledValues(ctx.currentTime)
  rest.gain.setValueAtTime(rest.gain.value, from)
  rest.gain.linearRampToValueAtTime(0, quiet)
  rest.gain.setValueAtTime(0, at + HUSH.holds)
  rest.gain.linearRampToValueAtTime(1, at + HUSH.holds + HUSH.returns)
  return true
}
/** Ends that silence early. */
export const endHush = () => {
  if (!ready) return
  const { ctx, rest } = ready.studio
  rest.gain.cancelScheduledValues(ctx.currentTime)
  rest.gain.setTargetAtTime(1, ctx.currentTime, 0.12)
}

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

/** Loads sound files ahead of time, in this order, unless sound is off. Names without a file are skipped. */
export const prepare = (names: readonly string[]) => {
  queue.push(...names)
  fill()
}
/** The same for those that may be needed at some point. They wait until everything else is there and sound is heard. */
export const prepareLater = (names: readonly string[]) => {
  later.push(...names)
  fill()
}

/** Resolves once these files are ready to be heard, whether or not the browser allows sound yet. At once if they won't be. */
export const whenLoaded = async (names: readonly string[]) => {
  const wanted = names.filter((name) => setIsOn(setOf(name)))
  if (!on || !wanted.length || typeof AudioContext === 'undefined' || (network().saveData && context?.state !== 'running')) return
  // Ahead of everything that isn't waited for
  queue.unshift(...wanted)
  await open()
  await Promise.all(wanted.map((name) => ready?.studio.load(name)))
}

/** Sets which blade's surroundings are heard behind the page. `music` is a file to play in their place, if there is one. */
export const setAmbience = (blade: Surroundings | null, music?: string) => {
  if (ambience[0] === blade && ambience[1] === music) return
  ambience = [blade, music]
  // By far the largest files, and never heard before the browser allows sound
  if (blade) prepareLater([music ?? `${blade}-loop`])
  refresh()
}
