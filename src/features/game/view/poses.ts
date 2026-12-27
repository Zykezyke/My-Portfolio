import type { Pose } from './figure'

/* The player's key poses. moves.ts and casts.ts string them together. */

export const stand: Pose = {
  hip: 43, shift: 0, lean: 6, front: [20, -6], back: [-20, -26], arm: [22, 58], off: [-16, 26], blade: 62, wind: 0.12,
  turn: 0, spin: 0, flip: 0, air: 0, lift: 0, both: 0, nod: 0, sheath: 0, saya: -58, out: 0,
}
/** The usual stance with something changed. */
export const p = (change: Partial<Pose>): Pose => ({ ...stand, ...change })

export const breathe = p({ lean: 8, front: [22, -8], back: [-21, -29], arm: [25, 62], off: [-14, 32], blade: 66, nod: 3, wind: 0.2 })
/** On guard for a while after a fight: low, both hands on the hilt, the point at the enemy. */
export const ready = p({ lean: 15, shift: 1, front: [44, -10], back: [-36, -46], arm: [30, 82], both: 1, blade: 104, nod: -4, wind: 0.2 })
export const readyBreath = p({ ...ready, lean: 17, front: [47, -13], back: [-38, -50], arm: [32, 85], blade: 107 })
/** With time to spare: the sword over the shoulder. */
export const shoulder = p({ lean: -3, front: [10, -2], back: [-14, -14], arm: [56, 158], off: [-26, 58], blade: 246, nod: 5, wind: 0.15 })

const runs: Pose[] = [
  // Reaching out, taking the weight, passing, pushing off
  p({ lean: 24, front: [50, 20], back: [-26, -78], arm: [-44, -6], off: [44, 104], blade: -66, nod: -14, wind: 0.8, lift: 1 }),
  p({ lean: 26, front: [38, -8], back: [-4, -104], arm: [-38, 0], off: [30, 92], blade: -62, nod: -14, wind: 0.8 }),
  p({ lean: 24, front: [6, -14], back: [36, -84], arm: [-30, 10], off: [0, 66], blade: -60, nod: -13, wind: 0.8 }),
  p({ lean: 22, front: [-30, -40], back: [62, -22], arm: [-34, 6], off: [-26, 34], blade: -64, nod: -12, wind: 0.8, lift: 5 }),
]
/** The second half of the stride is the first with the legs swapped. */
export const stride = [...runs, ...runs.map((pose) => ({ ...pose, front: pose.back, back: pose.front, off: [pose.off[0] * -0.5 + 10, pose.off[1] * 0.7 + 10] as const, blade: pose.blade + 5 }))]
/** Flat out: chest low, both arms and the sword streaming behind. */
export const sprinting: Partial<Pose> = { lean: 48, arm: [-58, -72], off: [-70, -86], blade: -82, nod: -34, wind: 1 }
/** Digging the heels in to turn round. */
export const skid = p({ lean: -20, shift: -4, front: [62, 26], back: [8, -58], arm: [-24, 20], off: [76, 120], blade: -40, nod: 10, wind: 0 })

const flying = { air: 1 } as const
export const crouched = p({ lean: 30, front: [78, -34], back: [18, -88], arm: [-30, -10], off: [-30, 10], blade: -60, wind: 0 })
export const rise = p({ ...flying, hip: 47, lean: 12, front: [74, -28], back: [-22, -44], arm: [-46, -20], off: [56, 130], blade: -72, nod: -12, wind: 0.45 })
export const float = p({ ...flying, hip: 48, lean: 10, front: [66, -40], back: [24, -72], arm: [-64, -40], off: [70, 100], blade: -84, wind: 0.5 })
export const fall = p({ ...flying, hip: 46, lean: 2, front: [48, -16], back: [-24, -66], arm: [100, 150], off: [-92, -132], blade: 158, nod: 12, wind: 0.7 })
/** Rolled up for the second jump. */
export const tuck = p({ ...flying, hip: 44, lean: 44, front: [112, -34], back: [96, -52], arm: [30, 70], off: [40, 90], blade: -30, nod: 24, wind: 0.6 })

// First cut: from behind the shoulder down through the enemy
export const cut1 = {
  coil: p({ lean: -14, shift: -5, front: [18, -8], back: [-34, -52], arm: [146, 226], off: [74, 120], blade: 262, spin: -32, nod: 8, wind: 0.2 }),
  hit: p({ lean: 24, shift: 9, front: [58, 2], back: [-42, -56], arm: [84, 92], off: [-34, -20], blade: 92, spin: 8, nod: -8, wind: 0.8 }),
  through: p({ lean: 32, shift: 13, front: [64, 4], back: [-50, -62], arm: [18, -14], off: [-68, -62], blade: -44, spin: 34, nod: -10, wind: 0.9 }),
  held: p({ lean: 29, shift: 12, front: [62, 2], back: [-48, -60], arm: [12, -22], off: [-62, -52], blade: -54, spin: 30, nod: -10, wind: 0.6 }),
}
// Second: the same way back up, from behind the hip to over the shoulder
export const cut2 = {
  coil: p({ lean: 38, shift: 4, front: [70, -24], back: [-30, -76], arm: [-34, -26], off: [48, 96], blade: -72, spin: -34, nod: -18, wind: 0.4 }),
  hit: p({ lean: 18, shift: 13, front: [66, 0], back: [-48, -62], arm: [74, 84], off: [-52, -66], blade: 74, spin: 0, nod: -8, wind: 1 }),
  through: p({ lean: -8, shift: 15, front: [54, 4], back: [-44, -48], arm: [128, 146], off: [-78, -92], blade: 164, spin: 26, nod: -12, lift: 3, wind: 0.9 }),
  held: p({ lean: -10, shift: 14, front: [50, 4], back: [-42, -46], arm: [134, 156], off: [-72, -86], blade: 184, spin: 24, nod: -8, wind: 0.6 }),
}
// Third: up off the ground, and everything comes down at once
export const cut3 = {
  coil: p({ lean: 26, shift: 4, front: [66, -30], back: [0, -72], arm: [70, 130], off: [50, 110], blade: 176, both: 1, nod: 2, wind: 0.2 }),
  lifted: p({ lean: -20, shift: 6, front: [70, -46], back: [-26, -84], arm: [164, 212], both: 1, blade: 276, lift: 22, nod: 10, wind: 0.1 }),
  hit: p({ lean: 34, shift: 17, front: [78, 2], back: [-52, -76], arm: [84, 86], both: 1, blade: 88, lift: 0, nod: -8, wind: 1 }),
  through: p({ lean: 52, shift: 20, front: [90, -4], back: [-54, -92], arm: [38, 34], both: 1, blade: 40, nod: -20, wind: 1 }),
  held: p({ lean: 47, shift: 19, front: [86, -4], back: [-54, -88], arm: [40, 38], both: 1, blade: 46, nod: -18, wind: 0.6 }),
}
/* The three slashes in the air. The body stays upright and opens and closes with each, so every cut can be read. */

/** From over the shoulder down across, one knee drawn up. */
export const air1 = {
  coil: p({ ...flying, hip: 48, lean: -14, shift: -4, front: [70, -40], back: [-8, -60], arm: [152, 220], off: [80, 112], blade: 258, spin: -28, nod: 8, wind: 0.3 }),
  hit: p({ ...flying, hip: 48, lean: 20, shift: 8, front: [74, -34], back: [-34, -62], arm: [86, 92], off: [-40, -30], blade: 92, spin: 6, nod: -6, wind: 0.8 }),
  through: p({ ...flying, hip: 47, lean: 30, shift: 11, front: [66, -44], back: [-52, -76], arm: [22, -8], off: [-78, -92], blade: -38, spin: 26, nod: -12, wind: 0.9 }),
}
/** The same way back up, the legs changing over and the chest thrown open. */
export const air2 = {
  coil: p({ ...flying, hip: 46, lean: 36, shift: 4, front: [46, -60], back: [10, -84], arm: [-28, -30], off: [56, 100], blade: -76, spin: -30, nod: -16, wind: 0.5 }),
  hit: p({ ...flying, hip: 48, lean: 12, shift: 10, front: [10, -50], back: [44, -46], arm: [80, 88], off: [-56, -70], blade: 80, spin: 0, nod: -4, wind: 0.9 }),
  through: p({ ...flying, hip: 50, lean: -16, shift: 10, front: [-18, -46], back: [58, -18], arm: [140, 158], off: [-92, -108], blade: 176, spin: 24, nod: -14, wind: 0.6 }),
}
/** Both hands over the head, knees to the chest, and then all of it at once. */
export const air3 = {
  coil: p({ ...flying, hip: 50, lean: -24, shift: 2, front: [88, -40], back: [44, -84], arm: [168, 214], both: 1, blade: 278, lift: 5, nod: 8, wind: 0.1 }),
  hit: p({ ...flying, hip: 48, lean: 28, shift: 14, front: [40, -44], back: [-34, -84], arm: [90, 92], both: 1, blade: 94, nod: -8, wind: 1 }),
  through: p({ ...flying, hip: 46, lean: 52, shift: 17, front: [8, -56], back: [-66, -104], arm: [30, 22], both: 1, blade: 14, nod: -24, wind: 1 }),
}
/* Koyoi's own, close in: the whole body goes along behind the short blade. */

/** A lunge, arm and leg in one line. */
export const lunge = {
  coil: p({ ...flying, hip: 47, lean: 2, shift: -8, front: [84, -34], back: [16, -72], arm: [-24, 112], off: [86, 96], blade: 142, spin: -34, nod: 4, wind: 0.4 }),
  hit: p({ ...flying, hip: 46, lean: 46, shift: 16, front: [52, 28], back: [-62, -72], arm: [84, 88], off: [-86, -92], blade: 86, spin: 14, nod: -24, wind: 1 }),
  through: p({ ...flying, hip: 46, lean: 50, shift: 18, front: [46, 20], back: [-66, -78], arm: [72, 66], off: [-90, -98], blade: 48, spin: 20, nod: -28, wind: 1 }),
}
/** Drawn back out across the body, from low to high, over a kick that turns the hips. */
export const backhand = {
  coil: p({ ...flying, hip: 47, lean: 28, shift: 6, front: [60, -30], back: [2, -80], arm: [30, -40], off: [40, 90], blade: -64, spin: -70, nod: -10, wind: 0.7 }),
  hit: p({ ...flying, hip: 48, lean: 4, shift: 12, front: [86, 60], back: [-10, -70], arm: [86, 94], off: [-60, -76], blade: 90, spin: -8, nod: -4, wind: 0.9 }),
  through: p({ ...flying, hip: 49, lean: -20, shift: 10, front: [98, 84], back: [-20, -64], arm: [146, 160], off: [-100, -112], blade: 170, spin: 26, nod: -10, wind: 0.6 }),
}
/** Off the kick into a dive, both hands on the hilt. */
export const dive = {
  coil: p({ ...flying, hip: 52, lean: -16, shift: -2, front: [100, -30], back: [70, -70], arm: [150, 206], both: 1, blade: 240, lift: 7, nod: 10, wind: 0.2 }),
  hit: p({ ...flying, hip: 50, lean: 44, shift: 16, front: [-6, -50], back: [-46, -72], arm: [88, 88], both: 1, blade: 88, nod: -18, wind: 1 }),
  through: p({ ...flying, hip: 48, lean: 66, shift: 20, front: [-34, -52], back: [-64, -84], arm: [40, 32], both: 1, blade: 26, nod: -34, wind: 1 }),
}
/** After whoever is up there already: a jump that turns over backwards, with both hands on the sword and the blade going all the way round. */
export const overCut = {
  coil: p({ lean: 46, shift: 4, front: [88, -46], back: [-10, -96], arm: [-46, -58], both: 0.8, blade: -96, nod: -22, wind: 0.2 }),
  hit: p({ ...flying, hip: 52, lean: -10, front: [96, 40], back: [30, -20], arm: [96, 104], both: 0.8, blade: 104, flip: -50, nod: 10, wind: 0.8 }),
  through: p({ ...flying, hip: 58, lean: -26, front: [110, 62], back: [64, 6], arm: [128, 140], both: 0.8, blade: 150, flip: -190, nod: -20, wind: 1 }),
  round: p({ ...flying, hip: 54, lean: 6, front: [70, -40], back: [20, -70], arm: [112, 130], both: 0.4, blade: 146, flip: -330, nod: -6, wind: 0.6 }),
}
/** The same with both feet on the ground: up out of the knees, and the blade ends high. */
export const heave = {
  coil: p({ lean: 42, shift: 2, front: [74, -28], back: [-20, -92], arm: [-30, -40], off: [46, 92], both: 0.4, blade: -78, spin: -20, nod: -16, wind: 0.2 }),
  hit: p({ lean: 14, shift: 11, front: [50, -4], back: [-36, -52], arm: [92, 104], off: [-30, -26], blade: 98, spin: 4, nod: -8, lift: 2, wind: 0.8 }),
  through: p({ lean: -16, shift: 9, front: [30, -4], back: [-26, -34], arm: [170, 184], off: [-62, -72], blade: 196, spin: 22, nod: -24, lift: 7, wind: 0.4 }),
  held: p({ lean: -12, shift: 8, front: [32, -4], back: [-28, -38], arm: [172, 192], off: [-56, -62], blade: 212, spin: 20, nod: -18, wind: 0.3 }),
}
/** And from where that one ends round behind and up again, on the other foot. */
export const heave2 = {
  coil: p({ lean: 34, shift: 6, front: [58, -34], back: [-6, -86], arm: [16, -26], off: [70, 110], blade: -56, spin: -64, nod: -10, wind: 0.6 }),
  hit: p({ lean: 8, shift: 13, front: [44, -10], back: [-40, -50], arm: [96, 110], both: 0.7, blade: 104, spin: 0, nod: -8, lift: 2, wind: 0.9 }),
  through: p({ lean: -20, shift: 11, front: [36, -2], back: [-22, -30], arm: [174, 190], both: 0.7, blade: 200, spin: 10, nod: -28, lift: 8, wind: 0.4 }),
  held: p({ lean: -14, shift: 10, front: [36, -4], back: [-26, -36], arm: [174, 196], both: 0.4, blade: 214, spin: 10, nod: -20, wind: 0.3 }),
}
/** Low, all the way round. */
export const lowCut = {
  coil: p({ lean: 40, front: [92, -26], back: [-22, -106], arm: [52, 74], off: [30, 80], blade: 80, spin: -110, nod: -14, wind: 0.4 }),
  hit: p({ lean: 40, front: [96, -14], back: [-40, -98], arm: [62, 78], off: [-70, -86], blade: 80, spin: 120, nod: -16, wind: 1 }),
  through: p({ lean: 32, front: [94, -14], back: [-38, -98], arm: [80, 90], off: [-74, -90], blade: 92, spin: 400, nod: -14, wind: 0.8 }),
}
export const plunge = {
  coil: p({ ...flying, hip: 52, lean: -10, front: [96, -50], back: [60, -80], arm: [160, 186], both: 1, blade: 330, nod: 14, wind: 0.2 }),
  down: p({ ...flying, hip: 56, lean: 16, front: [84, -64], back: [14, -92], arm: [58, 26], both: 1, blade: 2, nod: 24, wind: 0 }),
}
/** On one knee where a slam or a long fall ended. */
export const kneel = p({ lean: 44, shift: 2, front: [88, -14], back: [-14, -98], arm: [46, 20], both: 1, blade: 8, nod: -8, wind: 0.1 })

export const crouch = p({ shift: -2, lean: 36, front: [90, -10], back: [-12, -104], arm: [22, 62], off: [40, 88], blade: 74, nod: -18, wind: 0.15 })
export const slide = [
  p({ shift: 4, lean: 18, front: [82, 14], back: [-20, -100], arm: [-34, -56], off: [56, 96], blade: -72, wind: 0.8 }),
  p({ shift: 8, lean: -46, front: [88, 82], back: [62, -44], arm: [-66, -84], off: [-30, 6], blade: -94, nod: 34, wind: 1 }),
]
export const dash = {
  push: p({ lean: 44, shift: 2, front: [74, -34], back: [-46, -62], arm: [-40, -50], off: [-30, -34], blade: -76, nod: -26, wind: 0.6 }),
  through: p({ lean: 64, shift: 12, front: [78, -22], back: [-66, -84], arm: [-62, -74], off: [-54, -70], blade: -88, nod: -46, wind: 1, lift: 5 }),
  brake: p({ lean: 4, shift: 6, front: [60, 14], back: [-10, -60], arm: [-20, 10], off: [60, 100], blade: -50, nod: 4, wind: 0.5 }),
}
/** Palebloom's dash: low, and once around itself with the blade drawn close, like a petal in the wind. */
export const flit = {
  gather: p({ lean: 30, shift: 4, front: [58, -40], back: [-34, -72], arm: [-34, -20], off: [44, 96], blade: -120, nod: -14, wind: 0.8, spin: 40 }),
  whirl: p({ lean: 42, shift: 10, front: [70, -10], back: [-58, -82], arm: [-70, -40], off: [-52, -78], blade: -104, nod: -30, wind: 1, lift: 9, spin: 230 }),
  land: p({ lean: 18, shift: 6, front: [60, 4], back: [-34, -70], arm: [-46, -30], off: [48, 70], blade: -96, nod: -8, wind: 0.8, lift: 2, spin: 360 }),
}
export const block = {
  flick: p({ lean: -10, shift: -5, front: [34, 4], back: [-36, -44], arm: [84, 150], off: [40, 108], blade: 200, nod: 4, wind: 0.3 }),
  hold: p({ lean: 6, shift: -3, front: [44, -6], back: [-38, -46], arm: [58, 122], both: 0.75, blade: 178, nod: 6, wind: 0.3 }),
}
export const hurt = {
  struck: p({ lean: -38, shift: -6, front: [52, 24], back: [6, -26], arm: [84, 126], off: [96, 132], blade: 150, spin: -22, nod: -30, wind: 0 }),
  reel: p({ lean: -14, shift: -4, front: [40, 8], back: [-24, -44], arm: [50, 80], off: [40, 84], blade: 110, nod: 16, wind: 0.1 }),
}
export const beaten = {
  flung: p({ lean: -34, shift: -8, front: [84, 40], back: [40, -10], arm: [110, 140], off: [130, 160], blade: 190, turn: -34, lift: 16, nod: -24, wind: 0 }),
  down: p({ hip: 26, lean: -14, front: [44, 0], back: [16, 6], arm: [130, 156], off: [108, 136], blade: 172, turn: -76, air: 1, nod: -10, wind: 0.1 }),
  still: p({ hip: 24, lean: -6, front: [34, -14], back: [2, 4], arm: [140, 160], off: [112, 140], blade: 176, turn: -82, air: 1, wind: 0.1 }),
}
