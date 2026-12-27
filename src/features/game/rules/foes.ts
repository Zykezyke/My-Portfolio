import { SHEATHING } from './sheathing.ts'
/* Enemies and bosses as data. sim/foes.ts plays the moves; view/looks.ts draws them.
   All are original to this game. Times are in ticks, 60 a second. */

/** Ordinary enemies, in the order they are met. */
export type CommonId = 'blade' | 'bow' | 'runner' | 'spear' | 'shield' | 'seeker' | 'banner' | 'mage' | 'brute'
/** Rare ones with an ability nobody else has. */
export type EliteId = 'ronin' | 'puller' | 'mirror' | 'drummer'
/** Things and helpers that come with others. The first four stand still. */
export type HelperId = 'post' | 'gong' | 'pillar' | 'thorn' | 'puppet' | 'acolyte' | 'double' | 'shade'
export type FoeId = CommonId | EliteId | HelperId
export type BossId = 'lantern' | 'reed' | 'bell' | 'kite' | 'abbot' | 'mask' | 'gate' | 'shadow'
/** Swift ones attack sooner. Warded ones shrug off the first hits. Cinder ones burst when beaten. */
export type Trait = 'swift' | 'warded' | 'cinder'

export type MoveKind =
  | 'cut' // Hits an area in front
  | 'rush' // Runs through, hitting on the way
  | 'leap' // Jumps to the player and shakes the ground on landing
  | 'hop' // Springs back out of reach
  | 'shoot' // Aimed shots, in a fan when there are several
  | 'wisp' // Spirits that follow the player until they are cut down
  | 'lob' // Shots thrown in an arc
  | 'rain' // Things fall on marked spots
  | 'sigil' // Marked spots around the player burst
  | 'wave' // Runs along the ground: jump over it
  | 'drum' // Several of those, both ways, to a beat
  | 'tide' // The whole ground turns deadly: climb a ledge
  | 'web' // Leaves patches on the ground that slow the player
  | 'blink' // Vanishes and appears behind the player
  | 'call' // Brings in help
  | 'cheer' // Wards everyone else against the next hit
  | 'pull' // Drags the player close
  | 'split' // Trades places with doubles of itself
  | 'stance' // Waits to be slashed, and answers it
  // The Peerless One's own
  | 'needle' // Dragonflies dart straight across, at different heights
  | 'swarm' // Bursts out in every direction
  | 'garden' // Drains the player in an area, and heals from it
  | 'gale' // Crescents as tall as the field: over the low ones, under the high ones
  | 'storm' // Needles from both sides
  | 'coil' // A centipede tightens around him and lets go in a slash each way, between the player's knees and shoulders
  | 'crimson' // A great red dragonfly, low as it leaves and high as it comes back
  | 'rift' // Cuts through everything. Only its own clock brings it
  | 'harvest' // The whole field is cut, apart from a few gaps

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
  /** Whom it brings in. */
  who?: readonly FoeId[]
  /** Follows straight on with this move of the same enemy. */
  then?: number
  /** Another of its moves that takes effect at the same moment. */
  with?: number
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
  /** Experience for beating it. */
  exp: number
  moves: readonly Move[]
  /** Slashes from the front its shield stops before it breaks. */
  shield?: number
  /** Makes everyone else stronger while it stands. */
  rallies?: true
  /** A thing rather than a fighter: it never moves. */
  still?: true
  /** Shown over the rare ones. */
  name?: string
}

const strikes = (reach: number, damage: number, windup: number, more: Partial<Move> = {}): Move => ({ kind: 'cut', windup, active: 6, recover: 24, from: 0, to: reach - 6, damage, reach, ...more })
const anywhere = { from: 0, to: 1400 }

export const foes: Record<FoeId, FoeType> = {
  blade: { hp: 34, speed: 2.3, keeps: 52, size: 0.95, poise: 0, rest: 62, points: 100, exp: 10, moves: [strikes(78, 9, 28, { active: 5 })] },
  bow: {
    hp: 26, speed: 1.9, keeps: 330, size: 0.95, poise: 0, rest: 100, points: 130, exp: 12,
    moves: [{ kind: 'shoot', windup: 42, active: 3, recover: 30, from: 110, to: 640, damage: 8, speed: 8 }],
  },
  runner: {
    hp: 38, speed: 3, keeps: 170, size: 0.95, poise: 0, rest: 50, points: 170, exp: 15,
    moves: [
      { kind: 'rush', windup: 24, active: 18, recover: 22, from: 70, to: 420, damage: 11, speed: 12.5 },
      { kind: 'hop', windup: 4, active: 18, recover: 4, from: 0, to: 90, damage: 0, then: 0 },
      strikes(82, 9, 18),
    ],
  },
  spear: { hp: 46, speed: 1.9, keeps: 120, size: 1, poise: 0, rest: 82, points: 160, exp: 14, moves: [strikes(152, 12, 36, { from: 40, recover: 30 })] },
  shield: { hp: 62, speed: 1.7, keeps: 60, size: 1.05, poise: 24, rest: 78, points: 220, exp: 20, shield: 4, moves: [strikes(88, 11, 34), { kind: 'rush', windup: 34, active: 14, recover: 34, from: 90, to: 260, damage: 12, speed: 9 }] },
  seeker: {
    hp: 32, speed: 1.9, keeps: 360, size: 0.95, poise: 0, rest: 130, points: 210, exp: 18,
    moves: [{ kind: 'wisp', windup: 46, active: 4, recover: 34, from: 100, to: 800, damage: 9, speed: 4.6, count: 1 }],
  },
  banner: {
    hp: 70, speed: 1.7, keeps: 300, size: 1.05, poise: 20, rest: 150, points: 300, exp: 26, rallies: true,
    moves: [strikes(104, 9, 34), { kind: 'cheer', windup: 44, active: 4, recover: 40, from: 100, to: 1400, damage: 0 }],
  },
  mage: {
    hp: 40, speed: 1.6, keeps: 380, size: 1, poise: 0, rest: 120, points: 260, exp: 24,
    moves: [
      { kind: 'sigil', windup: 40, active: 4, recover: 40, from: 60, to: 900, damage: 13, count: 3 },
      { kind: 'shoot', windup: 36, active: 4, recover: 34, from: 60, to: 760, damage: 9, speed: 6, count: 3 },
      { kind: 'blink', windup: 16, active: 4, recover: 20, from: 0, to: 110, damage: 0 },
    ],
  },
  brute: {
    hp: 200, speed: 1.3, keeps: 70, size: 1.35, poise: 70, rest: 90, points: 450, exp: 45,
    moves: [strikes(116, 19, 46, { recover: 44 }), { kind: 'wave', windup: 52, active: 4, recover: 46, from: 100, to: 480, damage: 15, speed: 5.5 }, { kind: 'leap', windup: 40, active: 42, recover: 44, from: 200, to: 640, damage: 17 }],
  },

  ronin: {
    name: 'The Wandering Edge', hp: 380, speed: 2.9, keeps: 110, size: 1.15, poise: 95, rest: 40, points: 1400, exp: 130,
    moves: [
      { kind: 'stance', windup: 16, active: 64, recover: 26, from: 0, to: 260, damage: 0, then: 1 },
      { kind: 'rush', windup: 10, active: 18, recover: 26, from: 60, to: 520, damage: 17, speed: 17 },
      strikes(134, 13, 24, { then: 3, recover: 14 }),
      strikes(140, 14, 14),
    ],
  },
  puller: {
    name: 'The Thread Drawer', hp: 350, speed: 2.1, keeps: 260, size: 1.15, poise: 95, rest: 48, points: 1400, exp: 130,
    moves: [
      { kind: 'pull', windup: 34, active: 6, recover: 4, from: 120, to: 560, damage: 5, reach: 580, then: 1 },
      strikes(128, 15, 22),
      { kind: 'web', windup: 30, active: 4, recover: 24, ...anywhere, damage: 0, count: 3 },
    ],
  },
  mirror: {
    name: 'The Third Reflection', hp: 330, speed: 2.8, keeps: 120, size: 1.1, poise: 80, rest: 44, points: 1400, exp: 130,
    moves: [
      { kind: 'split', windup: 28, active: 4, recover: 10, ...anywhere, damage: 0, count: 2, who: ['double'] },
      strikes(122, 13, 24),
      { kind: 'shoot', windup: 28, active: 4, recover: 22, from: 120, to: 900, damage: 9, speed: 8, count: 3 },
    ],
  },
  drummer: {
    name: 'The Thunder Drummer', hp: 430, speed: 1.6, keeps: 200, size: 1.3, poise: 120, rest: 56, points: 1400, exp: 130,
    moves: [
      { kind: 'drum', windup: 40, active: 4, recover: 90, from: 60, to: 900, damage: 13, speed: 7, count: 3 },
      strikes(136, 16, 34),
      { kind: 'cheer', windup: 36, active: 4, recover: 30, ...anywhere, damage: 0 },
    ],
  },

  post: { hp: 90, speed: 0, keeps: 0, size: 1, poise: 1e9, rest: 170, points: 150, exp: 20, still: true, moves: [{ kind: 'lob', windup: 46, active: 4, recover: 40, ...anywhere, damage: 10, count: 1 }] },
  gong: { hp: 110, speed: 0, keeps: 0, size: 1.1, poise: 1e9, rest: 150, points: 150, exp: 20, still: true, moves: [{ kind: 'drum', windup: 50, active: 4, recover: 60, ...anywhere, damage: 11, speed: 5.5, count: 1 }] },
  pillar: { hp: 170, speed: 0, keeps: 0, size: 1.3, poise: 1e9, rest: 190, points: 250, exp: 30, still: true, moves: [{ kind: 'rain', windup: 50, active: 4, recover: 50, ...anywhere, damage: 13, count: 2 }] },
  thorn: { hp: 150, speed: 0, keeps: 0, size: 1.1, poise: 1e9, rest: 170, points: 400, exp: 40, still: true, moves: [{ kind: 'sigil', windup: 40, active: 4, recover: 50, ...anywhere, damage: 14, count: 2 }] },
  puppet: { hp: 60, speed: 3, keeps: 140, size: 0.9, poise: 0, rest: 56, points: 150, exp: 16, moves: [{ kind: 'rush', windup: 26, active: 18, recover: 24, from: 60, to: 460, damage: 11, speed: 12 }] },
  acolyte: {
    hp: 90, speed: 1.6, keeps: 320, size: 1, poise: 10, rest: 110, points: 200, exp: 22,
    moves: [{ kind: 'wisp', windup: 44, active: 4, recover: 36, ...anywhere, damage: 9, speed: 4.4, count: 1 }, { kind: 'wave', windup: 40, active: 4, recover: 36, from: 60, to: 700, damage: 12, speed: 6 }],
  },
  double: { hp: 24, speed: 2.8, keeps: 110, size: 1.1, poise: 0, rest: 50, points: 40, exp: 4, moves: [strikes(118, 9, 28)] },
  shade: {
    hp: 110, speed: 2.9, keeps: 130, size: 1.15, poise: 30, rest: 54, points: 300, exp: 30,
    moves: [{ kind: 'rush', windup: 26, active: 20, recover: 26, from: 80, to: 620, damage: 13, speed: 14 }, strikes(126, 12, 24), { kind: 'needle', windup: 34, active: 4, recover: 28, from: 160, to: 1000, damage: 11, speed: 17, count: 1 }],
  },
}

export interface Phase {
  moves: readonly Move[]
  /** Strings of moves, as places in `moves`. Each string is always the same, and every one comes up before any comes back. */
  sets: readonly (readonly number[])[]
  /** Strings that join in below half of the phase's health. */
  late: readonly (readonly number[])[]
  /** At this share of the phase's health, helpers come, and nothing hurts the boss until they are gone. */
  seals: readonly { at: number; who: readonly FoeId[] }[]
  /** Health of this phase, as a share of the first. */
  hp: number
}

export interface BossType extends FoeType {
  name: string
  /** Under its name in the intro. */
  title: string
  tier: 'boss' | 'special'
  /** Those after the first are a surprise: it gets up again. */
  phases: readonly Phase[]
}

/** Moves by name, so the strings can be read. */
const phase = <T extends string>(moves: Record<T, Move>, sets: T[][], { late = [], seals = [], hp = 1 }: { late?: T[][]; seals?: Phase['seals']; hp?: number } = {}): Phase => {
  const names = Object.keys(moves)
  const places = (list: T[][]) => list.map((set) => set.map((name) => names.indexOf(name)))
  return { moves: Object.values(moves), sets: places(sets), late: places(late), seals, hp }
}
const boss = (type: Omit<BossType, 'moves' | 'tier'> & { tier?: 'special' }): BossType => ({ tier: 'boss', ...type, moves: type.phases[0]!.moves })

const far = (kind: MoveKind, windup: number, recover: number, damage: number, more: Partial<Move> = {}): Move => ({ kind, windup, active: 4, recover, ...anywhere, damage, ...more })
const rush = (damage: number, speed: number, windup: number, more: Partial<Move> = {}): Move => ({ kind: 'rush', windup, active: 24, recover: 18, from: 60, to: 1400, damage, speed, ...more })
const leap = (damage: number, windup: number, recover = 30): Move => ({ kind: 'leap', windup, active: 42, recover, ...anywhere, damage })

/** The Peerless One's last: ticks from the moment he begins it until he cuts. It lands once his sword is put away. */
export const RIFT_WINDS = 108
/** Ticks from one landing until he begins the next, for how many he holds back before it, and the share of any damage that reaches him while he doesn't fight. */
export const RIFT = { every: 2292, calm: 18, shields: 0.5 } as const
/** The share of his wind-up at which his wings start to run into his sword, and at which they are all in it. */
export const RIFT_POURS = [0.4, 0.8] as const
/** Seconds before it at which the player is warned. */
export const RIFT_OMEN = 10
/** The place of his last phase, and what his fury adds there as his health runs out, up to this: how much harder he hits, and how much sooner. His cut stays as it is. */
export const FURY = { phase: 2, damage: 0.6, haste: 0.6 } as const
/** Ticks into his last rise at which he takes the blade out of the air, and at which he cuts with it, without a pause in between. */
export const CLAIMS = { at: 66, cuts: 84 } as const
/** The share of the health that is left which it takes if nobody hurt him while he counted down, the least it ever takes, and the share of his own health that has to go for that.
    The one he opens his last phase with always takes the same. */
export const RIFT_SHARE = { most: 0.99, least: 0.25, asks: 0.2, opening: 0.5 } as const

/** Everything The Peerless One can do. Which of it he uses depends on the phase. */
const shadowMoves = {
  // His powers alone, with the blade still in its sheath
  needle: far('needle', 32, 24, 14, { speed: 18, count: 2 }),
  swarm: far('swarm', 38, 34, 15, { speed: 8.5, count: 8 }),
  snare: far('web', 26, 10, 0, { count: 3 }),
  flutter: far('sigil', 28, 30, 15, { count: 3 }),
  garden: far('garden', 40, 28, 5),
  behind: far('blink', 16, 6, 0),
  push: strikes(136, 13, 30),
  // The drawn blade fights by itself, a little further than an arm would
  float1: strikes(200, 15, 20, { recover: 8 }),
  float2: strikes(210, 16, 14, { recover: 22 }),
  thrown: rush(17, 17, 24),
  volley: far('needle', 24, 18, 15, { speed: 21, count: 3 }),
  shoal: far('swarm', 28, 26, 16, { speed: 10, count: 11 }),
  flurry: far('sigil', 20, 20, 16, { count: 5 }),
  // The blade in his hand, and a power along with every other blow
  cut1: strikes(156, 17, 16, { recover: 4 }),
  cut2: strikes(162, 17, 10, { recover: 6 }),
  heavy: strikes(180, 23, 18, { recover: 22, with: 11 }),
  charge: rush(20, 19, 16, { recover: 8, with: 12 }),
  chase: rush(20, 19, 14, { recover: 10 }),
  vanish: far('blink', 10, 2, 0),
  pierce: strikes(170, 19, 14, { recover: 12, with: 10 }),
  // Thornswarm's own, from his second phase on. New ones go last, since others name their places
  coil: far('coil', 46, 26, 20, { speed: 12, count: 1 }),
  coils: far('coil', 42, 30, 18, { speed: 13, count: 2 }),
  crimson: far('crimson', 36, 30, 18, { speed: 17, count: 2 }),
  rift: far('rift', RIFT_WINDS + SHEATHING.lands, 60, 0),
} as const
type ShadowMove = keyof typeof shadowMoves

/** One new move for each of its first five appearances on a hundredth level, and the move it follows. */
export const shadowSpecials: readonly { move: Move; after: ShadowMove }[] = [
  { move: far('gale', 40, 30, 20, { speed: 11, count: 3 }), after: 'behind' },
  { move: far('split', 24, 8, 0, { count: 2, who: ['shade'] }), after: 'snare' },
  { move: far('storm', 36, 40, 15, { speed: 16, count: 8 }), after: 'swarm' },
  { move: { kind: 'stance', windup: 12, active: 70, recover: 20, ...anywhere, damage: 0, then: Object.keys(shadowMoves).indexOf('chase') }, after: 'flutter' },
  { move: far('harvest', 60, 50, 30, { count: 3 }), after: 'garden' },
]

const shadowPhases: readonly Phase[] = [
  phase<ShadowMove>(
    shadowMoves,
    [['needle', 'needle'], ['snare', 'swarm'], ['flutter', 'needle'], ['behind', 'push', 'flutter'], ['swarm', 'behind']],
    { late: [['garden', 'needle', 'flutter']], seals: [{ at: 0.5, who: ['thorn', 'thorn'] }] },
  ),
  phase<ShadowMove>(
    shadowMoves,
    [['float1', 'float2'], ['volley', 'thrown'], ['snare', 'flurry', 'float1'], ['garden', 'shoal'], ['behind', 'float1', 'float2', 'volley'], ['thrown', 'shoal'], ['coil', 'float1'], ['crimson', 'float2']],
    { hp: 0.95, late: [['thrown', 'thrown', 'float2']], seals: [{ at: 0.55, who: ['shade', 'shade'] }] },
  ),
  phase<ShadowMove>(
    shadowMoves,
    [['cut1', 'cut2', 'heavy'], ['charge', 'vanish', 'cut1', 'pierce'], ['snare', 'chase', 'heavy'], ['garden', 'charge', 'chase'], ['vanish', 'pierce', 'vanish', 'heavy'], ['volley', 'charge', 'cut1', 'cut2'], ['coils', 'cut1', 'heavy'], ['crimson', 'chase', 'cut1']],
    { hp: 3.2, late: [['chase', 'chase', 'charge', 'heavy']], seals: [{ at: 0.4, who: ['thorn', 'shade', 'thorn'] }] },
  ),
]

export const bosses: Record<BossId, BossType> = {
  lantern: boss({
    name: 'The Lantern Keeper', title: 'No one passes in the dark',
    hp: 460, speed: 1.8, keeps: 240, size: 1.3, poise: 95, rest: 52, points: 2500, exp: 260,
    phases: [
      phase(
        {
          lob: far('lob', 36, 24, 12, { count: 3 }),
          swing: strikes(134, 15, 32),
          fan: far('shoot', 34, 24, 10, { speed: 7, count: 3 }),
          step: { kind: 'hop', windup: 4, active: 18, recover: 6, ...anywhere, damage: 0 },
          burn: far('tide', 40, 60, 16),
        },
        [['lob', 'lob'], ['swing', 'step', 'fan'], ['fan', 'lob'], ['burn', 'fan']],
        { late: [['step', 'lob', 'fan', 'lob'], ['swing', 'swing', 'burn']], seals: [{ at: 0.6, who: ['post', 'post'] }, { at: 0.25, who: ['post', 'post', 'post'] }] },
      ),
    ],
  }),
  reed: boss({
    name: 'The Reed Dancer', title: 'Bends, and does not break',
    hp: 520, speed: 3.1, keeps: 130, size: 1.15, poise: 70, rest: 40, points: 3000, exp: 300,
    phases: [
      phase(
        { dash: rush(13, 13.5, 28), cut: strikes(124, 11, 16, { recover: 14 }), behind: far('blink', 22, 6, 0), leap: leap(14, 26) },
        [['dash', 'cut'], ['behind', 'cut', 'cut'], ['leap', 'dash']],
        { late: [['dash', 'dash', 'cut']] },
      ),
      phase(
        { dash: rush(15, 16, 20, { recover: 8 }), cut: strikes(130, 13, 12, { recover: 8 }), behind: far('blink', 14, 4, 0), fan: far('shoot', 22, 14, 11, { speed: 9, count: 5 }), leap: leap(16, 20, 18) },
        [['dash', 'dash', 'dash'], ['behind', 'cut', 'cut', 'fan'], ['leap', 'cut', 'dash'], ['fan', 'behind', 'cut']],
        { hp: 0.7 },
      ),
    ],
  }),
  bell: boss({
    name: 'The Bell Warden', title: 'Every hour strikes once',
    hp: 760, speed: 1.4, keeps: 90, size: 1.5, poise: 130, rest: 54, points: 3500, exp: 340,
    phases: [
      phase(
        { wave: far('wave', 42, 26, 15, { speed: 6, count: 2 }), leap: leap(18, 32, 34), swing: strikes(140, 19, 38), toll: far('drum', 40, 60, 14, { speed: 6.5, count: 3 }), shake: far('tide', 44, 50, 17) },
        [['wave', 'leap'], ['swing', 'wave'], ['toll'], ['leap', 'leap', 'swing']],
        { late: [['leap', 'toll'], ['shake', 'leap']], seals: [{ at: 0.65, who: ['gong', 'gong'] }, { at: 0.3, who: ['gong', 'gong', 'gong'] }] },
      ),
    ],
  }),
  abbot: boss({
    name: 'The Drowned Abbot', title: 'His flock still prays',
    hp: 980, speed: 1.6, keeps: 240, size: 1.55, poise: 150, rest: 46, points: 5000, exp: 420,
    phases: [
      phase(
        { wave: far('wave', 36, 20, 16, { speed: 7, count: 1 }), rain: far('rain', 38, 26, 14, { count: 5 }), swing: strikes(154, 19, 34), spirits: far('wisp', 40, 30, 11, { speed: 4.8, count: 2 }), flood: far('wave', 32, 30, 16, { speed: 8, count: 3 }), tide: far('tide', 40, 50, 18) },
        [['wave', 'wave', 'rain'], ['swing', 'wave'], ['spirits', 'rain'], ['flood'], ['tide', 'spirits']],
        { late: [['spirits', 'flood', 'swing'], ['tide', 'rain', 'swing']], seals: [{ at: 0.7, who: ['acolyte', 'acolyte'] }, { at: 0.35, who: ['acolyte', 'acolyte', 'acolyte'] }] },
      ),
    ],
  }),
  kite: boss({
    name: 'The Kite Master', title: 'Look up',
    hp: 620, speed: 2.6, keeps: 320, size: 1.2, poise: 80, rest: 42, points: 4000, exp: 400,
    phases: [
      phase(
        { fan: far('shoot', 28, 18, 11, { speed: 8, count: 5 }), leap: leap(15, 26, 22), rain: far('rain', 36, 22, 13, { count: 5 }), step: { kind: 'hop', windup: 4, active: 18, recover: 4, ...anywhere, damage: 0 } },
        [['leap', 'fan'], ['rain', 'fan'], ['step', 'fan', 'leap']],
        { late: [['rain', 'rain', 'leap']], seals: [{ at: 0.7, who: ['puppet', 'puppet', 'puppet'] }, { at: 0.35, who: ['puppet', 'puppet', 'puppet', 'puppet'] }] },
      ),
    ],
  }),
  mask: boss({
    name: 'The Hundred-Mask Player', title: 'Which one is the face?',
    hp: 640, speed: 2.9, keeps: 150, size: 1.35, poise: 100, rest: 36, points: 6000, exp: 480,
    phases: [
      phase(
        { behind: far('blink', 20, 4, 0), cut: strikes(140, 16, 18, { recover: 12 }), fan: far('shoot', 26, 18, 12, { speed: 8, count: 5 }) },
        [['behind', 'cut', 'fan'], ['fan', 'fan'], ['cut', 'behind', 'cut']],
      ),
      phase(
        { dash: rush(17, 15, 22, { recover: 10 }), cut: strikes(144, 17, 14, { recover: 10 }), spirits: far('wisp', 30, 18, 12, { speed: 5, count: 3 }), leap: leap(18, 22, 20) },
        [['dash', 'cut', 'cut'], ['spirits', 'dash'], ['leap', 'cut'], ['dash', 'dash']],
        { hp: 0.8 },
      ),
      phase(
        { behind: far('blink', 12, 4, 0), cut: strikes(150, 19, 12, { recover: 8 }), wave: far('wave', 26, 16, 17, { speed: 8.5, count: 3 }), dash: rush(19, 17, 16, { recover: 8 }), marks: far('sigil', 26, 22, 16, { count: 4 }) },
        [['behind', 'cut', 'cut', 'cut'], ['marks', 'dash', 'cut'], ['wave', 'behind', 'cut'], ['dash', 'wave']],
        { hp: 0.6 },
      ),
    ],
  }),
  gate: boss({
    name: 'The Mountain Gate', title: 'Closed since the first winter',
    hp: 1300, speed: 1.2, keeps: 100, size: 1.8, poise: 200, rest: 48, points: 6500, exp: 520,
    phases: [
      phase(
        { swing: strikes(176, 23, 40), leap: leap(21, 34, 34), rain: far('rain', 42, 24, 16, { count: 6 }), charge: rush(22, 11.5, 40, { active: 36, recover: 44 }), wave: far('wave', 36, 30, 18, { speed: 6.5, count: 3 }), slide: far('tide', 44, 50, 20) },
        [['swing', 'rain'], ['leap', 'swing'], ['rain', 'leap'], ['wave', 'swing'], ['slide', 'rain']],
        { late: [['charge', 'wave'], ['leap', 'charge'], ['slide', 'leap']], seals: [{ at: 0.7, who: ['pillar', 'pillar'] }, { at: 0.35, who: ['pillar', 'pillar'] }] },
      ),
    ],
  }),
  // A fan's own take on the kind of swordsman Akemura Soga is. Not official.
  shadow: boss({
    name: 'The Peerless One', title: 'The garden was his', tier: 'special',
    hp: 720, speed: 3.2, keeps: 120, size: 1.3, poise: 190, rest: 30, points: 25000, exp: 1200,
    phases: shadowPhases,
  }),
}

/** The phases a boss has on this level. The Peerless One knows one more move after each of its first five hundredth levels. */
export const phasesOf = (id: BossId, level: number): readonly Phase[] => {
  const { phases } = bosses[id]
  const learned = id === 'shadow' ? Math.min(shadowSpecials.length, Math.floor(level / 100)) : 0
  if (!learned) return phases
  const names = Object.keys(shadowMoves)
  const known = shadowSpecials.slice(0, learned)
  // The newest comes twice as often on the level that brings it
  const strings = known.flatMap(({ after }, i) => {
    const own = [names.indexOf(after), names.length + i]
    return i === learned - 1 && level % 100 === 0 ? [own, [names.length + i, 0]] : [own]
  })
  return phases.map((one) => ({ ...one, moves: [...one.moves, ...known.map(({ move }) => move)], sets: [...one.sets, ...strings] }))
}
