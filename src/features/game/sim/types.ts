import type { Blade } from '../../../content/sections.ts'
import type { Kit } from '../rules/blades.ts'
import type { Card, CardStacks, ExtraId, StatCounts, Stats, TechniqueCardId } from '../rules/cards.ts'
import type { DrawStyle } from '../rules/charge.ts'
import type { Difficulty } from '../rules/difficulty.ts'
import type { BossId, FoeId, FoeType, Move, Trait } from '../rules/foes.ts'
import type { LevelPlan } from '../rules/levels.ts'
import type { Evo, Slash } from '../rules/pool.ts'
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
/** Held to aim slashes and flying techniques. Down also crouches, slides, and drops through a ledge. */
export const UP = 512
export const DOWN = 1024
/** Every button at once. */
export const ALL_BUTTONS = 2047

export type Facing = 1 | -1
/** Which way a slash goes: ahead, up, down, or low along the ground. */
export type Aim = 'side' | 'up' | 'down' | 'low'

interface Body {
  x: number
  y: number
  vx: number
  vy: number
  face: Facing
}

/** How far one of Magatsumi's techniques has evolved. */
export type Stage = Evo

type PlayerState = 'free' | 'slash' | 'air' | 'up' | 'sweep' | 'crouch' | 'slide' | 'plunge' | 'cast' | 'dash' | 'charge' | 'draw' | 'block' | 'sever' | 'hurt' | 'dead'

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
  /** Whether a rising slash threw the player up, which letting go of jump doesn't cut short. One for each time off the ground. */
  risen: boolean
  /** Ticks of running at full speed, which a slide needs. */
  ran: number
  /** Ticks left of falling through ledges. */
  drop: number
  /** Where a slam began, since a longer fall hits harder. */
  above: number
  /** The next slash of the combo, and the ticks left to carry on with it. */
  follow: number
  followT: number
  /** The next slash of the combo in the air, which starts over on the ground. */
  aerial: number
  /** What hits on enemies in the air have added to the combo beyond whole ones. */
  spare: number
  /** Which way the player sprints, or 0. */
  sprint: Facing | 0
  /** Ticks left of being dragged, and which way. */
  dragged: number
  /** Ticks left of the strength after a high level special. */
  zeal: number
  /** Slashes and hits counted for the small effects of stacked cards. */
  counted: number
  /** Ticks since leaving the ground by walking, for late jumps. */
  coyote: number
  /** Ticks left of: Aka's guard, Nishiki's cloak, Suzaku's flames. */
  guard: number
  /** What Aka has swallowed, together for each attacker. */
  fed: { by: Origin; damage: number }[]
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
  /** Parries in a row, and ticks left of the strength they give. */
  poise: number
  poiseT: number
  /** Koyoi's: ticks left of hitting as hard as with no health left. */
  borrowed: number
  /** Koyoi: ticks for which a dash still slips through whatever comes. */
  flit: number
  /** Whether Iron Will has been used up this level. */
  will: boolean
  /** True Realms. Ticks left of: an imbued sword, the centipede's coil, the flock, the owl's hush, the dance, the extra rounds. */
  imbue: number
  coil: number
  /** Hits taken on its shell since it wrapped around the player. */
  grudge: number
  flock: number
  hush: number
  /** Ticks the ground stays frozen, from Awakened Frostlock. */
  glaze: number
  /** Scattered Feathers: where they are, ticks until they come back by themselves, and how many have hit someone on the way back so far, out of how many. */
  plumes: Plume[]
  plumesT: number
  flown: { hit: number; of: number }
  /** How many of Awakened Plumeshift's strikes have hit. */
  swooped: number
  /** What the last use of each technique is known by, so that its later hits on the same enemy can do less. */
  volleys: [number, number, number]
  /** The run's damage when Awakened Threefold Veil was put on. */
  veil: number
  dance: number
  rounds: number
  /** Ticks left of the rain. */
  rain: number
  /** Variants. Ticks left of: the frost, the night in which only the player moves, the
      poison, the mask, the shared cup. */
  rime: number
  night: number
  /** Ticks until the centipede bursts out once more. */
  burst: number
  venom: number
  mask: number
  share: number
  /** Divine Protection: attacks kept, ticks left of the boost they gave, and how many times stronger it makes the player. */
  stored: number
  boost: number
  might: number
  /** Health the black fire has yet to grow back. */
  mending: number
  /** Enemies beaten while it burns, which lower its price. */
  spared: number
  /** The blade's passive: slashes that still send a goldfish. */
  wake: number
  /** Tobimune: the feathers of its wings, hits towards the next one, and how many the last charged attack took. */
  quills: number
  plucks: number
  spent: number
  /** Magatsumi: ticks until the garden can be opened or closed again, the stage of the centipede at work, and whether the
      final form has brought the player back this level. */
  gardenRest: number
  tier: Stage
  reborn: boolean
  /** Ticks until something other than the parry button can count as a parry again. */
  countered: number
  /** Hundredths of a tick saved up by slashes that aren't exactly as fast as time passes. */
  beat: number
  /** The charged attack: ticks gathered, how much of it was full when it was let go, the way left to go, and where it set out. */
  charge: number
  force: number
  travel: number
  outX: number
  outY: number
  /** Which way it goes, as a direction one unit long: ahead, or straight at whoever it has locked onto, and who that is. */
  aimX: number
  aimY: number
  lock: number | null
  /** A flurry's dash: the way left to go, and the tick after it on which the cuts begin. */
  lunge: number
  began: number
  /** Whether the fire can still bring the player back. */
  ashes: boolean
  /** Ticks until another slash upwards can throw anyone up, and left of hanging in the air after a blow there. */
  rising: number
  hang: number
  /** Blows on enemies in the air that have made the player stronger, ticks left of that, and whether it still has a quick charge to give. */
  elan: number
  elanT: number
  quick: 'no' | 'ready' | 'used'
}

/** A thrown feather: ticks left of its flight out, or whether it is still on its way back, ticks until it sets off for that, whom it has cut on this way, and whether it has hurt anyone on the way back. */
interface Plume {
  key: number
  x: number
  y: number
  vx: number
  vy: number
  left: number
  wait: number
  back: boolean
  struck: number[]
  hit: boolean
}

type FoeState = 'arrive' | 'intro' | 'rise' | 'walk' | 'windup' | 'strike' | 'recover' | 'flinch' | 'aloft' | 'land' | 'dead'
export const statuses = ['frozen', 'slowed', 'burning', 'soaked', 'drenched', 'drunk', 'marked', 'cracked', 'charred', 'blinded', 'zapped', 'stunned'] as const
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
  /** Which way a drunk one has picked to attack, or 0 for the player's. */
  stray: Facing | 0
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
  /** Ticks the player has been out of its reach above or below, and left of falling through ledges. */
  climb: number
  drop: number
  /** How fast it crosses while jumping after the player. */
  leaps: number
  /** Ticks until its ice can break from lightning again. */
  settles: number
  /** How well it holds its ground, from being hit again and again. */
  brace: number
  /** In the air: the blows that have kept it up, and the use of each technique that last did, since each only does once. */
  juggled: number
  lifted: [number, number, number]
  /** Ticks left of hanging in the air after a blow there. */
  hung: number
  /** Rare enemies: ticks after coming down until they can be thrown up again. */
  planted: number
  /** The attacks that have hit it lately, once for every hit. */
  worn: number[]
  /** What burning does each time. */
  heat: number
  /** Bosses: how far beside the player it believes them to be while it is blinded. */
  astray: number
  /** White Requiem's lilies on it: ticks until they have burst and may take root again, and how hard they burst. */
  lilies: number
  sown: number
  /** Petals stuck in it, ticks left of that, and ticks until they burst once something has set them off. */
  petals: number
  petalsT: number
  fuse: number
  /** The Peerless One: ticks until he cuts through everything, or 0 while he can't. */
  doom: number
  /** The health he had when he began to count, since whatever he loses until he cuts makes that weaker. */
  braced: number
  /** Whether his next cut is the one that opens his last phase. */
  opening: boolean
  /** Bosses: whether what kept it from being hurt has just been broken, and it hasn't recovered yet. */
  open: boolean
  status: Record<Status, number>
}

type ShotKind = 'fish' | 'shoal' | 'wave' | 'return' | 'dragonfly' | 'segment' | 'crawler' | 'petal' | 'flood' | 'spike' | 'arrow' | 'lantern' | 'drop' | 'quake' | 'wisp' | 'needle' | 'barb' | 'crescent' | 'shear' | 'redwing' | 'shadow'

/** Who sent something, if anyone, and from where. */
export interface Origin {
  key: number | null
  x: number
  y: number
}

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
  /** The technique it came from, and which use of it. */
  from: Slot | null
  volley?: number
  /** An enemy's: where a parry sends it. */
  home?: Origin
  /** How far the technique had evolved. */
  stage?: Stage
  /** Ticks left of hanging frozen in the air, harmless, before it falls to pieces. */
  iced?: number
  /** The drunk enemy that let it go. It hits whoever is in the way. */
  wild?: number
  /** A petal: whom it is meant for, though it sticks in whoever is in the way. -1 once nobody is left. */
  seeks?: number
  /** How many petals fly as this one. */
  bunch?: number
  /** Where a cut that hangs in the air ends. It strikes along the whole line, once. */
  to?: { x: number; y: number }
  /** Let go by someone blinded, so it doesn't follow the player. */
  blind?: true
  /** An arrow of a boss or a rare enemy, which no blade can break. */
  grand?: true
}

type ZoneKind = 'haven' | 'tide' | 'wreath' | 'pool' | 'smoke' | 'lily' | 'bed' | 'snare' | 'garden'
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
  /** What a wreath ends in. */
  slash?: Slash
}

/** One of the copies of the player that Last Call brings along. */
export interface Clone {
  key: number
  x: number
  y: number
  face: Facing
  /** Ticks before it steps out, and left of its stay. */
  wait: number
  life: number
  /** Whether it is slashing, which slash of the combo that is, and ticks since it began. */
  cuts: boolean
  step: number
  t: number
  /** Whom it has picked. */
  foe: number | null
  /** The share of the player's damage it does. */
  share: number
}

export type GiftKind = 'heal' | 'gauge' | 'might'
/** Something worth climbing for. It waits on a ledge until the player touches it. */
interface Gift {
  key: number
  kind: GiftKind
  x: number
  y: number
  t: number
}

export type Burst = 'gift' | 'tide' | 'bolt' | 'ice' | 'crow' | 'eyes' | 'cloak' | 'aka' | 'lily' | 'smoke' | 'haze' | 'dance' | 'call' | 'steam' | 'thorn' | 'plunge' | 'land' | 'cinder' | 'spark' | 'flames' | 'blaze' | 'quill' | 'strew' | 'recall' | 'gather' | 'mukade' | 'garden' | 'wilt' | 'evolve' | 'wreath' | 'collapse' | 'reborn' | 'life' | 'zap' | 'sap' | 'parry' | 'swallow' | 'erupt' | 'pool' | 'wither' | 'night' | 'shoal' | 'shatter' | 'feathers' | 'mimosa' | 'boost' | 'ashes' | 'break' | 'seal' | 'unseal' | 'rise' | 'rally' | 'shock' | 'pull' | 'swarm' | 'harvest' | 'rend' | 'snap' | 'petals' | 'bloom' | 'union' | 'wings' | 'slash' | 'sever' | 'shadow' | 'mirror' | 'still' | 'ghost' | 'star' | 'thread' | 'jump'

export type GameEvent =
  | { type: 'slash'; step: number; aim: Aim; x: number; y: number; face: Facing; reach: number }
  /** `way` is the side it was pushed to, or 0. */
  | { type: 'hit'; x: number; y: number; amount: number; strong: boolean; key: number; way: number; slash: boolean }
  | { type: 'hurt'; x: number; y: number; amount: number }
  | { type: 'ward' | 'clang' | 'block' | 'beaten' | 'arrive' | 'blink' | 'warn' | 'strike' | 'heal' | 'jump' | 'dash' | 'sprint' | 'launch' | 'slide' | 'leap' | 'charge' | 'charged'; x: number; y: number; key?: number; big?: boolean }
  /** The charged attack is let go. `force` is how full it was, 0 to 1, and `far` how far it goes. */
  /** One cut of a flurry, counted from 0. `reach` is how far ahead it goes. */
  | { type: 'cut'; n: number; x: number; y: number; face: Facing; reach: number; aimX: number; aimY: number }
  /** An enemy is thrown up, with `n` at 0, or kept in the air by its `n`th blow. */
  | { type: 'juggle'; n: number; x: number; y: number; key: number }
  /** It comes down again after that many. */
  | { type: 'fell'; n: number; x: number; y: number; key: number }
  | { type: 'draw'; style: DrawStyle; x: number; y: number; face: Facing; force: number; far: number; aimX: number; aimY: number; quills: number }
  /** The player reached this level of their own. */
  | { type: 'grown'; grade: number; x: number; y: number }
  /** The combo reached a new rank, or was lost. */
  | { type: 'rank'; rank: number }
  | { type: 'comboLost' }
  | { type: 'cast' | 'realm'; slot: number; x: number; y: number }
  | { type: 'burst'; kind: Burst; x: number; y: number; face: Facing; r: number; toX?: number; toY?: number; step?: number }

/** What carries over from level to level. Saved between levels, so a run can be continued. */
export interface Run {
  v: 3
  blade: Blade
  difficulty: Difficulty
  seed: number
  rng: Rng
  level: number
  hp: number
  gauge: number
  /** Magatsumi's life pool, how often its garden has evolved, and whether it is open. Nothing for the other blades. */
  pool: number
  evo: Evo
  open: boolean
  /** Ticks until its final form can cut through everything again. Carried from level to level. */
  sever: number
  stats: StatCounts
  techniques: TechniqueCardId[]
  /** Copies of the held ability cards, and the one taken last. */
  stacks: CardStacks
  latest: TechniqueCardId | null
  /** The cards on offer, how often each place has been dealt again, and the cards dealt away, which can't come back to this hand. */
  hand: Card[] | null
  rerolls: number[]
  gone: Card[]
  /** Levels of the blade's three techniques, which follow the player's own. */
  skills: [number, number, number]
  /** The player's own level, the experience towards the next, and cards still to be dealt. */
  grade: number
  exp: number
  cards: number
  /** Played with the blade The Forge gave, so it started with that blade's gift. */
  forged: boolean
  /** The phase The Peerless One stands up into as soon as his fight begins. Only the playtest page sets it. */
  meets?: number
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
  clones: Clone[]
  gifts: Gift[]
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
  /** Small effects of stacked cards, and how many times each is at work. */
  extras: Partial<Record<ExtraId, number>>
  /** Which technique is behind what is happening now, or null for slashes and cards. */
  from: Slot | null
  /** How often a technique has been used. */
  casts: number
  /** The enemy whose turn it is, which is behind whatever is let go of. */
  by: number | null
  /** Whether a flag bearer stands. */
  rallied: boolean
  /** Enemies of the wave being fought. The next one comes once only a few of them are left. */
  sent: number
  tookDamage: boolean
}
