import type { Blade } from '../../../content/sections'
import type { RealmId, Slot } from '../rules/realms'
import type { Pose } from './figure'
import { p, ready, stand } from './poses'
import type { Ease, Track } from './tracks'

/* How each technique is called on: a gesture of its own for all eighteen, and another for every awakened
   one that does something else. Written in shares: 0 to 1 is the windup, 1 to 2 the rest of the cast, so
   changing the rules' timing never breaks one. The technique takes effect at 1. */

type Key = readonly [number, Pose, Ease?]
const flying = { air: 1 } as const

/** From the hip: the sword waits by the scabbard, then is simply somewhere else. */
const draw: Key[] = [
  [0.75, p({ lean: 40, shift: -4, front: [72, -20], back: [-40, -78], arm: [-26, 40], off: [10, 40], blade: 286, spin: -44, nod: -22, wind: 0.2 }), 'out'],
  [1.12, p({ lean: 20, shift: 16, front: [70, 2], back: [-52, -64], arm: [90, 94], off: [-62, -70], blade: 455, spin: 24, nod: -8, wind: 1 }), 'snap'],
  [1.5, p({ lean: 14, shift: 18, front: [70, 2], back: [-52, -64], arm: [118, 134], off: [-76, -90], blade: 510, spin: 56, nod: -4, wind: 0.8 }), 'out'],
]
/** Behind the blade: an open hand on its back, and one slow circle to take in whatever comes. */
const guard: Key[] = [
  [1, p({ lean: 2, shift: -5, front: [48, -4], back: [-44, -52], arm: [76, 136], off: [74, 118], blade: 182, nod: 6, wind: 0.4 }), 'out'],
  [1.3, p({ lean: 6, shift: -4, front: [50, -4], back: [-44, -54], arm: [92, 108], off: [70, 104], blade: 272, wind: 0.5 })],
  [1.6, p({ lean: 4, shift: -5, front: [50, -6], back: [-45, -54], arm: [80, 100], off: [80, 100], blade: 452, wind: 0.5 })],
  [1.85, p({ lean: 2, shift: -5, front: [48, -4], back: [-44, -52], arm: [74, 134], off: [82, 112], blade: 540, nod: 4, wind: 0.4 }), 'out'],
]
/** Sword to the sky, then down at the one who has it coming. */
const smite: Key[] = [
  [0.55, p({ lean: -10, front: [16, -4], back: [-22, -28], arm: [160, 176], off: [-40, -20], blade: 178, nod: -28, lift: 3, wind: 0.4 }), 'out'],
  [0.92, p({ lean: -16, front: [18, -6], back: [-24, -30], arm: [172, 180], off: [-52, -40], blade: 184, nod: -32, lift: 5, wind: 0.7 })],
  [1.15, p({ lean: 26, shift: 10, front: [62, 4], back: [-46, -56], arm: [90, 90], off: [-64, -76], blade: 90, nod: -10, wind: 1 }), 'snap'],
  [1.6, p({ lean: 22, shift: 10, front: [60, 4], back: [-44, -54], arm: [86, 84], off: [-58, -66], blade: 84, nod: -8, wind: 0.7 })],
]
/** Point first into the ground, on one knee. */
const plant: Key[] = [
  [0.6, p({ lean: -8, front: [40, -10], back: [-20, -46], arm: [128, 150], both: 1, blade: 10, nod: 8, lift: 10, wind: 0.2 }), 'out'],
  [1.05, p({ lean: 46, shift: 4, front: [90, -10], back: [-20, -100], arm: [56, 26], both: 1, blade: 2, nod: -16, wind: 0.6 }), 'in'],
  [1.7, p({ lean: 40, shift: 3, front: [88, -10], back: [-18, -98], arm: [58, 34], both: 1, blade: 3, nod: -14, wind: 0.8 }), 'over'],
]
/** From far behind, along the ground and up: heaves something heavy over. */
const heave: Key[] = [
  [0.7, p({ lean: 30, shift: -10, front: [30, 4], back: [-62, -84], arm: [-52, -66], both: 0.8, blade: -96, spin: -34, nod: -16, wind: 0.2 }), 'out'],
  [1.1, p({ lean: 16, shift: 10, front: [66, 4], back: [-44, -52], arm: [88, 100], both: 0.9, blade: 92, spin: 10, wind: 0.9 }), 'in'],
  [1.4, p({ lean: -16, shift: 12, front: [56, 2], back: [-30, -34], arm: [162, 184], both: 0.7, blade: 206, spin: 20, nod: -14, lift: 6, wind: 0.8 }), 'out'],
  [1.7, p({ lean: -12, shift: 10, front: [54, 2], back: [-30, -36], arm: [158, 182], both: 0.7, blade: 212, spin: 14, nod: -10, wind: 0.5 })],
]
/** Gone, and there: folds up small, then opens out in a cut all the way round. */
const vanish: Key[] = [
  [0.95, p({ lean: 58, front: [92, -30], back: [40, -92], arm: [30, 90], off: [50, 110], blade: 160, spin: -60, nod: 10, wind: 0 }), 'in'],
  [1.05, p({ lean: 20, shift: -6, front: [70, -26], back: [-20, -80], arm: [80, 90], off: [-30, -40], blade: 92, spin: -130, wind: 0.6 }), 'even'],
  [1.45, p({ lean: 22, shift: 10, front: [76, 0], back: [-54, -74], arm: [92, 94], off: [-80, -94], blade: 94, spin: 210, wind: 1 }), 'out'],
  [1.75, p({ lean: 26, shift: 10, front: [74, 0], back: [-54, -72], arm: [70, 50], off: [-76, -88], blade: 36, spin: 372, wind: 0.8 }), 'out'],
]
/** Arms spread like wings, on the toes, face to the sky. */
const spread: Key[] = [
  [0.6, p({ lean: 34, front: [50, -30], back: [-14, -70], arm: [20, 50], off: [30, 60], blade: 10, nod: 20, wind: 0.2 }), 'out'],
  [1.15, p({ lean: -14, front: [8, -2], back: [-12, -34], arm: [102, 112], off: [-98, -112], blade: 112, nod: -30, lift: 9, wind: 0.6 }), 'over'],
  [1.7, p({ lean: -10, front: [10, -4], back: [-14, -36], arm: [96, 104], off: [-92, -104], blade: 106, nod: -26, lift: 7, wind: 0.4 })],
]
/** Folded in on itself off the ground, then thrown wide open. */
const ignite: Key[] = [
  [0.8, p({ ...flying, hip: 50, lean: 30, front: [88, -50], back: [60, -76], arm: [24, 130], off: [44, 140], blade: 210, nod: 26, wind: 0.2 }), 'out'],
  [1.12, p({ ...flying, hip: 58, lean: -26, front: [30, -20], back: [-26, -66], arm: [128, 140], off: [-124, -140], blade: 146, nod: -30, wind: 0.6 }), 'snap'],
  [1.6, p({ ...flying, hip: 55, lean: -16, front: [34, -16], back: [-20, -60], arm: [116, 126], off: [-110, -126], blade: 130, nod: -20, wind: 0.4 })],
  [2, p({ lean: 12, front: [50, -14], back: [-22, -58], arm: [60, 60], off: [-70, -60], blade: 60, wind: 0.4 }), 'in'],
]
/** Drawn back at the cheek like a bowstring, and let go in one straight line. */
const pierce: Key[] = [
  [0.7, p({ lean: -8, shift: -10, front: [58, 14], back: [-44, -72], arm: [-60, 78], off: [92, 96], blade: 90, spin: -20, nod: 4, wind: 0.1 }), 'out'],
  [0.94, p({ lean: -14, shift: -13, front: [60, 18], back: [-46, -78], arm: [-70, 74], off: [94, 98], blade: 90, spin: -26, nod: 6, wind: 0 })],
  [1.1, p({ lean: 40, shift: 24, front: [82, 2], back: [-66, -76], arm: [92, 90], off: [-72, -84], blade: 90, spin: 14, nod: -18, wind: 1 }), 'snap'],
  [1.6, p({ lean: 34, shift: 21, front: [80, 2], back: [-64, -74], arm: [88, 88], off: [-66, -78], blade: 89, spin: 10, nod: -16, wind: 0.8 })],
]
/** Wheels the sword overhead and brings both fists down with it. */
const pound: Key[] = [
  [0.45, p({ lean: -10, front: [36, -8], back: [-24, -40], arm: [150, 180], off: [120, 150], blade: 300, nod: -10, wind: 0.4 }), 'out'],
  [0.85, p({ lean: -24, front: [60, -30], back: [-20, -70], arm: [172, 208], both: 1, blade: 616, nod: -8, lift: 18, wind: 0.2 })],
  [1.08, p({ lean: 58, shift: 10, front: [96, -8], back: [-46, -100], arm: [62, 44], both: 1, blade: 750, nod: -24, wind: 1 }), 'in'],
  [1.7, p({ lean: 50, shift: 9, front: [92, -8], back: [-44, -96], arm: [64, 50], both: 1, blade: 756, nod: -20, wind: 0.5 }), 'over'],
]
/** The sword stands in the earth by itself; the free hand makes the sign. */
const seal: Key[] = [
  [0.45, p({ lean: -6, front: [34, -10], back: [-22, -46], arm: [120, 140], off: [60, 130], blade: 12, nod: 6, lift: 8, wind: 0.3 }), 'out'],
  [0.7, p({ lean: 34, front: [86, -10], back: [-16, -98], arm: [70, 34], off: [60, 150], blade: 0, nod: 12, wind: 0.5 }), 'in'],
  [1.05, p({ lean: 26, front: [84, -10], back: [-14, -96], arm: [76, 40], off: [72, 172], blade: 0, nod: 22, wind: 0.9 }), 'out'],
  [1.7, p({ lean: 28, front: [85, -10], back: [-14, -97], arm: [74, 38], off: [74, 176], blade: 0, nod: 24, wind: 1 })],
]
/** The point draws a ring in the ground as the body turns above it. */
const trace: Key[] = [
  [0.6, p({ lean: 34, shift: -4, front: [70, -30], back: [-20, -90], arm: [46, 56], off: [-50, -60], blade: 50, spin: -70, nod: 4, wind: 0.4 }), 'out'],
  [1.3, p({ lean: 30, shift: 2, front: [74, -20], back: [-34, -88], arm: [54, 58], off: [-88, -100], blade: 54, spin: 180, nod: 6, wind: 1 }), 'glide'],
  [1.75, p({ lean: 4, shift: 2, front: [36, -8], back: [-26, -44], arm: [92, 120], off: [-70, -96], blade: 140, spin: 360, nod: -10, wind: 0.6 }), 'out'],
]
/** A breath across the open palm. The sword stays out of the way. */
const blow: Key[] = [
  [0.65, p({ lean: -16, shift: -6, front: [36, 4], back: [-34, -50], arm: [-40, -60], off: [50, 158], blade: -84, nod: -10, wind: 0.2 }), 'out'],
  [1.15, p({ lean: 30, shift: 10, front: [58, 0], back: [-40, -56], arm: [-66, -80], off: [86, 100], blade: -96, nod: -14, wind: 0.9 }), 'out'],
  [1.7, p({ lean: 26, shift: 9, front: [56, 0], back: [-39, -55], arm: [-60, -76], off: [96, 116], blade: -92, nod: -18, wind: 0.7 })],
]
/** The blade lies across both raised hands, offered to whatever is above. */
const offer: Key[] = [
  [0.45, p({ lean: 30, front: [60, -26], back: [-10, -80], arm: [40, 70], both: 0.4, blade: 90, nod: 26, wind: 0.2 }), 'out'],
  [0.92, p({ lean: -10, front: [14, -4], back: [-16, -40], arm: [150, 168], off: [140, 166], blade: 92, nod: -28, lift: 8, wind: 0.5 }), 'out'],
  [1.2, p({ lean: -20, front: [16, -6], back: [-18, -44], arm: [166, 176], off: [150, 172], blade: 96, nod: -36, lift: 14, wind: 0.8 }), 'over'],
  [1.75, p({ lean: -14, front: [16, -6], back: [-18, -42], arm: [160, 172], off: [146, 170], blade: 94, nod: -30, lift: 8, wind: 0.5 })],
]
/** A drink first, leaning far back, then a loose turn that sends the haze rolling. */
const toast: Key[] = [
  [0.7, p({ lean: -30, shift: 4, front: [44, -20], back: [-4, -36], arm: [-30, -6], off: [78, 170], blade: -30, nod: -34, wind: 0.2 }), 'out'],
  [1.15, p({ lean: 26, shift: 8, front: [54, -14], back: [-30, -54], arm: [76, 88], off: [-60, -80], blade: 80, spin: 60, nod: 10, wind: 0.9 }), 'out'],
  [1.7, p({ lean: -12, shift: 4, front: [24, 4], back: [-40, -30], arm: [110, 128], off: [-90, -70], blade: 120, spin: 360, nod: 14, wind: 0.6 })],
]
/** On one leg, twice round, then a hand held out: come. */
const beckon: Key[] = [
  [0.7, p({ lean: -4, front: [84, -20], back: [-4, -8], arm: [120, 160], off: [-100, -140], blade: 190, spin: 180, nod: -6, lift: 3, wind: 0.6 })],
  [1.15, p({ lean: -10, front: [70, -40], back: [-4, -8], arm: [132, 170], off: [94, 90], blade: 214, spin: 360, nod: 4, lift: 2, wind: 0.9 }), 'out'],
  [1.7, p({ lean: -16, shift: -6, front: [34, 2], back: [-36, -40], arm: [128, 172], off: [50, 128], blade: 220, spin: 360, nod: 8, wind: 0.6 })],
]
/** The cup goes up, everyone waits, and it all comes down. */
const lastCall: Key[] = [
  [0.45, p({ lean: -14, front: [26, -2], back: [-26, -30], arm: [-40, -30], off: [150, 172], blade: -50, nod: -24, lift: 3, wind: 0.3 }), 'out'],
  [0.8, p({ lean: -20, front: [28, -4], back: [-28, -34], arm: [150, 200], off: [160, 176], blade: 240, nod: -28, lift: 5, wind: 0.3 })],
  [1.1, p({ lean: 40, shift: 14, front: [80, 0], back: [-52, -74], arm: [66, 54], off: [-70, -90], blade: 46, spin: 20, nod: -14, wind: 1 }), 'in'],
  [1.7, p({ lean: 34, shift: 13, front: [76, 0], back: [-50, -70], arm: [58, 44], off: [-64, -80], blade: 38, spin: 14, nod: -14, wind: 0.6 })],
]
/** Fingers run along the steel, and what they leave there is shaken awake. */
const anoint: Key[] = [
  [0.3, p({ lean: 4, front: [34, -2], back: [-30, -40], arm: [40, 108], off: [40, 110], blade: 116, nod: 16, wind: 0.2 }), 'out'],
  [0.95, p({ lean: 0, front: [36, -2], back: [-32, -42], arm: [28, 100], off: [88, 112], blade: 118, nod: 6, wind: 0.5 })],
  [1.25, p({ lean: 12, shift: 6, front: [54, 0], back: [-40, -50], arm: [70, 30], off: [-70, -84], blade: 20, spin: 20, wind: 1 }), 'snap'],
  [1.7, p({ lean: 4, shift: 4, front: [46, -2], back: [-36, -46], arm: [40, 10], off: [-50, -40], blade: -20, spin: 10, nod: -8, wind: 0.7 })],
]
/** Both arms cross and are flung out: everything it holds goes everywhere at once. */
const scatter: Key[] = [
  [0.75, p({ lean: 30, front: [60, -30], back: [-14, -76], arm: [50, 130], off: [70, 150], blade: 220, spin: -90, nod: 16, wind: 0.2 }), 'out'],
  [1.25, p({ lean: -6, shift: 4, front: [48, 4], back: [-44, -44], arm: [94, 98], off: [-94, -98], blade: 98, spin: 270, nod: -12, lift: 4, wind: 1 }), 'out'],
  [1.7, p({ lean: -4, shift: 4, front: [46, 4], back: [-42, -42], arm: [88, 92], off: [-88, -92], blade: 92, spin: 360, nod: -10, wind: 0.6 }), 'out'],
]
/** Stands quite still, sword straight up before the face. */
const hush: Key[] = [
  [0.8, p({ lean: -2, front: [8, 0], back: [-10, -10], arm: [44, 150], both: 0.8, blade: 180, nod: 10, wind: 0.1 }), 'out'],
  [1.2, p({ lean: 0, front: [8, 0], back: [-10, -10], arm: [40, 148], both: 0.8, blade: 180, nod: 20, wind: 0.8 }), 'over'],
  [1.7, p({ lean: -4, front: [12, 0], back: [-14, -14], arm: [70, 60], off: [-40, -20], blade: 40, nod: 0, wind: 0.4 })],
]
/** Reaches down and pulls it up into itself. */
const drawIn: Key[] = [
  [0.7, p({ lean: 36, front: [70, -26], back: [-24, -82], arm: [-50, -60], off: [70, 60], blade: -84, nod: -4, wind: 0.2 }), 'out'],
  [1.2, p({ lean: -20, front: [30, -2], back: [-30, -36], arm: [-60, -70], off: [66, 164], blade: -96, nod: -34, lift: 6, wind: 0.9 }), 'over'],
  [1.7, p({ lean: -10, front: [30, -2], back: [-30, -36], arm: [-40, -40], off: [40, 130], blade: -70, nod: -20, wind: 0.5 })],
]

const first: Record<Blade, readonly [Key[], Key[], Key[]]> = {
  enten: [draw, guard, scatter],
  kuregumo: [smite, plant, heave],
  tobimune: [vanish, spread, ignite],
  magatsumi: [pierce, pound, seal],
  koyoi: [trace, blow, offer],
  kumeyuri: [toast, beckon, lastCall],
}
const awakened: Partial<Record<RealmId, Key[]>> = {
  'enten-0': anoint, 'enten-0-b': scatter, 'enten-1-b': drawIn, 'enten-2': hush, 'enten-2-b': ignite,
  'kuregumo-0': smite, 'kuregumo-0-b': anoint, 'kuregumo-1': pound, 'kuregumo-1-b': hush, 'kuregumo-2': offer, 'kuregumo-2-b': trace,
  'tobimune-0-b': scatter, 'tobimune-1-b': seal, 'tobimune-2-b': drawIn,
  'magatsumi-0': scatter, 'magatsumi-0-b': heave, 'magatsumi-1': beckon, 'magatsumi-1-b': plant, 'magatsumi-2-b': lastCall,
  'koyoi-0': anoint, 'koyoi-0-b': drawIn, 'koyoi-1': scatter, 'koyoi-1-b': drawIn, 'koyoi-2-b': pound,
  'kumeyuri-0': anoint, 'kumeyuri-0-b': lastCall, 'kumeyuri-1-b': hush, 'kumeyuri-2-b': toast,
}

/** The gesture for a technique, in ticks. */
export const castTrack = (blade: Blade, slot: Slot, realms: readonly RealmId[], windup: number, lasts: number): Track => {
  const own = realms.find((id) => id.startsWith(`${blade}-${slot}`))
  const keys = (own && awakened[own]) ?? first[blade][slot]
  // A long one holds its pose rather than play in slow motion
  const after = Math.min(34, lasts - windup)
  const when = (at: number) => (at <= 1 ? at * windup : windup + (at - 1) * after)
  const last = keys.at(-1)!
  const spun = last[1]
  const settled: Pose = { ...(slot === 1 ? ready : stand), spin: Math.round(spun.spin / 360) * 360, blade: stand.blade + Math.round((spun.blade - stand.blade) / 360) * 360 }
  return [
    [0, { ...stand, blade: keys[0]![1].blade * 0.4 + stand.blade * 0.6 }],
    ...keys.filter(([at]) => at < 2).map(([at, pose, ease]) => [when(at), pose, ease] as const),
    ...(lasts - windup > after ? [[lasts - 8, spun] as const] : []),
    [lasts, settled],
  ]
}
