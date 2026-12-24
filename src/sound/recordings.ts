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

export const createRecordings = (ctx: BaseAudioContext, out: AudioNode, files = urls) => {
  const loading = new Map<string, Promise<AudioBuffer | null>>()
  const ready = new Map<string, AudioBuffer>()
  const last = new Map<string, number>()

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

  const start = (buffer: AudioBuffer, at: number, gain: number, into: AudioNode) => {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const level = ctx.createGain()
    level.gain.value = gain
    source.connect(level).connect(into)
    source.start(at)
    return source
  }

  /** Plays a file at the time `at`. False if there is none, or it hasn't arrived yet, so that something else can be heard. */
  const recording = (name: string, at: number, gain = 1) => {
    const buffer = ready.get(name)
    if (!buffer) {
      void load(name)
      return false
    }
    if (Math.abs(at - (last.get(name) ?? -1)) >= APART) {
      last.set(name, at)
      start(buffer, at, gain, out)
    }
    return true
  }

  /** Repeats a file until stopped. Null if there is none. */
  const loop = (name: string, into: AudioNode) => {
    if (!files[name]) return null
    let stopped = false
    let source: AudioBufferSourceNode | null = null
    void load(name).then((buffer) => {
      if (!buffer || stopped) return
      source = start(buffer, ctx.currentTime, 1, into)
      source.loop = true
      ;[source.loopStart, source.loopEnd] = loopOf(buffer.duration)
    })
    return () => {
      stopped = true
      source?.stop()
    }
  }

  return { load, recording, loop }
}
