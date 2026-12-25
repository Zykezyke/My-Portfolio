import { linger, playFile, setIsOn, silence } from '../../../sound/sound'
import type { SoundSet } from '../../../sound/sets'

/* The fight's sounds: files from src/sound/files, or small synthesized ones made on the spot. */

type Sound = 'slash' | 'hit' | 'heavy' | 'hurt' | 'block' | 'parry' | 'realm' | 'cast' | 'special' | 'jump' | 'dash' | 'beaten' | 'clear' | 'warn' | 'grown' | 'rank'

/** The set each belongs to, if not the fight's own. */
const sets: Partial<Record<Sound, SoundSet>> = { realm: 'techniques', cast: 'techniques', special: 'techniques', clear: 'cards', grown: 'cards' }

export const createSound = () => {
  let audio: AudioContext | null = null
  let out: GainNode | null = null
  let noise: AudioBuffer | null = null
  let on = true
  const last = new Map<Sound, number>()

  const start = () => {
    if (audio) return
    try {
      audio = new AudioContext()
      out = audio.createGain()
      out.gain.value = 0.22
      out.connect(audio.destination)
      noise = audio.createBuffer(1, audio.sampleRate / 2, audio.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    } catch {
      // No sound on this browser, which the game doesn't need
      audio = null
    }
  }

  const envelope = (volume: number, seconds: number) => {
    const gain = audio!.createGain()
    gain.gain.setValueAtTime(volume, audio!.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, audio!.currentTime + seconds)
    gain.connect(out!)
    return gain
  }
  const hiss = (volume: number, seconds: number, from: number, to: number) => {
    const source = audio!.createBufferSource()
    source.buffer = noise
    const filter = audio!.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 1.2
    filter.frequency.setValueAtTime(from, audio!.currentTime)
    filter.frequency.exponentialRampToValueAtTime(to, audio!.currentTime + seconds)
    source.connect(filter).connect(envelope(volume, seconds))
    source.start(0, Math.random() * 0.2, seconds)
  }
  const tone = (type: OscillatorType, volume: number, seconds: number, from: number, to = from, delay = 0) => {
    const osc = audio!.createOscillator()
    osc.type = type
    const at = audio!.currentTime + delay
    osc.frequency.setValueAtTime(from, at)
    osc.frequency.exponentialRampToValueAtTime(to, at + seconds)
    const gain = audio!.createGain()
    gain.gain.setValueAtTime(0.0001, audio!.currentTime)
    gain.gain.setValueAtTime(volume, at)
    gain.gain.exponentialRampToValueAtTime(0.001, at + seconds)
    osc.connect(gain).connect(out!)
    osc.start(at)
    osc.stop(at + seconds)
  }

  const sounds: Record<Sound, () => void> = {
    slash: () => hiss(0.5, 0.13, 3200, 900),
    hit: () => (hiss(0.7, 0.08, 1400, 500), tone('triangle', 0.6, 0.1, 190, 70)),
    heavy: () => (hiss(0.9, 0.16, 900, 200), tone('sine', 1, 0.22, 140, 40)),
    hurt: () => (hiss(0.8, 0.2, 500, 160), tone('sawtooth', 0.25, 0.18, 160, 60)),
    block: () => tone('triangle', 0.6, 0.25, 1250, 980),
    parry: () => (hiss(0.5, 0.06, 6000, 3000), tone('triangle', 0.9, 0.5, 1760, 1720), tone('sine', 0.5, 0.7, 2637, 2600)),
    realm: () => (hiss(0.9, 0.9, 200, 3200), tone('sine', 0.9, 1, 82, 41), [294, 440, 587].forEach((f, i) => tone('triangle', 0.35, 0.9, f, f, 0.08 * i))),
    cast: () => (hiss(0.4, 0.25, 700, 2600), tone('sine', 0.35, 0.3, 330, 520)),
    special: () => (hiss(0.8, 0.6, 300, 2400), tone('sine', 0.7, 0.7, 110, 55), tone('triangle', 0.3, 0.6, 440, 660)),
    jump: () => hiss(0.22, 0.1, 600, 1300),
    dash: () => hiss(0.4, 0.16, 1800, 500),
    beaten: () => (hiss(0.6, 0.25, 1000, 180), tone('sine', 0.5, 0.25, 210, 60)),
    // Four notes of a pentatonic scale, like a plucked string
    clear: () => [392, 440, 587, 784].forEach((f, i) => tone('triangle', 0.45, 0.5, f, f, i * 0.09)),
    grown: () => [523, 659, 880].forEach((f, i) => tone('triangle', 0.4, 0.45, f, f, i * 0.07)),
    rank: () => tone('triangle', 0.35, 0.3, 700, 1050),
    warn: () => tone('triangle', 0.16, 0.08, 900, 1100),
  }

  return {
    start,
    /** Plays `file` if there is one, and otherwise the synthesized sound. */
    play: (name: Sound, file?: string, gain?: number) => {
      if (!setIsOn(sets[name] ?? 'fight')) return
      if (on && file && playFile(file, 0, gain)) return
      if (!on || !audio || audio.state !== 'running') return void audio?.resume()
      // The same sound twice at once only gets louder
      if (audio.currentTime - (last.get(name) ?? -1) < 0.045) return
      last.set(name, audio.currentTime)
      sounds[name]()
    },
    /** Plays a file only, so that it lands in `wait` seconds. Returns whether it is heard. */
    playFile: (file: string, gain?: number, wait = 0) => on && playFile(file, wait, gain),
    silence,
    /** Keeps these loops going and lets the others fade. */
    linger: (levels: Record<string, number>) => linger(on ? levels : {}),
    mute: (muted: boolean) => {
      on = !muted
      if (muted) linger({})
    },
    stop: () => {
      linger({})
      void audio?.close()
      audio = null
    },
  }
}
export type SoundKit = ReturnType<typeof createSound>
