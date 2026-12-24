import type { Blade } from '../../../content/sections.ts'
import { kits } from '../rules/blades.ts'
import { MAX_TECHNIQUES } from '../rules/cards.ts'
import { ALL_BUTTONS, type Run } from './types.ts'
import { createWorld, nextLevel, offer, startRun, step } from './world.ts'

/* A run as the buttons that were held. Playing them again gives the same run, so the leaderboard
   works out the score itself instead of believing the one it is told. */

/** Raise this with any change to how a fight plays out. Tapes from other rules can't be posted. */
export const RULES = 5

/** An hour and a half of fighting. Replaying that takes about half a second. */
export const MAX_TICKS = 90 * 60 * 60

export interface TapeLevel {
  /** Pairs: the buttons held, then for how many ticks. */
  keys: number[]
  /** Which of the three cards was taken, or -1 for none. The level the run ended on has no pick. */
  pick?: number
  /** Which technique it replaced. */
  replaced?: number
}

export interface Tape {
  rules: number
  blade: Blade
  seed: number
  /** Whether it was played with the blade The Forge gave. The server can't check that, but anyone can forge any blade. */
  forged: boolean
  levels: TapeLevel[]
}

export const startTape = (run: Run): Tape => ({ rules: RULES, blade: run.blade, seed: run.seed, forged: run.forged, levels: [{ keys: [] }] })

/** Adds one tick to the level being played. */
export const record = (tape: Tape, held: number) => {
  const { keys } = tape.levels.at(-1)!
  if (keys.at(-2) === held) keys[keys.length - 1]!++
  else keys.push(held, 1)
}

/** Closes the level with the card taken, and starts the next one. */
export const turnTape = (tape: Tape, pick: number, replaced?: number): Tape => ({
  ...tape,
  levels: [...tape.levels.slice(0, -1), { ...tape.levels.at(-1)!, pick, ...(replaced !== undefined && { replaced }) }, { keys: [] }],
})

/** The same tape with nothing yet played of its last level, for starting that level again. */
export const rewound = (tape: Tape): Tape => ({ ...tape, levels: [...tape.levels.slice(0, -1), { keys: [] }] })

export const ticksIn = (tape: Tape) => tape.levels.reduce((sum, { keys }) => sum + keys.reduce((total, n, i) => total + (i % 2 ? n : 0), 0), 0)

const isWhole = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi

/** Checks that something from outside has the shape of a tape. Returns a clean copy, or null. */
export const parseTape = (value: unknown): Tape | null => {
  const tape = value as Tape | null
  if (!tape || typeof tape !== 'object' || !isWhole(tape.rules, 1, 1e6) || !isWhole(tape.seed, -(2 ** 31), 2 ** 31 - 1)) return null
  if (typeof tape.blade !== 'string' || !Object.hasOwn(kits, tape.blade) || !Array.isArray(tape.levels) || tape.levels.length === 0) return null
  if (typeof tape.forged !== 'boolean') return null
  const levels: TapeLevel[] = []
  for (const [i, level] of tape.levels.entries()) {
    const done = i < tape.levels.length - 1
    if (!level || !Array.isArray(level.keys) || level.keys.length % 2 || !level.keys.every((n, at) => (at % 2 ? isWhole(n, 1, MAX_TICKS) : isWhole(n, 0, ALL_BUTTONS)))) return null
    if (done ? !isWhole(level.pick, -1, 2) : level.pick !== undefined) return null
    if (level.replaced !== undefined && !isWhole(level.replaced, 0, MAX_TECHNIQUES - 1)) return null
    levels.push({ keys: level.keys, ...(done && { pick: level.pick }), ...(level.replaced !== undefined && { replaced: level.replaced }) })
  }
  return { rules: tape.rules, blade: tape.blade, seed: tape.seed, forged: tape.forged, levels }
}

/** Plays a tape from the start. Returns the finished run, or null if it doesn't add up to one. */
export const replay = (tape: Tape): Run | null => {
  if (tape.rules !== RULES || ticksIn(tape) > MAX_TICKS) return null
  const run = startRun(tape.blade, tape.seed, tape.forged)
  for (const [i, { keys, pick, replaced }] of tape.levels.entries()) {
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
    const card = offer(run)[pick!] ?? null
    if (card?.type === 'technique' && run.techniques.length === MAX_TECHNIQUES && replaced === undefined) return null
    nextLevel(run, card, replaced)
  }
  return null
}
