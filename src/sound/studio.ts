import { createRecordings } from './recordings'

/* The few building blocks every sound is made from. */

/** Plays one sound that starts at the time `at`, in seconds on the audio clock. */
export interface Cue {
  (studio: Studio, at: number): void
  /** The files an opening's cue is made of, which it waits for, and the seconds until the last of them lands. */
  files?: readonly string[]
  lands?: number
}

interface Shape {
  /** When it starts, and how long until it has died away. */
  at: number
  lasts: number
  /** How loud it gets, 0 to 1, and how many seconds that takes. */
  gain: number
  attack?: number
  /** Where it is heard from: -1 left, 1 right. */
  pan?: number
  /** Where it goes instead of straight out. */
  into?: AudioNode
}

export type Studio = ReturnType<typeof createStudio>

export const createStudio = (ctx: BaseAudioContext) => {
  // Everything goes through a limiter, so several sounds at once never crackle
  const master = ctx.createDynamicsCompressor()
  master.threshold.value = -14
  master.ratio.value = 8
  master.attack.value = 0.003
  master.connect(ctx.destination)
  const out = ctx.createGain()
  out.gain.value = 0.55
  // Everything but a sound that is meant to be heard alone
  const rest = ctx.createGain()
  rest.connect(master)
  out.connect(rest)
  const alone = ctx.createGain()
  alone.gain.value = out.gain.value
  alone.connect(master)

  const fill = (seconds: number, sample: (i: number) => number) => {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = sample(i)
    return buffer
  }
  const white = fill(3, () => Math.random() * 2 - 1)

  /** Whether a sound's time has passed, as when an opening is joined partway. The rest of it still plays. */
  const past = (at: number) => at < ctx.currentTime - 0.05

  /** Rises to its full loudness, then dies away. */
  const shaped = ({ at, lasts, gain, attack = 0.005, pan = 0, into = out }: Shape) => {
    const level = ctx.createGain()
    level.gain.setValueAtTime(0.0001, at)
    level.gain.exponentialRampToValueAtTime(Math.max(gain, 0.0002), at + attack)
    level.gain.exponentialRampToValueAtTime(0.0001, at + lasts)
    if (pan) {
      const side = ctx.createStereoPanner()
      side.pan.value = pan
      level.connect(side).connect(into)
    } else level.connect(into)
    return level
  }

  /** A plain note, gliding from `from` to `to` hertz. */
  const tone = ({ from, to = from, type = 'sine', ...shape }: Shape & { from: number; to?: number; type?: OscillatorType }) => {
    if (past(shape.at)) return
    const wave = ctx.createOscillator()
    wave.type = type
    wave.frequency.setValueAtTime(from, shape.at)
    wave.frequency.exponentialRampToValueAtTime(to, shape.at + shape.lasts)
    wave.connect(shaped(shape))
    wave.start(shape.at)
    wave.stop(shape.at + shape.lasts + 0.02)
  }

  /** Air, water or fire: noise through a filter that moves from `from` to `to` hertz. */
  const hiss = ({ from, to = from, q = 0.8, filter = 'bandpass', ...shape }: Shape & { from: number; to?: number; q?: number; filter?: BiquadFilterType }) => {
    if (past(shape.at)) return
    const noise = ctx.createBufferSource()
    noise.buffer = white
    noise.loop = true
    const sieve = ctx.createBiquadFilter()
    sieve.type = filter
    sieve.Q.value = q
    sieve.frequency.setValueAtTime(from, shape.at)
    sieve.frequency.exponentialRampToValueAtTime(to, shape.at + shape.lasts)
    noise.connect(sieve).connect(shaped(shape))
    noise.start(shape.at, Math.random() * 2)
    noise.stop(shape.at + shape.lasts + 0.02)
  }

  const strings = new Map<number, AudioBuffer>()
  /** A plucked string. Each note is worked out once and kept. */
  const pluck = ({ note, ...shape }: Omit<Shape, 'attack'> & { note: number }) => {
    if (past(shape.at)) return
    let buffer = strings.get(note)
    if (!buffer) {
      // A short burst of noise going round and round, a little duller each time
      const loop = Array.from({ length: Math.round(ctx.sampleRate / note) }, () => Math.random() * 2 - 1)
      buffer = fill(1.6, (i) => {
        const k = i % loop.length
        const now = loop[k]!
        loop[k] = (now + loop[(k + 1) % loop.length]!) * 0.4975
        return now
      })
      strings.set(note, buffer)
    }
    const string = ctx.createBufferSource()
    string.buffer = buffer
    string.connect(shaped({ ...shape, attack: 0.002 }))
    string.start(shape.at)
    string.stop(shape.at + shape.lasts + 0.02)
  }

  /** Noise that never stops, for ambience. Its loudness breathes by `sway`, once every `every` seconds. */
  const drone = ({ into, gain, from, q = 0.5, filter = 'lowpass', sway = 0, every = 8 }: { into: AudioNode; gain: number; from: number; q?: number; filter?: BiquadFilterType; sway?: number; every?: number }) => {
    const noise = ctx.createBufferSource()
    noise.buffer = white
    noise.loop = true
    const sieve = ctx.createBiquadFilter()
    sieve.type = filter
    sieve.frequency.value = from
    sieve.Q.value = q
    const level = ctx.createGain()
    level.gain.value = gain
    noise.connect(sieve).connect(level).connect(into)
    const breath = ctx.createOscillator()
    breath.frequency.value = 1 / every
    const depth = ctx.createGain()
    depth.gain.value = gain * sway
    breath.connect(depth).connect(level.gain)
    noise.start(0, Math.random() * 2)
    breath.start()
    return () => {
      noise.stop()
      breath.stop()
    }
  }

  return { ctx, out, rest, alone, master, tone, hiss, pluck, drone, ...createRecordings(ctx, out) }
}
