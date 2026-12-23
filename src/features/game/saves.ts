import { bladeNames, type Blade } from '../../content/sections'
import { MAX_TECHNIQUES, statIds, techniqueCardIds } from './rules/cards'
import { realmsOf } from './rules/realms'
import { isName } from './rules/names'
import { parseTape, RULES, startTape, type Tape } from './sim/tape'
import type { Run } from './sim/types'

/* What the game keeps in this browser: the run in progress and the best one, each with its tape
   for the leaderboard, the name last posted under, and the sound setting. */

const RUN = 'trial-run'
const TAPE = 'trial-tape'
const BEST = 'trial-best'
const BEST_TAPE = 'trial-best-tape'
const NAME = 'trial-name'
const MUTED = 'trial-muted'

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

/** Checks a stored run, which visitors can edit, so a broken one can't break the game. */
export const parseRun = (value: unknown): Run | null => {
  const run = value as Run | null
  if (!run || typeof run !== 'object' || run.v !== 1 || !isBlade(run.blade)) return null
  if (![run.level, run.score, run.beaten, run.bestCombo, run.ticks].every(isCount) || run.level < 1) return null
  if (!Number.isInteger(run.rng?.state) || !Number.isFinite(run.hp) || run.hp <= 0 || !Number.isFinite(run.gauge)) return null
  if (!run.stats || !statIds.every((id) => isCount(run.stats[id]))) return null
  if (!Array.isArray(run.techniques) || run.techniques.length > MAX_TECHNIQUES || !run.techniques.every((id) => techniqueCardIds.includes(id))) return null
  // Runs saved before True Realms and forged blades existed have neither
  const realms = run.realms ?? []
  if (!Array.isArray(realms) || new Set(realms).size !== realms.length || !realms.every((id) => realmsOf(run.blade).includes(id))) return null
  return { ...run, realms, forged: run.forged === true }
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
  return tape && tape.rules === RULES && tape.seed === run.seed && tape.blade === run.blade && tape.forged === run.forged && tape.levels.length === run.level ? tape : null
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

export const loadName = () => {
  const name = read(NAME)
  return isName(name) ? name : null
}
export const saveName = (name: string) => write(NAME, name)

export const loadMuted = () => read(MUTED) === true
export const saveMuted = (muted: boolean) => write(MUTED, muted || null)
