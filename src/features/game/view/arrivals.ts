import type { BossId } from '../rules/foes'
import { beats } from './entrances'
import type { Pose } from './figure'
import { bossGuard, bossWalk } from './bossMoves'
import { p } from './poses'
import { along, type Track } from './tracks'

/* What each boss does with itself while it is introduced, in ticks. entrances.ts says where it is meanwhile. */

const flying = { air: 1 } as const

const lantern: Track = (() => {
  const guard = bossGuard('lantern', 'raise')
  const kneels = p({ lean: 46, front: [86, -8], back: [-14, -100], arm: [58, 52], off: [40, 96], blade: 150, nod: 24, wind: 0.05 })
  return [
    [0, kneels], [50, kneels], [62, { ...kneels, off: [72, 104], lean: 50 }], [72, { ...kneels, off: [84, 118], nod: 10 }, 'snap'], [90, { ...kneels, lean: 40, nod: 2 }],
    // Up, slowly, one hand on the staff
    [116, p({ ...guard, lean: 24, front: [46, -14], back: [-22, -62], arm: [56, 96], nod: 10 })],
    [134, p({ lean: -6, front: [28, 0], back: [-24, -34], arm: [116, 158], off: [-36, 20], blade: 170, nod: -14, wind: 0.5 }), 'out'], [160, p({ lean: -4, front: [30, -2], back: [-24, -36], arm: [112, 154], off: [-34, 24], blade: 168, nod: -10, spin: 12, wind: 0.3 })], [188, guard],
  ]
})()

const reed: Track = (() => {
  const guard = bossGuard('reed', 'dance')
  const flies = p({ lean: 40, front: [80, 4], back: [-54, -92], arm: [92, 94], off: [-88, -92], blade: 92, nod: -20, lift: 6, wind: 1 })
  const slides = p({ lean: -22, front: [84, 50], back: [18, -92], arm: [70, 110], off: [-110, -140], blade: 120, nod: 8, wind: 0.1 })
  return [
    [0, flies], [57, { ...flies, spin: 360 }, 'even'], [62, { ...slides, spin: 360 }, 'snap'], [74, { ...slides, lean: 30, spin: 180, front: [84, -34] }], [84, { ...flies, spin: 360 }, 'in'],
    // Twice round on one foot, and down into a bow
    [112, { ...guard, spin: 1080, lift: 7, wind: 1 }, 'out'], [128, { ...guard, spin: 1080, lean: -20, nod: -24, arm: [140, 170], off: [-130, -170] }], [146, p({ lean: 62, front: [86, -4], back: [-10, -92], arm: [70, 60], off: [-110, -130], blade: 50, spin: 1080, nod: 22, wind: 0.4 })], [164, p({ lean: 58, front: [84, -4], back: [-10, -90], arm: [74, 64], off: [-112, -134], blade: 54, spin: 1080, nod: 10 })], [186, { ...guard, spin: 1080 }],
  ]
})()

const bell: Track = (() => {
  const guard = bossGuard('bell', 'heavy')
  const falls = p({ ...flying, hip: 48, lean: 24, front: [108, -30], back: [86, -50], arm: [158, 178], both: 1, blade: 180, nod: -10, wind: 0 })
  const crash = p({ lean: 58, shift: 10, front: [96, -10], back: [-24, -104], arm: [58, 34], both: 1, blade: 26, nod: 20, wind: 0.1 })
  const offers = p({ lean: -6, front: [38, 0], back: [-34, -38], arm: [92, 112], off: [-104, -40], blade: 90, spin: -30, nod: -10, wind: 0.2 })
  return [
    [0, falls], [71, falls], [74, crash, 'snap'], [98, { ...crash, lean: 60, nod: 26 }], [122, p({ ...guard, lean: 0, nod: -12 })],
    // Once with the fist, so everyone knows what time it is
    [134, offers, 'out'], [140, { ...offers, lean: 14, shift: 5, off: [70, 88], spin: 8, nod: 8 }, 'in'], [160, { ...offers, lean: 10, shift: 4, off: [56, 74], spin: 4 }], [186, guard],
  ]
})()

const abbot: Track = (() => {
  const guard = bossGuard('abbot', 'raise')
  const sits = p({ ...flying, hip: 62, lean: 2, front: [92, -62], back: [58, -96], arm: [36, 124], off: [34, 142], blade: 178, nod: 18, wind: 0.5 })
  return [
    [0, sits], [60, { ...sits, hip: 74 }], [90, { ...sits, hip: 68, nod: 8 }], [112, p({ ...flying, hip: 54, lean: -6, front: [28, -22], back: [-16, -48], arm: [90, 130], off: [-60, -80], blade: 176, nod: -12, wind: 0.7 })],
    [126, p({ lean: -14, front: [24, 0], back: [-22, -32], arm: [150, 174], both: 0.8, blade: 180, nod: -20, lift: 12, wind: 0.6 }), 'out'], [134, p({ lean: 18, front: [40, -8], back: [-28, -46], arm: [62, 84], both: 0.8, blade: 178, nod: 4, wind: 0.9 }), 'in'], [160, p({ lean: 14, front: [36, -8], back: [-26, -42], arm: [60, 86], both: 0.8, blade: 178, nod: 10 })], [186, guard],
  ]
})()

/** On its strings: everything below the wrists swings after the rest. */
const dangles = (t: number): Pose => {
  const [sway, late] = [Math.sin(t * 0.07 + 1.4), Math.sin(t * 0.07 + 0.5)]
  return p({ ...flying, hip: 50, lean: 8 * sway, front: [10 + 16 * late, -8 + 20 * late], back: [-6 + 14 * late, -24 + 22 * late], arm: [142 + 8 * sway, 172], off: [-142 + 8 * sway, -172], blade: 184 + 18 * late, nod: 22 + 8 * late, spin: 24 * sway, wind: 0.2 })
}
const kite: Track = (() => {
  const guard = bossGuard('kite', 'fan')
  const lands = p({ lean: 44, front: [88, -20], back: [-20, -96], arm: [130, 170], off: [-130, -170], blade: 180, nod: 26, wind: 0.3 })
  const shows = p({ lean: -10, front: [56, -30], back: [-6, -14], arm: [96, 120], off: [-90, -130], blade: 110, nod: -12, lift: 3, wind: 0.8 })
  return [[111, dangles(111)], [114, lands, 'snap'], [126, lands], [136, { ...shows, lift: 12, spin: 120 }, 'snap'], [156, { ...shows, spin: 720 }, 'out'], [170, { ...shows, spin: 720, lean: -6 }], [188, { ...guard, spin: 720 }]]
})()

const mask: Track = (() => {
  const guard = bossGuard('mask', 'dance')
  const points = p({ lean: 12, shift: 6, front: [72, -6], back: [-48, -58], arm: [94, 92], off: [-90, -40], blade: 92, nod: -6, wind: 0.8 })
  const crouches = p({ lean: 34, front: [90, -30], back: [-30, -100], arm: [-60, -30], off: [94, 176], blade: -50, nod: 10, wind: 0.5 })
  const hides = p({ lean: 20, front: [50, -26], back: [-16, -62], arm: [66, 158], off: [60, 152], blade: 204, nod: 24, wind: 0.6 })
  return [
    [0, points], [54, points], [56, crouches, 'snap'], [74, crouches], [76, hides, 'snap'], [100, { ...hides, lean: 28, nod: 30 }],
    [108, { ...guard, front: [104, 6], back: [-8, -12], arm: [120, 176], lean: -14, nod: -20 }, 'over'], [120, { ...guard, front: [102, 4], back: [-8, -12], arm: [118, 174], lean: -12, nod: 10 }], [125, { ...guard, lean: 8, shift: 5, nod: 18, wind: 0.6 }, 'in'], [134, { ...guard, nod: -18 }], [142, { ...guard, nod: 14 }], [186, guard],
  ]
})()

const gate: Track = (() => {
  const guard = bossGuard('gate', 'heavy')
  const lifts = p({ lean: -24, shift: -4, front: [48, 8], back: [-42, -52], arm: [154, 178], both: 1, blade: 192, nod: -16, wind: 0.2 })
  const shut = p({ lean: 26, shift: 6, front: [80, -12], back: [-34, -86], arm: [58, 48], both: 1, blade: 38, nod: 10, wind: 0.5 })
  return [[102, guard], [118, lifts, 'out'], [124, shut, 'in'], [148, { ...shut, lean: 28, nod: 2 }], [168, p({ ...guard, lean: -14, nod: -26, off: [-80, -110] })], [188, guard]]
})()

// With his back to everyone, until there is something worth turning round for
const shadow: Track = (() => {
  const away = p({ lean: -2, front: [8, -4], back: [-8, -14], arm: [-30, 20], off: [-36, 12], blade: 90, spin: 180, nod: 18, lift: 5, wind: 0.2 })
  const burst = p({ lean: -18, front: [16, -14], back: [-14, -44], arm: [100, 118], off: [-100, -118], blade: 90, spin: 180, nod: -34, lift: 26, wind: 1 })
  const guard = bossGuard('shadow', 'peerless')
  const calls = p({ ...guard, spin: 0, off: [92, 158], lean: -4, nod: -6, lift: 15 })
  return [
    [0, away], [70, { ...away, nod: 22, lift: 6 }], [128, { ...away, lean: -10, nod: -8, lift: 11, wind: 0.6 }], [150, { ...away, lean: 12, nod: 26, lift: 4, arm: [20, 120], off: [24, 126], wind: 0.1 }], [157, burst, 'snap'], [192, { ...burst, lift: 20, lean: -12, nod: -22, wind: 0.7 }],
    // Over the shoulder first
    [214, { ...away, spin: 128, nod: -4, lift: 14, wind: 0.5 }], [232, { ...away, spin: 118, nod: -8, lift: 13, wind: 0.4 }], [250, { ...guard, lift: 12, wind: 0.8 }, 'out'],
    // A hand is all it takes for the blade to come
    [262, calls], [288, { ...calls, off: [88, 164], lift: 13 }], [294, { ...calls, off: [70, 96], nod: 4, lift: 9 }, 'snap'], [324, guard],
  ]
})()

const tracks: Record<BossId, Track> = { lantern, reed, bell, abbot, kite, mask, gate, shadow }

export const arrival = (id: BossId, t: number): Pose => {
  if (id === 'kite' && t < 111) return dangles(t)
  if (id === 'gate' && t < 102) {
    // One foot for each time the ground shakes
    const steps = beats.gate
    const done = steps.filter((at) => t >= at).length
    const last = done ? steps[done - 1]! : 14
    const k = Math.min(1, Math.max(0, (t - last) / (steps[done]! - last)))
    return bossWalk('gate', 'heavy', (done + k * k) / 2, false)
  }
  return along(tracks[id], t)
}
