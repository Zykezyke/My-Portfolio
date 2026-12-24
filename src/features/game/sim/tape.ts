import type { Blade } from '../../../content/sections.ts'
import { kits } from '../rules/blades.ts'
import { HAND, MAX_TECHNIQUES } from '../rules/cards.ts'
import { isDifficulty, type Difficulty } from '../rules/difficulty.ts'
import { ALL_BUTTONS, type Run } from './types.ts'
import { createWorld, needsRoom, nextLevel, offer, reroll, startRun, step, takeCard } from './world.ts'

/* A run as the buttons that were held. Playing them again gives the same run, so the leaderboard
   works out the score itself instead of believing the one it is told. */

/** Raise this with any change to how a fight plays out. Tapes from other rules can't be posted. */
export const RULES = 10

/** An hour and a half of fighting. Replaying that takes about half a second. */
export const MAX_TICKS = 90 * 60 * 60

export interface TapeLevel {
  /** Pairs: the buttons held, then for how many ticks. */
  keys: number[]
  /** What was done with the cards after it. The level the run ended on has none. */
  done?: Deed[]
}

/**
 * One thing done between levels. `['card', pick, replaced]`: which of the five cards was taken, -1 for none, and which
 * technique made room for it, -1 for none. `['deal', at]`: which place was dealt again before that.
 */
export type Deed = ['card', number, number] | ['deal', number]

export interface Tape {
  rules: number
  blade: Blade
  seed: number
  /** Whether it was played with the blade The Forge gave. The server can't check that, but anyone can forge any blade. */
  forged: boolean
  difficulty: Difficulty
  levels: TapeLevel[]
}

export const startTape = (run: Run): Tape => ({ rules: RULES, blade: run.blade, seed: run.seed, forged: run.forged, difficulty: run.difficulty, levels: [{ keys: [] }] })

/** Adds one tick to the level being played. */
export const record = (tape: Tape, held: number) => {
  const { keys } = tape.levels.at(-1)!
  if (keys.at(-2) === held) keys[keys.length - 1]!++
  else keys.push(held, 1)
}

/** Closes the level with what was done after it, and starts the next one. */
export const turnTape = (tape: Tape, done: Deed[]): Tape => ({ ...tape, levels: [...tape.levels.slice(0, -1), { ...tape.levels.at(-1)!, done }, { keys: [] }] })

/** The same tape with nothing yet played of its last level, for starting that level again. */
export const rewound = (tape: Tape): Tape => ({ ...tape, levels: [...tape.levels.slice(0, -1), { keys: [] }] })

export const ticksIn = (tape: Tape) => tape.levels.reduce((sum, { keys }) => sum + keys.reduce((total, n, i) => total + (i % 2 ? n : 0), 0), 0)

const isWhole = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi

const isDeed = (value: unknown): value is Deed =>
  Array.isArray(value) && (value[0] === 'card' ? value.length === 3 && isWhole(value[1], -1, HAND - 1) && isWhole(value[2], -1, MAX_TECHNIQUES - 1) : value[0] === 'deal' && value.length === 2 && isWhole(value[1], 0, HAND - 1))

/** Checks that something from outside has the shape of a tape. Returns a clean copy, or null. */
export const parseTape = (value: unknown): Tape | null => {
  const tape = value as Tape | null
  if (!tape || typeof tape !== 'object' || !isWhole(tape.rules, 1, 1e6) || !isWhole(tape.seed, -(2 ** 31), 2 ** 31 - 1)) return null
  if (typeof tape.blade !== 'string' || !Object.hasOwn(kits, tape.blade) || !Array.isArray(tape.levels) || tape.levels.length === 0) return null
  if (typeof tape.forged !== 'boolean' || !isDifficulty(tape.difficulty)) return null
  const levels: TapeLevel[] = []
  for (const [i, level] of tape.levels.entries()) {
    const last = i === tape.levels.length - 1
    if (!level || !Array.isArray(level.keys) || level.keys.length % 2 || !level.keys.every((n, at) => (at % 2 ? isWhole(n, 1, MAX_TICKS) : isWhole(n, 0, ALL_BUTTONS)))) return null
    if (last ? level.done !== undefined : !Array.isArray(level.done) || level.done.length > 500 || !level.done.every(isDeed)) return null
    levels.push({ keys: level.keys, ...(!last && { done: level.done }) })
  }
  return { rules: tape.rules, blade: tape.blade, seed: tape.seed, forged: tape.forged, difficulty: tape.difficulty, levels }
}

/** Plays a tape from the start. Returns the finished run, or null if it doesn't add up to one. */
export const replay = (tape: Tape): Run | null => {
  if (tape.rules !== RULES || ticksIn(tape) > MAX_TICKS) return null
  const run = startRun(tape.blade, tape.seed, tape.forged, tape.difficulty)
  for (const [i, { keys, done = [] }] of tape.levels.entries()) {
    const world = createWorld(run)
    for (let k = 0; k < keys.length; k += 2) {
      for (let n = keys[k + 1]!; n > 0; n--) {
        // Nothing can come after the end of a level
        if (world.phase === 'won' || world.phase === 'over') return null
        step(world, keys[k]!)
      }
    }
    if (i === tape.levels.length - 1) return world.phase === 'over' ? run : null
    if (world.phase !== 'won') return null
    for (const deed of done) if (!perform(run, deed)) return null
    // Cards have to be dealt with before going on
    if (run.cards > 0) return null
    nextLevel(run)
  }
  return null
}

/** Does one thing between levels again. False if it wasn't possible. */
const perform = (run: Run, deed: Deed) => {
  if (run.cards === 0) return false
  const hand = offer(run)
  if (deed[0] === 'deal') return reroll(run, deed[1])
  const [, pick, replaced] = deed
  const card = hand[pick] ?? null
  if (needsRoom(run, card) && replaced < 0) return false
  takeCard(run, card, replaced < 0 ? undefined : replaced)
  return true
}
