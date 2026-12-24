import type { Blade } from '../../../content/sections.ts'
import type { Kit } from '../rules/blades.ts'
import type { StatCounts, Stats, TechniqueCardId } from '../rules/cards.ts'
import type { BossId, FoeId, FoeType, Move, Trait } from '../rules/foes.ts'
import type { LevelPlan } from '../rules/levels.ts'
import type { RealmId } from '../rules/realms.ts'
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
/** Every button at once. */
export const ALL_BUTTONS = 511

export type Facing = 1 | -1

export interface Body {
  x: number
  y: number
  vx: number
  vy: number
  face: Facing
}

export type PlayerState = 'free' | 'slash' | 'air' | 'plunge' | 'cast' | 'dash' | 'block' | 'hurt' | 'dead'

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

export type FoeState = 'arrive' | 'walk' | 'windup' | 'strike' | 'recover' | 'flinch' | 'dead'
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
  /** Ground it holds instead of following the player: a ledge. */
  perch: number | null
  status: Record<Status, number>
}

export type ShotKind = 'fish' | 'shoal' | 'wave' | 'return' | 'dragonfly' | 'segment' | 'flood' | 'spike' | 'arrow' | 'lantern' | 'drop' | 'quake'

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
}

export type ZoneKind = 'kodoku' | 'pool' | 'smoke' | 'lily' | 'bed' | 'snare'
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
}

export type Burst = 'bolt' | 'ice' | 'crow' | 'eyes' | 'cloak' | 'aka' | 'lily' | 'smoke' | 'haze' | 'dance' | 'call' | 'steam' | 'thorn' | 'plunge' | 'land' | 'cinder' | 'spark' | 'flames' | 'mukade' | 'kodoku' | 'sap' | 'parry' | 'erupt' | 'pool' | 'wither' | 'night' | 'shoal' | 'shatter' | 'feathers' | 'mimosa' | 'boost' | 'ashes'

export type GameEvent =
  | { type: 'slash'; step: number; x: number; y: number; face: Facing; reach: number }
  | { type: 'hit'; x: number; y: number; amount: number; strong: boolean; key: number }
  | { type: 'hurt'; x: number; y: number; amount: number }
  | { type: 'ward' | 'block' | 'beaten' | 'arrive' | 'blink' | 'warn' | 'heal' | 'jump' | 'dash'; x: number; y: number; key?: number; big?: boolean }
  | { type: 'cast' | 'realm'; slot: number; x: number; y: number }
  | { type: 'burst'; kind: Burst; x: number; y: number; face: Facing; r: number; toX?: number; toY?: number }

/** What carries over from level to level. Saved between levels, so a run can be continued. */
export interface Run {
  v: 1
  blade: Blade
  seed: number
  rng: Rng
  level: number
  hp: number
  gauge: number
  stats: StatCounts
  techniques: TechniqueCardId[]
  /** Played with the blade The Forge gave, so it started with that blade's gift. */
  forged: boolean
  realms: RealmId[]
  score: number
  beaten: number
  bestCombo: number
  ticks: number
}

export type Phase = 'fight' | 'open' | 'clear' | 'won' | 'over'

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
  combo: number
  comboT: number
  tookDamage: boolean
}
