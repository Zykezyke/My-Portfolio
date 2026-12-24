import { moments } from './moments'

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

export const createRecordings = (ctx: BaseAudioContext, out: AudioNode, files = urls) => {
  const loading = new Map<string, Promise<AudioBuffer | null>>()
  const ready = new Map<string, AudioBuffer>()
  const last = new Map<string, number>()
  /** The latest of each still playing, to stop it early. */
  const playing = new Map<string, { source: AudioBufferSourceNode; level: GainNode }>()

  const load = (name: string) => {
    const url = files[name]
    if (!url) return Promise.resolve(null)
    let buffer = loading.get(name)
    if (!buffer) {
      buffer = fetch(url)
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(response.statusText))))
        .then((data) => ctx.decodeAudioData(data))
        .then((decoded) => {
          ready.set(name, decoded)
          return decoded
        })
        .catch(() => {
          // Tried again the next time it is wanted
          loading.delete(name)
          return null
        })
      loading.set(name, buffer)
    }
    return buffer
  }

  const start = (buffer: AudioBuffer, at: number, gain: number, into: AudioNode, from = 0) => {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const level = ctx.createGain()
    level.gain.value = gain
    if (from) {
      level.gain.setValueAtTime(0, at)
      level.gain.linearRampToValueAtTime(gain, at + EASE)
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
    if (Math.abs(at - (last.get(name) ?? -1)) >= APART) {
      last.set(name, at)
      const moment = moments[name] ?? 0
      const begins = Math.max(at - moment, Math.min(at, ctx.currentTime))
      playing.set(name, start(buffer, begins, gain, into, Math.max(0, begins - (at - moment))))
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
    void load(name).then((buffer) => {
      if (!buffer || stopped) return
      source = start(buffer, ctx.currentTime, 1, into).source
      source.loop = true
      ;[source.loopStart, source.loopEnd] = loopOf(buffer.duration)
    })
    return () => {
      stopped = true
      source?.stop()
    }
  }

  return { load, recording, silence, loop }
}
