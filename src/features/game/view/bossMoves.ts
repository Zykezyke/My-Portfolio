import type { BossId, Move, MoveKind } from '../rules/foes'
import { blend, type Pose } from './figure'
import { actOf, blowFrom as blow, gait, idlePose, riseTrack, walkPose, type Act, type Manner } from './foeMoves'
import { p } from './poses'
import { along, type Track } from './tracks'

/* What sets each boss apart from everyone who fights in the same manner: how it waits, how it walks,
   and its own way of doing what it is known for. Moves missing here are done the way its manner does them.
   The Peerless One has two manners all to himself in foeMoves.ts. */

interface Style {
  guard: Pose
  /** What it does while it waits, from 0 to 1 and round again, and how many seconds that takes. */
  idle: Track
  lasts: number
  walk: (k: number) => Pose
  /** Several of one kind take turns. */
  acts: Partial<Record<MoveKind, readonly Act[]>>
  /** How it shows that it isn't beaten yet. */
  roar: Pose
}

const flying = { air: 1 } as const
const wave = (k: number) => Math.sin(k * Math.PI * 2)

// An old man who has carried the same light all his life, and leans on it
const lantern = (): Style => {
  const guard = p({ lean: 13, front: [18, -6], back: [-18, -30], arm: [50, 104], off: [-22, 34], blade: 172, nod: 8 })
  const peers = p({ ...guard, lean: 20, shift: 4, front: [32, -8], back: [-24, -40], arm: [92, 128], off: [60, 150], blade: 150, nod: -10 })
  const low = p({ lean: 34, front: [84, -8], back: [-14, -98], arm: [62, 44], off: [50, 88], blade: 172, nod: 6 })
  return {
    guard, lasts: 5.2,
    idle: [[0, guard], [0.2, { ...guard, lean: 16, nod: 12, arm: [46, 98] }], [0.4, guard], [0.52, peers, 'out'], [0.66, { ...peers, lean: 22, nod: -4, spin: 14 }], [0.8, { ...peers, spin: -10 }], [1, guard]],
    // The staff goes first, and he follows
    walk: (k) => {
      const legs = gait(k)
      const reach = wave(k)
      return { ...guard, front: [legs.front[0] * 0.72, legs.front[1]], back: [legs.back[0] * 0.72, legs.back[1] * 0.8], lift: legs.lift, lean: 19 + 4 * reach, shift: 2 * reach, arm: [54 + 16 * reach, 100 + 12 * reach], off: [-20 - 12 * reach, 30], blade: 172 - 10 * reach, wind: 0.3, nod: 4 - 6 * reach }
    },
    acts: {
      // Round behind him and over, so the fire flies out of the lantern
      lob: [blow(guard, p({ lean: 26, shift: -6, front: [58, -14], back: [-28, -66], arm: [-50, -38], off: [58, 96], blade: -62, spin: -20, nod: -16, wind: 0.2 }), p({ lean: -2, shift: 6, front: [50, 0], back: [-36, -48], arm: [120, 140], off: [-40, -40], blade: 142, nod: -14, wind: 0.9 }), p({ lean: 20, shift: 10, front: [58, 0], back: [-42, -56], arm: [92, 84], off: [-56, -60], blade: 96, spin: 14, nod: -8, wind: 0.8 }), { ease: 'in' })],
      cut: [
        blow(guard, p({ lean: -16, shift: -6, front: [36, 4], back: [-30, -46], arm: [152, 200], both: 0.9, blade: 256, nod: 8, wind: 0.1 }), p({ lean: 30, shift: 11, front: [64, 0], back: [-46, -60], arm: [84, 82], both: 0.9, blade: 86, nod: -8, wind: 1 }), p({ lean: 46, shift: 13, front: [78, -6], back: [-48, -76], arm: [48, 34], both: 0.9, blade: 40, nod: -16, wind: 0.8 }), { ease: 'in' }),
        blow(guard, p({ lean: 12, shift: -6, front: [44, -8], back: [-32, -50], arm: [70, 86], both: 0.8, blade: 92, spin: -140, wind: 0.2 }), p({ lean: 14, shift: 8, front: [58, 0], back: [-42, -54], arm: [84, 90], both: 0.8, blade: 94, spin: 0, wind: 1 }), p({ lean: 18, shift: 11, front: [56, 0], back: [-42, -56], arm: [80, 86], both: 0.8, blade: 86, spin: 130, wind: 0.9 })),
      ],
      // A deep breath, and he blows through the flame
      shoot: [blow(guard, p({ lean: -18, shift: -6, front: [36, 6], back: [-28, -40], arm: [66, 142], off: [40, 146], blade: 160, nod: -26, wind: 0.1 }), p({ lean: 30, shift: 9, front: [58, -2], back: [-42, -58], arm: [74, 120], off: [56, 120], blade: 142, nod: 14, wind: 1 }), p({ lean: 34, shift: 10, front: [60, -4], back: [-42, -62], arm: [72, 114], off: [50, 112], blade: 138, nod: 18, wind: 0.8 }), { ease: 'snap' })],
      // Held up for everyone to see, then set down on the ground
      tide: [blow(guard, p({ lean: -14, front: [20, 0], back: [-22, -30], arm: [158, 174], both: 0.9, blade: 180, nod: -24, lift: 7, wind: 0.5 }), low, { ...low, lean: 38, nod: 14, off: [74, 100] }, { ease: 'in' })],
    },
    roar: p({ lean: -16, front: [26, 0], back: [-26, -36], arm: [136, 168], off: [-70, -110], blade: 176, nod: -24, lift: 6, wind: 1 }),
  }
}

// Never quite still: she stands on one leg, and gives way to everything
const reed = (): Style => {
  const guard = p({ lean: 2, front: [84, -26], back: [-4, -8], arm: [104, 146], off: [-94, -140], blade: 158, lift: 1, nod: -4, wind: 0.25 })
  const other = p({ lean: 6, front: [6, -4], back: [-40, -112], arm: [70, 122], off: [-120, -160], blade: 130, lift: 1, nod: 4, wind: 0.3 })
  return {
    guard, lasts: 4.4,
    idle: [
      [0, guard], [0.16, { ...guard, lean: 15, shift: 3, nod: 8, arm: [94, 134], off: [-104, -146] }], [0.34, { ...guard, lean: -13, shift: -4, nod: -14, arm: [118, 160], off: [-80, -128] }], [0.48, guard],
      [0.6, other], [0.72, { ...other, lean: 16, nod: -6, spin: 0 }], [0.92, { ...guard, spin: 360, lift: 4, wind: 0.8 }], [1, { ...guard, spin: 360 }],
    ],
    walk: (k) => {
      const legs = gait(k)
      const sway = wave(k)
      return { ...guard, front: [legs.front[0] * 1.35, legs.front[1]], back: [legs.back[0] * 1.35, legs.back[1]], lift: legs.lift + 5 * Math.abs(sway), lean: 14 + 5 * sway, spin: 28 * sway, arm: [92 + 18 * sway, 124 + 16 * sway], off: [-92 + 18 * sway, -122 + 18 * sway], blade: 140 + 14 * sway, wind: 0.8 }
    },
    acts: {
      cut: [
        blow(guard, p({ lean: -10, front: [96, -20], back: [-4, -10], arm: [130, 180], off: [-110, -150], blade: 214, spin: -120, lift: 2, wind: 0.5 }), p({ lean: 16, shift: 10, front: [60, 0], back: [-46, -56], arm: [90, 92], off: [80, 84], blade: 92, spin: 0, wind: 1 }), p({ lean: 12, shift: 12, front: [56, 0], back: [-60, -90], arm: [70, 50], off: [-86, -100], blade: 40, spin: 300, wind: 0.9 })),
        // Bent back until her hair touches the ground, then both blades up from below
        blow(guard, p({ lean: 40, shift: -4, front: [88, -28], back: [-26, -90], arm: [-50, -44], off: [-64, -56], blade: -70, spin: -30, nod: -20, wind: 0.2 }), p({ lean: 4, shift: 12, front: [58, 2], back: [-48, -58], arm: [86, 92], off: [70, 80], blade: 88, nod: -8, wind: 1 }), p({ lean: -26, shift: 12, front: [44, 6], back: [-40, -40], arm: [146, 168], off: [130, 160], blade: 176, nod: -26, lift: 5, wind: 0.9 })),
        // Scissors, from both sides at once
        blow(guard, p({ lean: -16, shift: -6, front: [50, 10], back: [-30, -44], arm: [150, 200], off: [-130, -170], blade: 220, nod: 4, wind: 0.2 }), p({ lean: 30, shift: 14, front: [74, 0], back: [-52, -72], arm: [84, 84], off: [90, 80], blade: 88, nod: -12, wind: 1 }), p({ lean: 40, shift: 16, front: [80, -2], back: [-54, -80], arm: [22, -4], off: [40, 16], blade: 4, spin: 24, nod: -18, wind: 0.8 }), { ease: 'snap' }),
      ],
      // Not a charge but a spin that happens to go somewhere
      rush: [{
        wind: [[0, guard], [0.45, p({ lean: 34, shift: -9, front: [80, -30], back: [-26, -98], arm: [-40, -54], off: [-70, -84], blade: -70, spin: -70, nod: -20, wind: 0.2 }), 'out'], [0.9, p({ lean: 42, shift: -12, front: [88, -38], back: [-24, -108], arm: [-48, -62], off: [-78, -92], blade: -78, spin: -100, nod: -26, wind: 0.1 }), 'even'], [1, p({ lean: 36, front: [70, -10], back: [-40, -90], arm: [60, 70], off: [-90, -96], blade: 60, spin: -40, wind: 0.6 }), 'in']],
        hit: [[0, p({ lean: 34, front: [74, 0], back: [-50, -86], arm: [90, 92], off: [-92, -94], blade: 91, spin: 0, lift: 5, wind: 1 })], [0.85, p({ lean: 22, front: [66, -6], back: [-56, -96], arm: [92, 94], off: [-94, -96], blade: 92, spin: 720, lift: 8, wind: 1 }), 'even'], [1, p({ lean: 18, shift: 6, front: [76, 10], back: [-30, -80], arm: [110, 130], off: [-100, -120], blade: 130, spin: 740, wind: 0.8 }), 'out']],
        rest: [[0, p({ lean: 18, shift: 6, front: [76, 10], back: [-30, -80], arm: [110, 130], off: [-100, -120], blade: 130, spin: 740, wind: 0.8 })], [0.45, p({ lean: -14, front: [66, 24], back: [-20, -40], arm: [80, 120], off: [-110, -140], blade: 120, spin: 720, nod: 6, wind: 0.2 }), 'out'], [1, { ...guard, spin: 720 }]],
      }],
      // Leans back out of the world, and comes up out of a bow somewhere else
      blink: [{
        wind: [[0, guard], [0.6, p({ lean: -38, front: [52, 16], back: [20, -34], arm: [150, 190], off: [130, 180], blade: 200, nod: -34, spin: 0, wind: 0.1 }), 'out'], [1, p({ lean: -60, front: [60, 24], back: [34, -30], arm: [176, 206], off: [160, 200], blade: 214, nod: -40, spin: 60, wind: 0.6 }), 'in']],
        hit: [[0, p({ lean: 74, front: [84, -20], back: [-20, -96], arm: [20, 0], off: [-20, -40], blade: -20, spin: -60, wind: 0.9 })], [1, p({ lean: 40, front: [80, -24], back: [-24, -90], arm: [10, 60], off: [-70, -90], blade: 50, wind: 0.6 })]],
        rest: [[0, p({ lean: 40, front: [80, -24], back: [-24, -90], arm: [10, 60], off: [-70, -90], blade: 50, wind: 0.6 })], [1, guard]],
      }],
      shoot: [blow(guard, p({ lean: 22, shift: -4, front: [70, -26], back: [-20, -80], arm: [20, 130], off: [40, 150], blade: 170, spin: -110, nod: 14, wind: 0.3 }), p({ lean: -4, shift: 8, front: [52, 0], back: [-60, -100], arm: [96, 98], off: [-96, -100], blade: 96, spin: 180, lift: 5, wind: 1 }), p({ lean: -10, shift: 8, front: [40, 0], back: [-64, -110], arm: [120, 134], off: [-104, -120], blade: 130, spin: 380, nod: -14, lift: 4, wind: 0.9 }), { ease: 'out' })],
      leap: [{
        wind: [[0, guard], [0.8, p({ lean: 46, front: [94, -44], back: [12, -108], arm: [-60, -50], off: [-70, -60], blade: -70, nod: -26, wind: 0 }), 'out'], [1, p({ lean: 4, front: [30, -4], back: [-20, -30], arm: [120, 160], off: [110, 150], blade: 180, wind: 0 }), 'in']],
        hit: [[0, p({ ...flying, hip: 50, lean: 4, front: [40, -20], back: [-50, -70], arm: [150, 176], off: [-150, -176], blade: 180, wind: 0.2 })], [0.8, p({ ...flying, hip: 50, lean: 36, front: [108, -20], back: [90, -40], arm: [96, 110], off: [-96, -110], blade: 110, flip: 330, wind: 0.8 }), 'even'], [1, p({ ...flying, hip: 46, lean: 40, front: [90, -10], back: [-30, -80], arm: [60, 50], off: [44, 36], blade: 50, flip: 360, wind: 0.8 }), 'in']],
        rest: [[0, p({ lean: 58, front: [96, -16], back: [-50, -96], arm: [40, 24], off: [-90, -110], blade: 30, flip: 360, nod: -22, wind: 0.8 })], [0.4, p({ lean: 52, front: [94, -18], back: [-46, -96], arm: [44, 30], off: [-96, -124], blade: 34, flip: 360, nod: -26, wind: 0.3 })], [1, { ...guard, flip: 360 }]],
      }],
    },
    roar: p({ lean: -34, front: [40, 10], back: [-20, -26], arm: [140, 176], off: [-130, -170], blade: 190, nod: -36, lift: 14, spin: 0, wind: 1 }),
  }
}

// As heavy as what he carries. The bell always moves a little after he does
const bell = (): Style => {
  const guard = p({ lean: 12, front: [34, -8], back: [-30, -34], arm: [38, 76], off: [-30, 20], blade: 70, nod: 4 })
  const high = p({ lean: -20, shift: -4, front: [40, 6], back: [-34, -44], arm: [152, 176], both: 1, blade: 190, nod: -14, lift: 4, wind: 0.2 })
  const down = p({ lean: 54, shift: 14, front: [92, -8], back: [-30, -98], arm: [58, 40], both: 1, blade: 30, nod: -16, wind: 0.8 })
  const offers = p({ lean: 0, shift: -2, front: [36, 0], back: [-32, -36], arm: [88, 104], blade: 90, off: [-96, -30], spin: -26, nod: -8, wind: 0.2 })
  const knock = p({ ...offers, lean: 16, shift: 5, off: [70, 88], spin: 10, nod: 10, wind: 0.6 })
  return {
    guard, lasts: 4.8,
    idle: [[0, guard], [0.25, { ...guard, arm: [54, 92], shift: 4, lean: 16, nod: 9 }], [0.5, guard], [0.75, { ...guard, arm: [22, 58], shift: -4, lean: 7, nod: -2 }], [1, guard]],
    walk: (k) => {
      const legs = gait(k)
      const [rock, stamp] = [wave(k), Math.abs(wave(k))]
      return { ...guard, front: [legs.front[0] * 0.9, legs.front[1]], back: [legs.back[0] * 0.9, legs.back[1]], lift: legs.lift * 1.5, lean: 15 + 7 * stamp, shift: 5 * rock, spin: 14 * rock, arm: [38 - 24 * wave(k - 0.12), 74 - 26 * wave(k - 0.12)], off: [-24 + 26 * rock, 24 + 26 * rock], nod: 6 * stamp, wind: 0.2 }
    },
    acts: {
      wave: [blow(guard, high, blend(high, down, 0.75), down, { ease: 'in' })],
      // He throws himself round with it, twice
      cut: [blow(guard, p({ lean: 4, shift: -8, front: [46, 0], back: [-38, -46], arm: [70, 82], both: 1, blade: 90, spin: -250, nod: 6, wind: 0.6 }), p({ lean: -8, shift: 9, front: [60, 4], back: [-44, -50], arm: [88, 92], both: 1, blade: 94, spin: 0, nod: -8, wind: 1 }), p({ lean: 14, shift: 14, front: [58, 0], back: [-46, -58], arm: [80, 80], both: 1, blade: 80, spin: 140, nod: 4, wind: 0.9 }))],
      // Holds it out, and strikes the hour with his fist
      drum: [{
        wind: [[0, guard], [0.3, offers, 'out'], [0.9, { ...offers, off: [-108, -40], spin: -34, lean: -5 }], [1, { ...offers, off: [-60, 20], spin: -16 }, 'in']],
        hit: [[0, blend(offers, knock, 0.7)], [0.12, knock, 'snap'], [0.36, offers, 'out'], [0.46, knock, 'in'], [0.7, offers, 'out'], [0.8, knock, 'in'], [1, { ...knock, lean: 12 }]],
        rest: [[0, { ...knock, lean: 12 }], [0.5, { ...knock, lean: 14, off: [60, 76], nod: 14 }], [1, guard]],
      }],
      // One foot, as high as it goes
      tide: [blow(guard, p({ lean: -18, shift: -6, front: [116, 40], back: [-8, -8], arm: [120, 150], off: [-110, -140], blade: 150, nod: 10, wind: 0.2 }), p({ lean: 26, shift: 10, front: [60, -4], back: [-44, -66], arm: [60, 60], off: [-60, -70], blade: 60, nod: -8, wind: 0.9 }), p({ lean: 36, shift: 10, front: [80, -14], back: [-44, -84], arm: [46, 40], off: [-50, -56], blade: 40, nod: -12, wind: 0.7 }), { ease: 'in' })],
    },
    roar: p({ lean: -26, front: [44, 8], back: [-40, -46], arm: [146, 176], off: [-126, -160], blade: 180, nod: -34, lift: 2, wind: 0.8 }),
  }
}

// Moves as if he still stood on the bottom of the lake
const abbot = (): Style => {
  const guard = p({ lean: 8, front: [16, -6], back: [-16, -26], arm: [42, 100], off: [34, 142], blade: 176, nod: 12, lift: 4, wind: 0.35 })
  const kneel = p({ lean: 30, front: [86, -6], back: [-12, -100], arm: [52, 66], off: [36, 146], blade: 178, nod: 20, wind: 0.2 })
  const opens = p({ lean: -16, front: [26, -8], back: [-22, -44], arm: [104, 140], off: [-96, -120], blade: 178, nod: -24, lift: 16, wind: 0.9 })
  return {
    guard, lasts: 6,
    idle: [[0, guard], [0.25, { ...guard, lift: 10, lean: 4, shift: 3, front: [24, -16], back: [-20, -36], nod: 6 }], [0.5, { ...guard, lean: 22, nod: 24, off: [40, 150], lift: 4 }], [0.68, { ...guard, lean: 20, nod: 22, lift: 6, shift: -3 }], [1, guard]],
    walk: (k) => {
      const legs = gait(k)
      const drift = wave(k)
      return { ...guard, front: [legs.front[0] * 0.8, legs.front[1] * 1.2], back: [legs.back[0] * 0.8, legs.back[1]], lift: 5 + 5 * Math.abs(wave(k / 2)) + legs.lift, lean: 16 + 3 * drift, arm: [48 + 14 * drift, 100 + 10 * drift], blade: 176 - 8 * drift, nod: 6, wind: 0.65 }
    },
    acts: {
      // Scoops the water up from behind him
      wave: [blow(guard, p({ lean: 34, shift: -8, front: [68, -20], back: [-28, -76], arm: [-54, -44], both: 0.2, off: [50, 90], blade: -70, spin: -24, nod: -14, wind: 0.3 }), p({ lean: 10, shift: 10, front: [58, 0], back: [-44, -56], arm: [82, 90], off: [-40, -50], blade: 92, nod: -10, wind: 1 }), p({ lean: -14, shift: 12, front: [46, 2], back: [-40, -44], arm: [132, 156], off: [-66, -84], blade: 164, nod: -20, lift: 6, wind: 0.9 }), { ease: 'out' })],
      // Pushes the lake up into the sky with both arms
      rain: [blow(guard, p({ lean: 30, shift: -4, front: [70, -26], back: [-20, -84], arm: [20, 30], both: 0.8, blade: 172, nod: 16, wind: 0.1 }), p({ lean: -14, front: [18, 0], back: [-20, -30], arm: [162, 176], both: 0.8, blade: 180, nod: -26, lift: 14, wind: 0.9 }), p({ lean: -18, front: [22, -6], back: [-22, -40], arm: [166, 178], both: 0.8, blade: 180, nod: -30, lift: 18, wind: 0.7 }), { ease: 'over' })],
      cut: [
        blow(guard, p({ lean: -16, shift: -6, front: [36, 4], back: [-28, -44], arm: [152, 192], both: 0.9, blade: 240, lift: 8, nod: 6, wind: 0.4 }), p({ lean: 28, shift: 10, front: [60, 0], back: [-44, -58], arm: [84, 80], both: 0.9, blade: 84, nod: -8, wind: 1 }), p({ lean: 44, shift: 12, front: [74, -4], back: [-46, -72], arm: [50, 36], both: 0.9, blade: 38, nod: -14, wind: 0.8 }), { ease: 'in' }),
        // A slow turn with a very long staff in it
        blow(guard, p({ lean: 6, shift: -4, front: [30, -4], back: [-26, -40], arm: [80, 88], both: 0.6, blade: 92, spin: -160, lift: 8, wind: 0.8 }), p({ lean: 10, shift: 8, front: [50, -4], back: [-40, -56], arm: [88, 90], both: 0.6, blade: 92, spin: 0, lift: 8, wind: 1 }), p({ lean: 4, shift: 9, front: [36, -6], back: [-34, -50], arm: [84, 96], both: 0.6, blade: 98, spin: 150, lift: 7, wind: 0.9 })),
      ],
      // Prays, and something answers
      wisp: [blow(guard, kneel, opens, { ...opens, off: [-104, -134], lift: 20 }, { hold: { ...kneel, lean: 40, nod: 28 }, ease: 'over' })],
      // Up, and down with the whole lake
      tide: [blow(guard, p({ lean: -12, front: [30, -30], back: [-14, -60], arm: [156, 174], both: 0.7, blade: 180, nod: -20, lift: 22, wind: 0.6 }), p({ lean: 26, front: [80, -10], back: [-20, -86], arm: [70, 80], both: 0.7, blade: 178, nod: 4, lift: 0, wind: 1 }), kneel, { ease: 'in' })],
    },
    roar: opens,
  }
}

// Hangs from strings that nobody holds
const kite = (): Style => {
  const guard = p({ lean: -4, front: [30, -26], back: [-8, -22], arm: [66, 134], off: [-58, -96], blade: 134, lift: 5, nod: 2, wind: 0.4 })
  const limp = p({ lean: 6, front: [16, -14], back: [-4, -30], arm: [118, 80], off: [-104, -60], blade: 70, lift: 16, nod: 18, wind: 0.5 })
  const fanned = p({ lean: 12, shift: 8, front: [50, -10], back: [-40, -60], arm: [90, 92], off: [-90, -110], blade: 92, wind: 1, lift: 3 })
  return {
    guard, lasts: 4,
    // Now and then the strings go slack, and are pulled tight again
    idle: [[0, guard], [0.2, { ...guard, lift: 13, front: [36, -34], back: [-12, -30], arm: [74, 142], blade: 150 }], [0.42, { ...guard, lift: 4, blade: 124 }], [0.6, { ...guard, lift: 14, arm: [72, 140], blade: 146 }], [0.76, limp], [0.86, { ...guard, lift: 18, arm: [84, 150], off: [-72, -110], nod: -8 }, 'snap'], [1, guard]],
    walk: (k) => {
      const sway = wave(k)
      return { ...guard, front: [26 + 20 * sway, -20 + 10 * sway], back: [-14 - 20 * sway, -36 - 12 * sway], lift: 13 + 6 * Math.abs(sway), lean: 12 + 3 * sway, arm: [70 + 10 * sway, 132 + 12 * sway], off: [-72 + 12 * sway, -106 + 10 * sway], blade: 132 + 16 * wave(k * 2), wind: 0.8 }
    },
    acts: {
      shoot: [
        blow(guard, p({ lean: -12, front: [50, -40], back: [-6, -14], arm: [140, 190], off: [-90, -120], blade: 210, spin: -90, lift: 6, wind: 0.5 }), fanned, { ...fanned, lean: 6, arm: [60, 40], blade: 30, spin: 260 }),
        // Backhand, with the fan coming up from the hip
        blow(guard, p({ lean: 26, shift: -4, front: [60, -30], back: [-20, -70], arm: [-40, 10], off: [60, 110], blade: 0, spin: -50, lift: 4, wind: 0.3 }), { ...fanned, lean: 0 }, { ...fanned, lean: -16, arm: [140, 160], blade: 170, spin: 30, nod: -16, lift: 12 }, { ease: 'snap' }),
      ],
      // Jerked up by the wrists, dangling, and dropped
      leap: [{
        wind: [[0, guard], [0.7, p({ lean: 30, front: [80, -40], back: [4, -96], arm: [120, 176], off: [-120, -176], blade: 180, nod: 24, wind: 0 }), 'out'], [1, p({ lean: -4, front: [10, 0], back: [-10, -10], arm: [164, 178], off: [-164, -178], blade: 180, nod: 10, lift: 8, wind: 0 }), 'snap']],
        hit: [[0, p({ ...flying, hip: 52, lean: -4, front: [6, -14], back: [-6, -26], arm: [168, 180], off: [-168, -180], blade: 178, nod: 18, wind: 0 })], [0.5, p({ ...flying, hip: 50, lean: 8, front: [30, -30], back: [6, -50], arm: [164, 176], off: [-164, -176], blade: 160, nod: 24, wind: 0.2 })], [0.75, p({ ...flying, hip: 48, lean: -14, front: [80, -30], back: [20, -70], arm: [150, 190], off: [-100, -130], blade: 214, wind: 0.4 }), 'out'], [1, p({ ...flying, hip: 46, lean: 30, front: [76, -10], back: [-30, -70], arm: [70, 60], off: [-90, -110], blade: 70, wind: 0.9 }), 'in']],
        rest: [[0, p({ lean: 48, shift: 8, front: [90, -16], back: [-30, -96], arm: [44, 34], off: [-96, -120], blade: 40, nod: -18, wind: 0.8 })], [0.4, p({ lean: 46, shift: 8, front: [90, -18], back: [-30, -96], arm: [48, 40], off: [-100, -126], blade: 46, nod: -20, wind: 0.3 })], [1, guard]],
      }],
      // Pulls on every string at once
      rain: [blow(guard, p({ lean: -12, front: [14, 0], back: [-14, -20], arm: [160, 178], off: [150, 176], blade: 186, nod: -28, lift: 14, wind: 0.3 }), p({ lean: 24, shift: 4, front: [70, -26], back: [-14, -80], arm: [40, 80], off: [30, 74], blade: 86, nod: -10, lift: 0, wind: 0.9 }), p({ lean: 28, shift: 4, front: [76, -28], back: [-14, -86], arm: [30, 60], off: [20, 56], blade: 70, nod: -18, wind: 0.6 }), { ease: 'snap' })],
      hop: [{
        wind: [[0, p({ lean: 30, front: [70, -30], back: [-6, -90], arm: [60, 120], blade: 110 })], [1, p({ lean: 34, front: [76, -34], back: [-6, -96], arm: [80, 130], blade: 120 })]],
        hit: [[0, p({ ...flying, hip: 48, lean: -20, front: [60, 10], back: [30, -40], arm: [80, 100], off: [-90, -120], blade: 100, wind: 0 })], [0.9, p({ ...flying, hip: 48, lean: 30, front: [100, -40], back: [80, -60], arm: [70, 100], off: [-70, -110], blade: 100, flip: -350, wind: 0.6 }), 'even'], [1, p({ ...flying, hip: 46, lean: 10, front: [60, -20], back: [-10, -70], arm: [70, 110], off: [-80, -110], blade: 120, flip: -360, wind: 0.4 })]],
        rest: [[0, p({ lean: 30, front: [78, -20], back: [-20, -94], arm: [60, 110], off: [-90, -120], blade: 110, flip: -360 })], [1, { ...guard, flip: -360 }]],
      }],
    },
    roar: p({ ...flying, hip: 62, lean: -20, front: [30, -30], back: [-20, -60], arm: [150, 176], off: [-150, -176], blade: 186, nod: -30, wind: 1 }),
  }
}

// Every pose is for the audience
const mask = (): Style => {
  const guard = p({ lean: -4, front: [56, -14], back: [-44, -42], arm: [92, 158], off: [-84, -40], blade: 196, nod: 2, wind: 0.2 })
  const glare = p({ lean: 8, shift: 4, front: [70, -8], back: [-46, -56], arm: [-60, -20], off: [96, 178], blade: -40, spin: -10, nod: 14, wind: 0.2 })
  const veiled = p({ lean: 18, front: [50, -28], back: [-14, -60], arm: [64, 158], off: [58, 150], blade: 200, nod: 20, spin: 30, wind: 0.3 })
  return {
    guard, lasts: 5.4,
    // Holds still, snaps into the next pose, and rolls the head to finish it
    idle: [[0, guard], [0.3, { ...guard, lean: -6, nod: 4 }], [0.37, glare, 'over'], [0.45, { ...glare, nod: -16 }], [0.52, { ...glare, nod: 18 }], [0.72, { ...glare, lean: 10 }], [0.8, veiled, 'out'], [0.9, veiled], [0.97, { ...guard, nod: -14 }, 'over'], [1, guard]],
    // Leaves the stage by the long walkway: knees high, arms thrown out
    walk: (k) => {
      const legs = gait(k)
      const swing = wave(k)
      return { ...guard, front: [legs.front[0] * 1.5, legs.front[1]], back: [legs.back[0] * 1.5, legs.back[1]], lift: legs.lift + 7 * Math.abs(swing), lean: 4 + 8 * swing, spin: 18 * swing, arm: [60 + 50 * swing, 120 + 50 * swing], off: [-40 + 60 * swing, 0 + 70 * swing], blade: 160 + 40 * swing, nod: -8 * swing, wind: 0.5 }
    },
    acts: {
      cut: [
        // Struck from the pose, one leg in the air
        blow(guard, p({ lean: -16, shift: -6, front: [100, 6], back: [-8, -12], arm: [148, 206], off: [-120, -160], blade: 246, nod: 10, wind: 0.2 }), p({ lean: 30, shift: 14, front: [76, 0], back: [-54, -72], arm: [86, 88], off: [-70, -80], blade: 90, nod: -10, wind: 1 }), p({ lean: 42, shift: 16, front: [84, -2], back: [-56, -84], arm: [36, 10], off: [-96, -120], blade: 0, spin: 20, nod: -18, wind: 0.8 }), { ease: 'in' }),
        blow(guard, p({ lean: 22, shift: -4, front: [64, -18], back: [-30, -72], arm: [-30, -40], off: [70, 120], blade: -80, spin: -120, nod: -10, wind: 0.4 }), p({ lean: 12, shift: 12, front: [62, 0], back: [-48, -60], arm: [88, 94], off: [-80, -90], blade: 94, spin: 0, wind: 1 }), p({ lean: -10, shift: 14, front: [52, 4], back: [-46, -50], arm: [136, 160], off: [-96, -110], blade: 180, spin: 220, nod: -14, wind: 0.9 })),
        // Both at once, straight out of the sleeves
        blow(guard, p({ lean: 6, shift: -10, front: [50, 6], back: [-42, -66], arm: [-64, 60], off: [-50, 70], blade: 88, nod: 10, wind: 0.1 }), p({ lean: 34, shift: 18, front: [78, 0], back: [-60, -74], arm: [90, 90], off: [84, 92], blade: 90, nod: -14, wind: 1 }), p({ lean: 30, shift: 18, front: [76, 0], back: [-58, -72], arm: [96, 100], off: [90, 100], blade: 98, nod: -10, wind: 0.8 }), { ease: 'snap' }),
      ],
      blink: [blow(guard, veiled, p({ lean: 4, spin: 210, front: [40, -20], back: [-20, -50], arm: [80, 150], off: [70, 150], blade: 190, lift: 4, wind: 1 }), { ...glare, spin: 350 }, { hold: { ...veiled, lean: 28, front: [72, -34], back: [-14, -92], nod: 26 }, ease: 'snap' })],
      // One face after another, off with a flick
      shoot: [blow(guard, p({ lean: 10, shift: -6, front: [48, -10], back: [-34, -54], arm: [20, 40], off: [54, 160], blade: 30, spin: -50, nod: 16, wind: 0.2 }), p({ lean: 6, shift: 8, front: [56, 0], back: [-44, -54], arm: [-70, -60], off: [94, 92], blade: -80, spin: 20, nod: -12, wind: 1 }), p({ lean: -8, shift: 9, front: [52, 2], back: [-42, -48], arm: [-84, -90], off: [124, 140], blade: -100, spin: 40, nod: -20, wind: 0.8 }), { ease: 'snap' })],
      wisp: [blow(guard, veiled, p({ lean: -20, front: [44, 6], back: [-34, -40], arm: [112, 134], off: [-108, -130], blade: 150, nod: -34, lift: 6, wind: 1 }), p({ lean: -16, front: [44, 4], back: [-34, -42], arm: [106, 124], off: [-102, -120], blade: 140, nod: -26, lift: 3, wind: 0.8 }), { ease: 'over' })],
      wave: [blow(guard, p({ lean: -14, shift: -5, front: [118, 30], back: [-6, -8], arm: [120, 180], off: [-100, -50], blade: 214, nod: -10, wind: 0.2 }), { ...guard, lean: 18, shift: 8, front: [66, -4], back: [-48, -64], nod: 16, wind: 0.8 }, { ...glare, lean: 16 }, { ease: 'in' })],
      // Claps above the head
      sigil: [blow(guard, p({ lean: 6, front: [40, -16], back: [-26, -50], arm: [100, 100], off: [-100, -100], blade: 120, nod: 12, wind: 0.3 }), p({ lean: -10, front: [30, 0], back: [-26, -34], arm: [156, 190], off: [150, 188], blade: 200, nod: -22, lift: 6, wind: 0.8 }), p({ lean: 4, front: [36, -8], back: [-28, -44], arm: [60, 150], off: [54, 146], blade: 180, nod: 10, wind: 0.5 }), { ease: 'snap' })],
    },
    roar: p({ lean: -22, front: [60, 4], back: [-46, -46], arm: [124, 176], off: [-110, -60], blade: 210, nod: -30, lift: 5, wind: 1 }),
  }
}

// More wall than man. Nothing he does is quick, and nothing stops it
const gate = (): Style => {
  const guard = p({ lean: 14, front: [38, -8], back: [-34, -36], arm: [52, 100], off: [-34, 14], blade: 116, nod: -2 })
  const above = p({ lean: -22, shift: -5, front: [46, 8], back: [-40, -52], arm: [156, 178], both: 1, blade: 196, nod: -10, wind: 0.2 })
  const planted = p({ lean: 26, shift: 6, front: [80, -12], back: [-34, -86], arm: [58, 48], both: 0.9, blade: 38, nod: 8, wind: 0.6 })
  return {
    guard, lasts: 6,
    idle: [[0, guard], [0.3, { ...guard, lean: 6, shift: -2, front: [32, -4], back: [-30, -30], arm: [58, 108], off: [-44, 4], nod: -12 }], [0.55, { ...guard, lean: 20, front: [46, -14], back: [-38, -46], nod: 6 }], [0.72, { ...guard, lean: 18, arm: [70, 124], blade: 140, spin: 10 }], [0.8, { ...guard, lean: 22, arm: [50, 96], blade: 108, nod: 8 }, 'in'], [1, guard]],
    walk: (k) => {
      const legs = gait(k)
      const [rock, stamp] = [wave(k), Math.abs(wave(k))]
      return { ...guard, front: [legs.front[0] * 0.9, legs.front[1]], back: [legs.back[0] * 0.9, legs.back[1]], lift: legs.lift * 1.6, lean: 20 + 7 * stamp, shift: 6 * rock, spin: 20 * rock, arm: [50 - 8 * rock, 96 - 10 * rock], off: [-20 + 40 * rock, 20 + 40 * rock], blade: 116 - 8 * rock, nod: -6 + 10 * stamp, wind: 0.2 }
    },
    acts: {
      cut: [
        blow(guard, above, p({ lean: 44, shift: 14, front: [80, -4], back: [-52, -78], arm: [68, 60], both: 1, blade: 76, nod: -18, wind: 1 }), p({ lean: 58, shift: 16, front: [90, -10], back: [-54, -90], arm: [46, 32], both: 1, blade: 48, nod: -24, wind: 0.8 }), { ease: 'in' }),
        // Swung open like the gate it is
        blow(guard, p({ lean: 16, shift: -8, front: [48, -6], back: [-38, -52], arm: [74, 84], both: 1, blade: 90, spin: -170, wind: 0.2 }), p({ lean: 8, shift: 9, front: [62, 0], back: [-46, -54], arm: [86, 90], both: 1, blade: 92, spin: 0, nod: -8, wind: 1 }), p({ lean: 22, shift: 13, front: [62, -2], back: [-48, -62], arm: [80, 80], both: 1, blade: 82, spin: 110, wind: 0.8 })),
      ],
      // Beats his fists into the sky until it falls down
      rain: [blow(guard, p({ lean: 34, shift: -2, front: [72, -20], back: [-30, -82], arm: [40, 40], both: 0.6, blade: 60, nod: 10, wind: 0.1 }), { ...above, lean: -16, lift: 6, nod: -28 }, { ...above, lean: -26, nod: -38, arm: [164, 182] }, { ease: 'over' })],
      // A step that the whole field feels
      wave: [blow(guard, p({ lean: -20, shift: -7, front: [112, 36], back: [-10, -10], arm: [70, 116], off: [-90, -120], blade: 126, nod: 8, wind: 0.2 }), p({ lean: 30, shift: 12, front: [62, -4], back: [-48, -70], arm: [50, 80], off: [40, 60], blade: 100, nod: -8, wind: 0.9 }), p({ lean: 40, shift: 12, front: [82, -14], back: [-48, -88], arm: [44, 70], off: [30, 40], blade: 94, nod: -14, wind: 0.6 }), { ease: 'in' })],
      // Plants the gate, and puts his shoulder to it
      tide: [blow(guard, { ...above, lift: 6 }, blend(above, planted, 0.8), planted, { ease: 'in' })],
    },
    roar: p({ lean: -28, front: [50, 6], back: [-46, -50], arm: [110, 140], off: [-108, -144], blade: 150, nod: -40, lift: 2, wind: 0.9 }),
  }
}

const styles: Partial<Record<string, Style>> = { lantern: lantern(), reed: reed(), bell: bell(), abbot: abbot(), kite: kite(), mask: mask(), gate: gate() } satisfies Record<Exclude<BossId, 'shadow'>, Style>

/** Seconds a boss's round of waiting takes. */
export const restsFor = (id: string) => styles[id]?.lasts ?? 2.2
export const bossIdle = (id: string, manner: Manner, k: number) => (styles[id] ? along(styles[id].idle, k) : idlePose(manner, k))
export const bossWalk = (id: string, manner: Manner, k: number, runs: boolean) => styles[id]?.walk(k) ?? walkPose(manner, k, runs)
export const bossRise = (id: string, manner: Manner) => riseTrack(manner, styles[id]?.roar, styles[id]?.guard)
/** A boss's own way of doing a move, or its manner's. `turn` counts its attacks, so a string of cuts keeps changing. */
export const bossAct = (id: string, manner: Manner, moves: readonly Move[], move: number, turn: number): Act => {
  const own = styles[id]?.acts[moves[move]!.kind]
  return own ? own[turn % own.length]! : actOf(manner, moves, move)
}
export const bossGuard = (id: string, manner: Manner) => styles[id]?.guard ?? idlePose(manner, 0)
