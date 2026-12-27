import { bladeNames, type Blade } from '../../content/sections'
import { defaultKeys, parseKeys, type Keys } from './controls'
import { MAX_TECHNIQUES, statIds, techniqueCardIds, type CardStacks } from './rules/cards'
import { isDifficulty, type Difficulty } from './rules/difficulty'
import { CARD_CAP, skillsAt } from './rules/growth'
import { realmsOf, slotOf } from './rules/realms'
import { parseTape, RULES, startTape, type Tape } from './sim/tape'
import type { Run } from './sim/types'
import { startRun } from './sim/world'
import { ECLOSION, POOL_CAP } from './rules/pool'

/* What the game keeps in this browser: the run in progress and the best one, each with its tape
   for the leaderboard, and the keys. */

const RUN = 'trial-run'
const TAPE = 'trial-tape'
const BEST = 'trial-best'
const BEST_TAPE = 'trial-best-tape'
const KEYS = 'trial-keys'
const DIFFICULTY = 'trial-difficulty'

export interface Best {
  score: number
  level: number
  blade: Blade
}

/** Storage can be blocked. The game then works, but forgets. */
const read = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
const write = (key: string, value: unknown) => {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Not kept, which is fine
  }
}

const isCount = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0
const isBlade = (v: unknown): v is Blade => typeof v === 'string' && Object.hasOwn(bladeNames, v)

/** Checks a stored run, which visitors can edit, so a broken one can't break the game. Runs from before
    difficulties and stacking cards (v 1 and 2) can't go on, because the fight is another one now. */
export const parseRun = (value: unknown): Run | null => {
  const run = value as Run | null
  if (!run || typeof run !== 'object' || run.v !== 3 || !isBlade(run.blade) || !isDifficulty(run.difficulty)) return null
  if (![run.level, run.score, run.beaten, run.bosses, run.combo, run.bestCombo, run.ticks, run.grade, run.exp, run.cards].every(isCount) || run.level < 1 || run.grade < 1) return null
  // Damage once went into fractions, after a boss had healed
  if (!Number.isFinite(run.damage) || run.damage < 0) return null
  if (!Number.isInteger(run.rng?.state) || !Number.isFinite(run.hp) || run.hp <= 0 || !Number.isFinite(run.gauge)) return null
  if (!run.stats || !statIds.every((id) => isCount(run.stats[id]))) return null
  if (!Array.isArray(run.techniques) || run.techniques.length > MAX_TECHNIQUES || !run.techniques.every((id) => techniqueCardIds.includes(id))) return null
  const within = (v: unknown, cap: number) => isCount(v) && v >= 1 && v <= cap
  const stacks = (run.stacks ?? {}) as CardStacks
  if (typeof stacks !== 'object' || !Object.entries(stacks).every(([id, v]) => (run.techniques as string[]).includes(id) && within(v, CARD_CAP))) return null
  // A run may have none of these yet
  const realms = run.realms ?? []
  if (!Array.isArray(realms) || !realms.every((id) => realmsOf(run.blade).includes(id)) || new Set(realms.map(slotOf)).size !== realms.length) return null
  // Those from before the life pool start it like a new one
  const { pool = startRun(run.blade, 0).pool, evo = 0, open = false, sever = 0 } = run
  if (!isCount(pool) || pool > POOL_CAP || ![0, 1, 2, 3].includes(evo) || typeof open !== 'boolean' || !isCount(sever) || sever > ECLOSION.rests || (run.blade !== 'magatsumi' && (pool > 0 || evo > 0 || open || sever > 0))) return null
  const latest = run.techniques.includes(run.latest!) ? run.latest : null
  return { ...run, damage: Math.round(run.damage), pool, evo, open, sever, stacks, latest, hand: null, rerolls: [], gone: [], skills: skillsAt(run.grade), realms, forged: run.forged === true }
}

export const loadRun = () => parseRun(read(RUN))
export const saveRun = (run: Run | null, tape: Tape | null = null) => {
  write(RUN, run)
  write(TAPE, tape)
}
/** The tape of a run as it stands at the start of its level. Null if it has none, so it can be played but not posted. */
export const tapeFor = (run: Run): Tape | null => {
  if (run.level === 1 && run.ticks === 0) return startTape(run)
  const tape = parseTape(read(TAPE))
  return tape && tape.rules === RULES && tape.seed === run.seed && tape.blade === run.blade && tape.forged === run.forged && tape.difficulty === run.difficulty && tape.levels.length === run.level ? tape : null
}

export const loadBest = (): Best | null => {
  const best = read(BEST) as Best | null
  return best && isCount(best.score) && isCount(best.level) && isBlade(best.blade) ? best : null
}
/** Keeps the result if it beats the last best one, and says whether it did. */
export const keepBest = ({ score, level, blade }: Best, tape: Tape | null) => {
  if (score <= (loadBest()?.score ?? 0)) return false
  write(BEST, { score, level, blade })
  write(BEST_TAPE, tape)
  return true
}
/** The best run's tape, until it has been posted. */
export const loadBestTape = () => {
  const tape = parseTape(read(BEST_TAPE))
  return tape?.rules === RULES ? tape : null
}
export const markPosted = ({ seed, blade }: Tape) => {
  const kept = loadBestTape()
  if (kept?.seed === seed && kept.blade === blade) write(BEST_TAPE, null)
}

export const loadDifficulty = (): Difficulty => {
  const kept = read(DIFFICULTY)
  return isDifficulty(kept) ? kept : 'steady'
}
export const saveDifficulty = (difficulty: Difficulty) => write(DIFFICULTY, difficulty)

export const loadKeys = () => parseKeys(read(KEYS))
export const saveKeys = (keys: Keys) => write(KEYS, keys === defaultKeys ? null : keys)
