/* Enemies and bosses as data. sim/foes.ts plays the moves; view/looks.ts draws them.
   All are original to this game. Times are in ticks, 60 a second. */

export type FoeId = 'blade' | 'bow' | 'spear' | 'brute'
export type BossId = 'lantern' | 'reed' | 'bell' | 'kite' | 'abbot' | 'mask' | 'gate' | 'shadow'
/** Swift ones attack sooner. Warded ones shrug off the first hits. Cinder ones burst when beaten. */
export type Trait = 'swift' | 'warded' | 'cinder'

export type MoveKind =
  | 'cut' // Hits an area in front
  | 'rush' // Runs through, hitting on the way
  | 'leap' // Jumps to the player and shakes the ground on landing
  | 'shoot' // Aimed shots, in a fan when there are several
  | 'lob' // Shots thrown in an arc
  | 'rain' // Things fall on marked spots
  | 'wave' // Runs along the ground: jump over it
  | 'web' // Leaves patches on the ground that slow the player
  | 'blink' // Vanishes and appears behind the player
  | 'call' // Brings in help

export interface Move {
  kind: MoveKind
  windup: number
  active: number
  recover: number
  /** Distance to the player at which it is considered. */
  from: number
  to: number
  damage: number
  /** How far it hits, for cuts, or how fast things move. */
  reach?: number
  speed?: number
  count?: number
  /** Follows straight on with this move of the same enemy. */
  then?: number
}

export interface FoeType {
  hp: number
  speed: number
  /** Distance it likes to keep from the player. */
  keeps: number
  /** Drawing scale. The body is about 90 tall and 40 wide at 1. */
  size: number
  /** Damage taken in a short time before it flinches. 0 flinches at every hit. */
  poise: number
  /** Ticks between attacks, at least. */
  rest: number
  points: number
  moves: readonly Move[]
}

export const foes: Record<FoeId, FoeType> = {
  blade: {
    hp: 34, speed: 2.1, keeps: 52, size: 0.95, poise: 0, rest: 70, points: 100,
    moves: [{ kind: 'cut', windup: 30, active: 5, recover: 26, from: 0, to: 78, damage: 8, reach: 78 }],
  },
  bow: {
    hp: 26, speed: 1.9, keeps: 330, size: 0.95, poise: 0, rest: 110, points: 130,
    moves: [{ kind: 'shoot', windup: 44, active: 3, recover: 30, from: 120, to: 640, damage: 7, speed: 7.5 }],
  },
  spear: {
    hp: 42, speed: 1.8, keeps: 120, size: 1, poise: 0, rest: 90, points: 160,
    moves: [{ kind: 'cut', windup: 38, active: 6, recover: 32, from: 40, to: 150, damage: 11, reach: 152 }],
  },
  brute: {
    hp: 190, speed: 1.2, keeps: 70, size: 1.35, poise: 70, rest: 100, points: 450,
    moves: [
      { kind: 'cut', windup: 48, active: 6, recover: 46, from: 0, to: 110, damage: 18, reach: 116 },
      { kind: 'wave', windup: 56, active: 4, recover: 50, from: 100, to: 420, damage: 14, speed: 5 },
    ],
  },
}

export interface BossType extends FoeType {
  name: string
  tier: 'mini' | 'major' | 'special'
  /** Added once health falls to half. */
  later?: readonly Move[]
}

const cut = (reach: number, damage: number, windup = 32, then?: number): Move => ({ kind: 'cut', windup, active: 6, recover: 24, from: 0, to: reach - 6, damage, reach, then })

export const bosses: Record<BossId, BossType> = {
  lantern: {
    name: 'The Lantern Keeper', tier: 'mini',
    hp: 420, speed: 1.7, keeps: 240, size: 1.3, poise: 85, rest: 58, points: 1500,
    moves: [
      { kind: 'lob', windup: 40, active: 4, recover: 34, from: 120, to: 900, damage: 11, count: 3 },
      cut(130, 13, 36),
      { kind: 'shoot', windup: 38, active: 4, recover: 30, from: 160, to: 900, damage: 9, speed: 6.5, count: 3 },
    ],
  },
  reed: {
    name: 'The Reed Dancer', tier: 'mini',
    hp: 380, speed: 3, keeps: 130, size: 1.15, poise: 60, rest: 44, points: 1500,
    moves: [
      { kind: 'rush', windup: 30, active: 22, recover: 20, from: 90, to: 700, damage: 12, speed: 13, then: 1 },
      cut(120, 10, 16),
      { kind: 'blink', windup: 24, active: 6, recover: 6, from: 200, to: 900, damage: 0, then: 1 },
    ],
  },
  bell: {
    name: 'The Bell Warden', tier: 'mini',
    hp: 520, speed: 1.3, keeps: 90, size: 1.5, poise: 120, rest: 60, points: 1500,
    moves: [
      { kind: 'wave', windup: 46, active: 5, recover: 40, from: 60, to: 900, damage: 13, speed: 5.5, count: 2 },
      { kind: 'leap', windup: 36, active: 44, recover: 40, from: 150, to: 800, damage: 16 },
      cut(136, 17, 42),
    ],
  },
  kite: {
    name: 'The Kite Master', tier: 'mini',
    hp: 360, speed: 2.5, keeps: 300, size: 1.2, poise: 60, rest: 46, points: 1500,
    moves: [
      { kind: 'shoot', windup: 32, active: 4, recover: 22, from: 100, to: 900, damage: 9, speed: 7.5, count: 5 },
      { kind: 'leap', windup: 28, active: 40, recover: 30, from: 120, to: 900, damage: 13 },
      { kind: 'rain', windup: 40, active: 4, recover: 30, from: 0, to: 900, damage: 10, count: 4 },
    ],
  },
  abbot: {
    name: 'The Drowned Abbot', tier: 'major',
    hp: 900, speed: 1.5, keeps: 220, size: 1.55, poise: 130, rest: 48, points: 5000,
    moves: [
      { kind: 'wave', windup: 40, active: 5, recover: 30, from: 80, to: 900, damage: 14, speed: 6.5, count: 1 },
      { kind: 'rain', windup: 42, active: 4, recover: 30, from: 0, to: 900, damage: 13, count: 5 },
      cut(150, 17, 38),
    ],
    later: [
      { kind: 'call', windup: 40, active: 4, recover: 40, from: 0, to: 900, damage: 0, count: 2 },
      { kind: 'wave', windup: 34, active: 5, recover: 34, from: 0, to: 900, damage: 14, speed: 7.5, count: 3 },
    ],
  },
  mask: {
    name: 'The Hundred-Mask Player', tier: 'major',
    hp: 780, speed: 2.8, keeps: 150, size: 1.35, poise: 90, rest: 38, points: 5000,
    moves: [
      { kind: 'blink', windup: 22, active: 6, recover: 4, from: 140, to: 900, damage: 0, then: 1 },
      cut(136, 14, 20, 2),
      { kind: 'shoot', windup: 28, active: 4, recover: 24, from: 0, to: 900, damage: 10, speed: 7.5, count: 5 },
    ],
    later: [
      { kind: 'call', windup: 36, active: 4, recover: 30, from: 0, to: 900, damage: 0, count: 3 },
      { kind: 'rush', windup: 26, active: 24, recover: 18, from: 80, to: 900, damage: 15, speed: 14, then: 0 },
    ],
  },
  gate: {
    name: 'The Mountain Gate', tier: 'major',
    hp: 1150, speed: 1.1, keeps: 100, size: 1.8, poise: 180, rest: 50, points: 5000,
    moves: [
      cut(170, 21, 44),
      { kind: 'leap', windup: 38, active: 46, recover: 42, from: 140, to: 900, damage: 19 },
      { kind: 'rain', windup: 46, active: 4, recover: 30, from: 0, to: 900, damage: 14, count: 6 },
    ],
    later: [
      { kind: 'rush', windup: 44, active: 34, recover: 50, from: 100, to: 900, damage: 20, speed: 11 },
      { kind: 'wave', windup: 40, active: 5, recover: 36, from: 0, to: 900, damage: 16, speed: 6, count: 3 },
    ],
  },
  // A fan's own take on the kind of swordsman Akemura Soga is. Not official.
  shadow: {
    name: 'The Nameless Shadow', tier: 'special',
    hp: 1700, speed: 3, keeps: 120, size: 1.3, poise: 170, rest: 30, points: 25000,
    moves: [
      cut(140, 15, 24, 1),
      cut(150, 15, 14, 2),
      { kind: 'rush', windup: 22, active: 24, recover: 24, from: 80, to: 900, damage: 18, speed: 16 },
      { kind: 'shoot', windup: 28, active: 4, recover: 20, from: 120, to: 900, damage: 12, speed: 8.5, count: 5 },
      { kind: 'web', windup: 32, active: 4, recover: 20, from: 0, to: 900, damage: 0, count: 3 },
    ],
    later: [
      { kind: 'wave', windup: 30, active: 5, recover: 26, from: 0, to: 900, damage: 17, speed: 8, count: 3 },
      { kind: 'rain', windup: 34, active: 4, recover: 20, from: 0, to: 900, damage: 15, count: 8 },
      { kind: 'blink', windup: 16, active: 6, recover: 4, from: 120, to: 900, damage: 0, then: 0 },
    ],
  },
}
