import { moments } from './moments'
import { isLoop } from './sets'

/* The sound files in src/sound/files, by name and without their extension. The build lists the ones
   that exist, so a missing file is never asked for. */

const found = import.meta.glob<string>('./files/*.mp3', { eager: true, query: '?url&no-inline', import: 'default' })
export const urls: Record<string, string> = Object.fromEntries(Object.entries(found).map(([path, url]) => [path.slice('./files/'.length, -'.mp3'.length), url]))

/** Seconds before the same file can start again. Twice at once it only gets louder. */
const APART = 0.045
/** A loop starts this far in, past the silence MP3 files begin with. */
const SKIP = 0.1

/** The part of a loop that repeats, in seconds. See files/README.md. */
export const loopOf = (duration: number): [number, number] => {
  const whole = Math.floor(duration)
  return duration - whole > SKIP + 0.1 ? [SKIP, SKIP + whole] : [0, duration]
}

/** Seconds a sound joined partway takes to come in, so that it doesn't click. */
const EASE = 0.008
/** The same once it has already landed. */
const LATE_EASE = 0.12

/** Music and surroundings take up 10 to 40 MB each once decoded, so only what plays is kept, and this many that did. */
const KEPT = 1

export const createRecordings = (ctx: BaseAudioContext, out: AudioNode, files = urls) => {
  const fetching = new Map<string, Promise<ArrayBuffer>>()
  const loading = new Map<string, Promise<AudioBuffer | null>>()
  const ready = new Map<string, AudioBuffer>()
  const failed = new Set<string>()
  const last = new Map<string, number>()
  /** The latest of each still playing, to stop it early. */
  const playing = new Map<string, { source: AudioBufferSourceNode; level: GainNode }>()

  /** How many times each loop is playing, and those that have stopped, the latest last. */
  const looping = new Map<string, number>()
  const idle: string[] = []
  const forget = (name: string) => {
    ready.delete(name)
    loading.delete(name)
  }

  const get = (name: string) => {
    let data = fetching.get(name)
    if (!data) {
      // Until it can be heard, the page's own downloads go first
      data = fetch(files[name]!, { priority: ctx.state === 'running' ? 'auto' : 'low' }).then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(response.statusText))))
      fetching.set(name, data)
      // Tried again the next time it is wanted
      data.catch(() => fetching.delete(name))
    }
    return data
  }

  /** Only fetches a file, for a loop that would take up memory before it is played. */
  const fetchAhead = async (name: string) => {
    if (files[name] && !loading.has(name)) await get(name).catch(() => {})
  }

  const load = (name: string) => {
    if (!files[name]) return Promise.resolve(null)
    let buffer = loading.get(name)
    if (!buffer) {
      buffer = get(name)
        .then((data) => ctx.decodeAudioData(data))
        .then((decoded) => {
          ready.set(name, decoded)
          return decoded
        })
        .catch(() => {
          loading.delete(name)
          failed.add(name)
          return null
        })
        .finally(() => fetching.delete(name))
      loading.set(name, buffer)
    }
    return buffer
  }

  /** Whether there is a file that hasn't arrived yet, and still may. */
  const expects = (name: string) => name in files && !ready.has(name) && !failed.has(name)

  const start = (buffer: AudioBuffer, at: number, gain: number, into: AudioNode, from = 0, ease = EASE) => {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const level = ctx.createGain()
    level.gain.value = gain
    if (from) {
      level.gain.setValueAtTime(0, at)
      level.gain.linearRampToValueAtTime(gain, at + ease)
    }
    source.connect(level).connect(into)
    source.start(at, from)
    return { source, level }
  }

  /** Plays a file so that it lands at the time `at` (see moments.ts), joining it partway if it is too late to start from the top. False if there is none, or it hasn't arrived yet, so that something else can be heard. */
  const recording = (name: string, at: number, gain = 1, into = out) => {
    const buffer = ready.get(name)
    if (!buffer) {
      void load(name)
      return false
    }
    // Too little is left of it to be worth hearing
    const begins = Math.max(at - (moments[name] ?? 0), ctx.currentTime)
    const from = begins - (at - (moments[name] ?? 0))
    if (from > 0 && from > buffer.duration - 0.1) return true
    if (Math.abs(at - (last.get(name) ?? -1)) >= APART) {
      last.set(name, at)
      playing.set(name, start(buffer, begins, gain, into, from, at < ctx.currentTime ? LATE_EASE : EASE))
    }
    return true
  }

  /** Lets a file that is playing fade out at once. */
  const silence = (name: string) => {
    const now = playing.get(name)
    if (!now) return
    playing.delete(name)
    now.level.gain.cancelScheduledValues(ctx.currentTime)
    now.level.gain.setTargetAtTime(0, ctx.currentTime, 0.03)
    now.source.stop(ctx.currentTime + 0.2)
  }

  /** Repeats a file until stopped. Null if there is none. */
  const loop = (name: string, into: AudioNode) => {
    if (!files[name]) return null
    let stopped = false
    let source: AudioBufferSourceNode | null = null
    looping.set(name, (looping.get(name) ?? 0) + 1)
    if (idle.includes(name)) idle.splice(idle.indexOf(name), 1)
    void load(name).then((buffer) => {
      if (!buffer || stopped) return
      source = start(buffer, ctx.currentTime, 1, into).source
      source.loop = true
      ;[source.loopStart, source.loopEnd] = loopOf(buffer.duration)
    })
    return () => {
      if (stopped) return
      stopped = true
      source?.stop()
      const left = looping.get(name)! - 1
      looping.set(name, left)
      if (left || !isLoop(name)) return
      // The browser keeps the file itself, so hearing one again only takes a moment
      idle.push(name)
      while (idle.length > KEPT) forget(idle.shift()!)
    }
  }

  return { load, fetchAhead, expects, recording, silence, loop }
}
