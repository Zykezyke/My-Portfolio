import type { Blade } from '../../../content/sections.ts'
import type { Kit } from '../rules/blades.ts'
import type { CardLevels, ExtraId, StatCounts, Stats, TechniqueCardId } from '../rules/cards.ts'
import type { BossId, FoeId, FoeType, Move, Trait } from '../rules/foes.ts'
import type { LevelPlan } from '../rules/levels.ts'
import type { RealmId, Slot } from '../rules/realms.ts'
import type { Rng } from '../rules/rng.ts'

/* The fight, without any drawing. It moves in fixed steps of 1/60 second and uses only the
   buttons held and its own seeded random numbers, so the same run always plays out the same.
   x runs right, y is height above the ground. */

/** Buttons held, one bit each. */
export const LEFT = 1
export const RIGHT = 2
export const JUMP = 4
export const SLASH = 8
export const PRIMARY = 16
export const SECONDARY = 32
export const SPECIAL = 64
export const DASH = 128
export const PARRY = 256
/** Held to aim slashes and flying techniques up, or down in the air. */
export const UP = 512
export const DOWN = 1024
/** Every button at once. */
export const ALL_BUTTONS = 2047

export type Facing = 1 | -1
/** Which way a slash goes: ahead, up, down, or low along the ground. */
export type Aim = 'side' | 'up' | 'down' | 'low'

export interface Body {
  x: number
  y: number
  vx: number
  vy: number
  face: Facing
}

export type PlayerState = 'free' | 'slash' | 'air' | 'up' | 'down' | 'sweep' | 'plunge' | 'cast' | 'dash' | 'block' | 'hurt' | 'dead'

export interface Player extends Body {
  gauge: number
  state: PlayerState
  /** Ticks in this state. */
  t: number
  /** Which slash of the combo, or which ability. */
  step: number
  /** Foes already hit by the current swing. */
  struck: number[]
  cooldowns: [number, number]
  /** Ticks for which nothing can hurt the player. */
  safe: number
  dashes: number
  dashRest: number
  airJumps: number
  /** Whether a downward slash threw the player up, which letting go of jump doesn't cut short. */
  bounced: boolean
  /** Which way the player sprints, or 0. */
  sprint: Facing | 0
  /** Ticks left of being dragged, and which way. */
  dragged: number
  /** Ticks left of the strength after a trained special. */
  zeal: number
  /** Slashes and hits counted for the small effects of trained cards. */
  counted: number
  /** Ticks since leaving the ground by walking, for late jumps. */
  coyote: number
  /** Ticks left of: Aka's guard, Nishiki's cloak, Suzaku's flames. */
  guard: number
  absorbed: number
  cloak: number
  /** Ticks left of Mimosa's pollen. */
  pollen: number
  flames: number
  slowed: number
  /** Primary to repeat for the Echo card. */
  echo: number
  sparks: number
  /** Ticks until a new press can parry again, and left of the stronger slashes after one. */
  parryRest: number
  riposte: number
  /** Whether Iron Will has been used up this level. */
  will: boolean
  /** True Realms. Ticks left of: an imbued sword, the centipede's coil, the flock, the owl's hush, the dance, the extra rounds. */
  imbue: number
  coil: number
  flock: number
  hush: number
  dance: number
  rounds: number
  /** Ticks left of the rain. */
  rain: number
  /** Variants. Ticks left of: the frost, the crows gathering, the night in which only the player moves, the
      centipede underground, the poison, the mask, the shared cup. */
  rime: number
  crows: number
  night: number
  burrow: number
  venom: number
  mask: number
  share: number
  /** Which foes this cast of Deep Shoal has hit, once for every burst. */
  shoal: number[]
  /** Divine Protection: attacks kept, ticks left of the boost they gave, and how many times stronger it makes the player. */
  stored: number
  boost: number
  might: number
  /** Health the black fire has yet to grow back. */
  mending: number
  /** The blade's passive: slashes that still send a goldfish, ticks left of the wind behind a dash, enemies beaten this level. */
  wake: number
  wind: number
  survived: number
  /** Whether the fire can still bring the player back. */
  ashes: boolean
}

export type FoeState = 'arrive' | 'intro' | 'rise' | 'walk' | 'windup' | 'strike' | 'recover' | 'flinch' | 'dead'
export const statuses = ['frozen', 'slowed', 'burning', 'soaked', 'drunk', 'marked', 'blinded', 'stunned'] as const
export type Status = (typeof statuses)[number]

export interface Foe extends Body {
  key: number
  id: FoeId | BossId
  boss: boolean
  type: FoeType
  moves: readonly Move[]
  hp: number
  maxHp: number
  strength: number
  traits: readonly Trait[]
  /** Hits a warded foe still shrugs off. */
  ward: number
  state: FoeState
  t: number
  move: number
  rest: number
  /** Damage since it last flinched. */
  shaken: number
  struck: boolean
  /** Slashes its shield still stops. */
  shield: number
  /** The boss that can't be hurt while this one stands. */
  seals: number | null
  /** Bosses: which phase they are in, how many of its seals have been used, the moves left of the string they
      are playing, the strings yet to come, and the last one. */
  phase: number
  sealed: number
  line: number[]
  bag: number[]
  last: number
  /** Ground it holds instead of following the player: a ledge. */
  perch: number | null
  status: Record<Status, number>
}

export type ShotKind = 'fish' | 'shoal' | 'wave' | 'return' | 'dragonfly' | 'segment' | 'flood' | 'spike' | 'arrow' | 'lantern' | 'drop' | 'quake' | 'wisp' | 'needle' | 'barb' | 'crescent'

export interface Shot {
  key: number
  kind: ShotKind
  mine: boolean
  x: number
  y: number
  vx: number
  vy: number
  /** Half its width and height. */
  w: number
  h: number
  gravity: number
  damage: number
  life: number
  /** Ticks before it moves. Shown as a mark on the ground until then. */
  wait: number
  pierce: boolean
  struck: number[]
  /** The technique it came from. */
  from: Slot | null
}

export type ZoneKind = 'kodoku' | 'pool' | 'smoke' | 'lily' | 'bed' | 'snare' | 'garden'
export interface Zone {
  key: number
  kind: ZoneKind
  x: number
  y: number
  /** Half its width, and its height. */
  w: number
  h: number
  life: number
  t: number
  damage: number
  from: Slot | null
}

export type Burst = 'bolt' | 'ice' | 'crow' | 'eyes' | 'cloak' | 'aka' | 'lily' | 'smoke' | 'haze' | 'dance' | 'call' | 'steam' | 'thorn' | 'plunge' | 'land' | 'cinder' | 'spark' | 'flames' | 'mukade' | 'kodoku' | 'sap' | 'parry' | 'erupt' | 'pool' | 'wither' | 'night' | 'shoal' | 'shatter' | 'feathers' | 'mimosa' | 'boost' | 'ashes' | 'break' | 'seal' | 'unseal' | 'rise' | 'rally' | 'shock' | 'pull' | 'swarm' | 'harvest'

export type GameEvent =
  | { type: 'slash'; step: number; aim: Aim; x: number; y: number; face: Facing; reach: number }
  | { type: 'hit'; x: number; y: number; amount: number; strong: boolean; key: number }
  | { type: 'hurt'; x: number; y: number; amount: number }
  | { type: 'ward' | 'clang' | 'block' | 'beaten' | 'arrive' | 'blink' | 'warn' | 'strike' | 'heal' | 'jump' | 'dash' | 'sprint' | 'pogo'; x: number; y: number; key?: number; big?: boolean }
  /** The player reached this level of their own. */
  | { type: 'grown'; grade: number; x: number; y: number }
  /** The combo reached a new rank, or was lost. */
  | { type: 'rank'; rank: number }
  | { type: 'comboLost' }
  | { type: 'cast' | 'realm'; slot: number; x: number; y: number }
  | { type: 'burst'; kind: Burst; x: number; y: number; face: Facing; r: number; toX?: number; toY?: number }

/** What carries over from level to level. Saved between levels, so a run can be continued. */
export interface Run {
  v: 2
  blade: Blade
  seed: number
  rng: Rng
  level: number
  hp: number
  gauge: number
  stats: StatCounts
  techniques: TechniqueCardId[]
  /** How far the held cards have been trained. */
  trained: CardLevels
  /** Levels of the blade's three techniques. */
  skills: [number, number, number]
  /** The player's own level, the experience towards the next, points to train with, and cards still to be dealt. */
  grade: number
  exp: number
  points: number
  cards: number
  /** Played with the blade The Forge gave, so it started with that blade's gift. */
  forged: boolean
  realms: RealmId[]
  score: number
  beaten: number
  bosses: number
  /** All the damage done to enemies. */
  damage: number
  /** Carried from level to level. */
  combo: number
  bestCombo: number
  ticks: number
}

export type Phase = 'intro' | 'fight' | 'open' | 'clear' | 'won' | 'over'

export interface World {
  run: Run
  kit: Kit
  stats: Stats
  plan: LevelPlan
  phase: Phase
  /** Ticks in this phase. */
  phaseT: number
  tick: number
  /** Ticks for which everything holds still after a heavy hit. */
  hold: number
  stretch: number
  wave: number
  player: Player
  foes: Foe[]
  shots: Shot[]
  zones: Zone[]
  events: GameEvent[]
  nextKey: number
  held: number
  /** Ticks since each action was pressed, for early presses. */
  pressed: Record<number, number>
  /** The last direction tapped, and on which tick. */
  tapped: { button: number; at: number }
  combo: number
  comboT: number
  /** Hits taken since the combo began. */
  slips: number
  /** Small effects of trained cards, and how many times each is at work. */
  extras: Partial<Record<ExtraId, number>>
  /** Which technique is behind what is happening now, or null for slashes and cards. */
  from: Slot | null
  /** Whether a flag bearer stands. */
  rallied: boolean
  /** Enemies of the wave being fought. The next one comes once only a few of them are left. */
  sent: number
  tookDamage: boolean
}
