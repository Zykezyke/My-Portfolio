import type { LevelPlan, Spawn } from './levels.ts'
import type { CommonId } from './foes.ts'
import { DASH, DOWN, JUMP, LEFT, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, UP } from '../sim/types.ts'

/* What the tutorial teaches, in order, and what waits at its end. sim/coach.ts plays it. In the texts, `[slash]`
   stands for whatever that action is set to: its key, or its button on a touch screen. */

/** How often something has to be done before the tutorial moves on. */
export const GOAL = 5

/** What the player is shown before it is their turn. */
export type Scene =
  | 'look' // Nothing but the field
  | 'sprint' // The fighter sprints across
  | 'leap' // The fighter jumps, and time stops at the top
  | 'near' // Whoever is there comes close
  | 'strike' // An enemy is about to land an attack
  | 'fill' // The special gauge fills up

export interface Lesson {
  id: 'move' | 'sprint' | 'jump' | 'double' | 'slash' | 'launch' | 'slam' | 'charge' | 'dash' | 'block' | 'parry' | 'primary' | 'secondary' | 'special'
  title: string
  scene: Scene
  /** Ticks before an attack lands at which time stops. */
  early?: number
  /** The buttons that start time again: all of them together, or any one. */
  press: number
  any?: true
  /** Said while time stands still, and while the player practices. */
  ask: string
  hint: string
  /** Enemies on the field, and whether they attack. */
  foes: number
  fierce?: true
}

export const lessons: readonly Lesson[] = [
  { id: 'move', title: 'Walk', scene: 'look', press: LEFT | RIGHT, any: true, ask: 'Hold [left] or [right] to walk.', hint: 'Walk around with [left] and [right].', foes: 0 },
  { id: 'sprint', title: 'Sprint', scene: 'sprint', press: LEFT | RIGHT, any: true, ask: 'Tap [left] or [right] twice, and hold the second tap.', hint: 'Tap [left] or [right] twice, and hold the second tap.', foes: 0 },
  { id: 'jump', title: 'Jump', scene: 'look', press: JUMP, ask: 'Press [jump] to jump.', hint: 'Jump with [jump]. Hold it to go higher.', foes: 0 },
  { id: 'double', title: 'Double jump', scene: 'leap', press: JUMP, ask: 'You are in the air. Press [jump] again.', hint: 'Jump, then press [jump] once more in the air.', foes: 0 },
  { id: 'slash', title: 'Slash', scene: 'near', press: SLASH, ask: 'It is close enough. Press [slash] to cut.', hint: 'Hit it with [slash]. Every third cut in a row hits hardest.', foes: 1 },
  { id: 'launch', title: 'Rising slash', scene: 'near', press: UP | SLASH, ask: 'Hold [up] and press [slash] to leap up cutting.', hint: 'Hold [up] and press [slash], from the ground or in the air.', foes: 1 },
  { id: 'slam', title: 'Slam', scene: 'leap', press: DOWN, ask: 'From up here, press [down] to slam into the ground.', hint: 'Jump, then press [down] in the air. The higher you are, the harder it hits.', foes: 1 },
  { id: 'charge', title: 'Charged attack', scene: 'near', press: SLASH, ask: 'Hold [slash] until your charge is full, then let go.', hint: 'Hold [slash] until your charge is full, then let go.', foes: 1 },
  { id: 'dash', title: 'Dash', scene: 'strike', early: 9, press: DASH, ask: 'An attack is about to land. Press [dash]: nothing can hit you while you dash.', hint: 'Wait for the red to fill, then dash through the attack with [dash].', foes: 1, fierce: true },
  { id: 'block', title: 'Block', scene: 'strike', early: 24, press: PARRY, ask: 'Hold [parry] to block. It takes most of the force out of an attack from the front.', hint: 'Face the attack, and hold [parry] until it lands.', foes: 1, fierce: true },
  { id: 'parry', title: 'Parry', scene: 'strike', early: 8, press: PARRY, ask: 'Now, just before it lands: press [parry].', hint: 'Press [parry] just as the red is full. The attack does nothing, and the attacker is stunned.', foes: 1, fierce: true },
  { id: 'primary', title: 'Inkstream', scene: 'near', press: PRIMARY, ask: 'Your first technique cuts through everyone in its path. Press [primary].', hint: 'Turn towards them, and use [primary].', foes: 3 },
  { id: 'secondary', title: 'Scarlet Maw', scene: 'strike', early: 12, press: SECONDARY, ask: 'Your second technique swallows attacks and throws them back. Press [secondary].', hint: 'Use [secondary] just before an attack lands, so that it has something to swallow.', foes: 2, fierce: true },
  { id: 'special', title: 'Threefold Veil', scene: 'fill', press: SPECIAL, ask: 'Landing hits and parrying fill the gauge under your health. It is full: press [special].', hint: 'Hit them until the gauge is full, then use [special].', foes: 3 },
]

/** Ticks a cooldown lasts at most during the lessons, and how much faster than usual a charge gathers. */
export const COOLS = 24
export const GATHERS = 2
/** Special gauge that each hit gives there. */
export const GAUGE = 20

const crowd = (...ids: CommonId[]): Spawn[] => ids.map((id) => ({ id, traits: [] }))
/** The crowd at the end. Each part comes in before the last one is gone. */
export const crowds: readonly Spawn[][] = [
  crowd('blade', 'blade', 'runner', 'blade', 'blade', 'bow', 'blade', 'blade'),
  crowd('spear', 'blade', 'blade', 'runner', 'blade', 'shield', 'bow', 'blade', 'spear'),
  crowd('blade', 'shield', 'runner', 'spear', 'blade', 'bow', 'runner', 'blade', 'brute'),
]
export const crowdSize = crowds.flat().length

/** What the boss has of its usual health and strength, and how often it calls for protection. Its strength makes up for how tough Enten is. */
export const TAMED = { hp: 0.75, strength: 1.1, seals: 1 } as const

export const lessonPlan: LevelPlan = { level: 1, kind: 'normal', boss: null, scene: 0, mood: 'day', wide: 1560, stretches: [{ waves: [], ledges: [], gifts: [] }] }
export const bossPlan: LevelPlan = {
  level: 1, kind: 'boss', boss: 'lantern', scene: 5, mood: 'dusk', wide: 1560,
  stretches: [{ waves: [[]], ledges: [{ x: 281, y: 102, w: 230 }, { x: 780, y: 208, w: 250 }, { x: 1279, y: 102, w: 230 }], gifts: [{ x: 780, y: 208, kind: 'heal' }] }],
}
