import type { Blade } from '../content/sections'
import { crackle } from './cues'
import { urls } from './recordings'
import type { Studio } from './studio'

/* What is heard quietly behind each blade's section: its loop from src/sound/files, or without one one or two steady layers, and now and then a small sound. */

interface Place {
  layers: Omit<Parameters<Studio['drone']>[0], 'into'>[]
  /** About how many seconds pass between small sounds. */
  every: number
  detail: (studio: Studio, at: number, into: AudioNode) => void
}

const pick = <T,>(from: readonly T[]) => from[Math.floor(Math.random() * from.length)]!
const side = () => Math.random() * 1.6 - 0.8

/** A blade's surroundings, or The Forge's. */
export type Surroundings = Blade | 'forge'

const places: Record<Surroundings, Place> = {
  // A furnace burning low
  forge: {
    layers: [
      { gain: 0.42, from: 230, sway: 0.4, every: 5 },
      { gain: 0.03, from: 1100, q: 0.6, filter: 'bandpass', sway: 0.6, every: 3 },
    ],
    every: 1.8,
    detail: (studio, at, into) => crackle(studio, at, 5, 0.8, 0.14, into),
  },
  // Water, with a drop falling into it
  enten: {
    layers: [
      { gain: 0.5, from: 260, sway: 0.35, every: 7 },
      { gain: 0.035, from: 900, q: 1.2, filter: 'bandpass', sway: 0.6, every: 5 },
    ],
    every: 3.5,
    detail: ({ tone }, at, into) => {
      const note = 500 + Math.random() * 500
      tone({ at, lasts: 0.16, gain: 0.16, from: note, to: note * 2.1, pan: side(), into })
    },
  },
  // Light rain, and thunder far away
  kuregumo: {
    layers: [
      { gain: 0.07, from: 3400, filter: 'highpass', sway: 0.25, every: 11 },
      { gain: 0.4, from: 160, sway: 0.5, every: 13 },
    ],
    every: 14,
    detail: ({ hiss }, at, into) => hiss({ at, lasts: 5, gain: 0.7, attack: 0.9, from: 130, to: 60, filter: 'lowpass', pan: side() * 0.5, into }),
  },
  // Wind through the trees, embers, and sometimes the owl
  tobimune: {
    layers: [{ gain: 0.32, from: 420, sway: 0.7, every: 9 }],
    every: 4,
    detail: (studio, at, into) => {
      if (Math.random() < 0.7) return crackle(studio, at, 4, 0.9, 0.12, into)
      const pan = side()
      for (const [wait, lasts] of [[0, 0.3], [0.42, 0.2], [0.66, 0.65]] as const) studio.tone({ at: at + wait, lasts, gain: 0.14, attack: 0.07, from: 370, to: 330, pan, into })
    },
  },
  // A meadow at night, with crickets
  magatsumi: {
    layers: [{ gain: 0.2, from: 500, sway: 0.5, every: 10 }],
    every: 2.6,
    detail: ({ tone }, at, into) => {
      const [note, pan] = [pick([3900, 4200, 4600]), side()]
      for (let i = 0; i < 7; i++) tone({ at: at + i * 0.055, lasts: 0.045, gain: 0.035, attack: 0.012, from: note, pan, into })
    },
  },
  // Still air, and soft bells
  koyoi: {
    layers: [{ gain: 0.18, from: 700, q: 0.3, sway: 0.6, every: 12 }],
    every: 3.8,
    detail: ({ tone }, at, into) => {
      const [note, pan] = [pick([587, 659, 880, 988, 1175]), side()]
      tone({ at, lasts: 3.2, gain: 0.07, attack: 0.02, from: note, pan, into })
      tone({ at, lasts: 1.4, gain: 0.02, attack: 0.01, from: note * 2.76, pan, into })
    },
  },
  // A string being played in another room
  kumeyuri: {
    layers: [{ gain: 0.16, from: 380, q: 0.8, filter: 'bandpass', sway: 0.4, every: 6 }],
    every: 3.4,
    detail: ({ pluck }, at, into) => {
      const pan = side() * 0.6
      let step = Math.floor(Math.random() * 5)
      for (let i = 0; i < 1 + Math.floor(Math.random() * 3); i++) {
        pluck({ at: at + i * 0.38, lasts: 1.5, gain: 0.2, note: [294, 311, 392, 440, 466, 587][step]!, pan, into })
        step = Math.min(5, Math.max(0, step + (Math.random() < 0.5 ? -1 : 1)))
      }
    },
  },
}

/** Seconds one place takes to fade into the next. */
const FADE = 1.6

/** Returns how to change the place that is heard. */
export const createAmbience = (studio: Studio, loudness = 0.32) => {
  const { ctx, master } = studio
  let now: string | null = null
  let leave = () => {}

  return (blade: Surroundings | null, music?: string) => {
    const file = music && music in urls ? music : `${blade}-loop`
    const next = blade && (file in urls ? file : blade)
    if (next === now) return
    now = next
    leave()
    leave = () => {}
    if (!blade) return
    const { layers, every, detail } = places[blade]
    const room = ctx.createGain()
    room.gain.setValueAtTime(0, ctx.currentTime)
    room.gain.linearRampToValueAtTime(loudness, ctx.currentTime + FADE)
    room.connect(master)
    const looping = studio.loop(file, room)
    const stops = looping ? [looping] : layers.map((layer) => studio.drone({ ...layer, into: room }))
    let timer = 0
    const soon = () => {
      timer = window.setTimeout(() => {
        // The clock stands still while the tab is hidden, and sounds must not pile up in it
        if (ctx.state === 'running') detail(studio, ctx.currentTime + 0.05, room)
        soon()
      }, every * (0.5 + Math.random()) * 1000)
    }
    if (!looping) soon()
    leave = () => {
      window.clearTimeout(timer)
      room.gain.cancelScheduledValues(ctx.currentTime)
      room.gain.setTargetAtTime(0, ctx.currentTime, FADE / 4)
      window.setTimeout(() => {
        stops.forEach((stop) => stop())
        room.disconnect()
      }, FADE * 1000 + 200)
    }
  }
}
