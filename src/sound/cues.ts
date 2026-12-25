import type { Cue } from './studio'

/* Short sounds. Each blade's own cue follows the timing of its opening in src/powers. */

/** A blade through the air, with steel ringing after it. */
const slash: Cue = ({ hiss, tone }, at) => {
  hiss({ at, lasts: 0.28, gain: 0.55, attack: 0.05, from: 1400, to: 7000, q: 1.2 })
  for (const [note, gain] of [[2350, 0.05], [3520, 0.035], [5130, 0.02]] as const) tone({ at: at + 0.05, lasts: 0.7, gain, from: note, to: note * 0.995 })
}

/** Steel sliding out of its sheath. */
const unsheathe: Cue = ({ hiss, tone }, at) => {
  hiss({ at, lasts: 0.34, gain: 0.2, attack: 0.22, from: 2600, to: 6800, q: 4 })
  tone({ at: at + 0.24, lasts: 0.9, gain: 0.05, from: 3100 })
  tone({ at: at + 0.24, lasts: 0.6, gain: 0.03, from: 4680 })
}

/** A deep hit, like a large drum. */
const thud: Cue = ({ hiss, tone }, at) => {
  tone({ at, lasts: 0.7, gain: 0.9, from: 120, to: 42 })
  hiss({ at, lasts: 0.16, gain: 0.35, from: 900, to: 200, filter: 'lowpass' })
}

/** Two blades meeting. */
const parry: Cue = ({ hiss, tone }, at) => {
  hiss({ at, lasts: 0.07, gain: 0.6, attack: 0.001, from: 5200, q: 0.7 })
  for (const [note, gain, lasts] of [[1870, 0.13, 0.5], [2790, 0.1, 0.7], [4210, 0.07, 0.9], [6330, 0.03, 0.5]] as const) tone({ at, lasts, gain, attack: 0.001, from: note, type: 'triangle' })
}

/** Something struck: dull and close. */
const hit: Cue = ({ hiss, tone }, at) => {
  tone({ at, lasts: 0.2, gain: 0.6, from: 190, to: 60, type: 'triangle' })
  hiss({ at, lasts: 0.12, gain: 0.4, attack: 0.001, from: 2200, to: 500 })
}

/** A quick step or dodge. */
const dash: Cue = ({ hiss }, at) => hiss({ at, lasts: 0.24, gain: 0.55, attack: 0.05, from: 500, to: 2400, q: 1.4 })

/** A light tap, for choosing something. */
const tap: Cue = ({ pluck }, at) => pluck({ at, lasts: 0.4, gain: 0.35, note: 587 })

/** Something gained: four rising notes. */
const reward: Cue = ({ pluck, tone }, at) => {
  for (const [i, note] of [440, 587, 659, 880].entries()) pluck({ at: at + i * 0.09, lasts: 1.3, gain: 0.45, note, pan: i * 0.2 - 0.3 })
  tone({ at: at + 0.27, lasts: 1.6, gain: 0.06, attack: 0.1, from: 1760 })
}

/** Black fish part from a cut and swim off. */
const enten: Cue = (studio, at) => {
  slash(studio, at + 0.4)
  studio.hiss({ at: at + 0.6, lasts: 1.9, gain: 0.34, attack: 0.35, from: 420, to: 1100, q: 0.9 })
  for (let i = 0; i < 9; i++) {
    const note = 320 + Math.random() * 420
    studio.tone({ at: at + 0.75 + i * 0.15 + Math.random() * 0.08, lasts: 0.09, gain: 0.07, from: note, to: note * 1.9, pan: Math.random() * 1.6 - 0.8 })
  }
}

/** Lightning, then thunder rolling away with the clouds. */
const kuregumo: Cue = ({ hiss, tone }, at) => {
  const strike = at + 0.3
  hiss({ at, lasts: 0.32, gain: 0.08, attack: 0.28, from: 3000, to: 6000, q: 3 })
  hiss({ at: strike, lasts: 0.4, gain: 0.85, attack: 0.001, from: 7000, to: 900, q: 0.4 })
  for (const wait of [0.03, 0.09, 0.14]) hiss({ at: strike + wait, lasts: 0.08, gain: 0.5, attack: 0.001, from: 3800, q: 0.6 })
  tone({ at: strike, lasts: 1, gain: 0.6, from: 95, to: 34 })
  hiss({ at: strike + 0.08, lasts: 4.6, gain: 0.8, attack: 0.2, from: 240, to: 70, filter: 'lowpass' })
}

/** A slash that catches fire, and feathers burning away. */
const tobimune: Cue = (studio, at) => {
  slash(studio, at + 0.2)
  studio.hiss({ at: at + 0.28, lasts: 2.2, gain: 0.6, attack: 0.18, from: 520, to: 260, q: 0.5, filter: 'lowpass' })
  studio.hiss({ at: at + 0.3, lasts: 1.6, gain: 0.16, attack: 0.2, from: 1800, to: 900 })
  crackle(studio, at + 0.4, 26, 1.8, 0.3)
}

/** Small snaps of burning, scattered over `over` seconds. */
export const crackle = ({ hiss }: Parameters<Cue>[0], at: number, count: number, over: number, gain: number, into?: AudioNode) => {
  for (let i = 0; i < count; i++) hiss({ at: at + Math.random() * over, lasts: 0.02 + Math.random() * 0.03, gain: gain * (0.3 + Math.random() * 0.7), attack: 0.001, from: 1500 + Math.random() * 3500, q: 2, pan: Math.random() * 1.6 - 0.8, into })
}

/** Centipede's legs patter in and round, it is sucked into itself, and a slash bursts out as a shockwave. */
const magatsumi: Cue = (studio, at) => {
  for (let i = 0; i < 16; i++) {
    const k = i / 15
    studio.hiss({ at: at + 0.14 + k * 1.05, lasts: 0.04, gain: 0.1 + k * 0.08, attack: 0.001, from: 1500 - k * 600, q: 3, pan: Math.sin(k * 7) * 0.5 })
  }
  studio.hiss({ at: at + 1.25, lasts: 0.4, gain: 0.35, attack: 0.36, from: 300, to: 2400, q: 1 })
  thud(studio, at + 1.66)
  slash(studio, at + 1.62)
  studio.hiss({ at: at + 1.68, lasts: 1.4, gain: 0.7, attack: 0.03, from: 700, to: 80, filter: 'lowpass' })
}

/** A mimosa swells, pops, and drifts off as smoke. */
const koyoi: Cue = ({ hiss, tone, pluck }, at) => {
  tone({ at, lasts: 0.76, gain: 0.12, attack: 0.7, from: 220, to: 660 })
  tone({ at: at + 0.75, lasts: 0.16, gain: 0.5, attack: 0.001, from: 620, to: 130 })
  hiss({ at: at + 0.75, lasts: 1.7, gain: 0.26, attack: 0.06, from: 2600, to: 500, q: 0.4 })
  for (const [i, note] of [880, 1175, 1319, 1760].entries()) pluck({ at: at + 0.82 + i * 0.13, lasts: 1.4, gain: 0.16, note, pan: i * 0.4 - 0.6 })
}

/** A hat spins in and is cut, and the banquet's strings come into tune. */
const kumeyuri: Cue = (studio, at) => {
  for (let i = 0; i < 5; i++) studio.hiss({ at: at + i * 0.13, lasts: 0.15, gain: 0.14, attack: 0.06, from: 700, to: 1300, q: 2, pan: i % 2 ? 0.4 : -0.4 })
  slash(studio, at + 0.68)
  thud(studio, at + 0.76)
  for (const [i, note] of [294, 311, 392, 440, 587].entries()) {
    // Each note is heard twice, a little apart, until the room steadies
    const drift = 0.05 * (1 - i / 5)
    for (const side of [0, 1]) studio.pluck({ at: at + 1 + i * 0.24 + side * drift, lasts: 1.3, gain: 0.3, note, pan: side ? 0.5 : -0.5 })
  }
}

/** Rushing down a road of gates, and through the last one. */
const trialOpening: Cue = (studio, at) => {
  studio.hiss({ at, lasts: 3.2, gain: 0.3, attack: 1.5, from: 400, to: 1200, q: 0.6 })
  dash(studio, at + 2.5)
  thud(studio, at + 2.58)
}

/** When what a file goes with is seen, in seconds: each opening's cut, strike or burst, and for a sheath the moment the section is covered. */
export const strikes: Partial<Record<string, number>> = { enten: 0.48, kuregumo: 0.3, tobimune: 0.27, magatsumi: 1.66, koyoi: 0.75, kumeyuri: 0.75, unsheathe: 0.4, 'trial-opening': 2.58 }

export const cues = { slash, unsheathe, thud, parry, hit, dash, tap, reward, enten, kuregumo, tobimune, magatsumi, koyoi, kumeyuri, 'trial-opening': trialOpening }
