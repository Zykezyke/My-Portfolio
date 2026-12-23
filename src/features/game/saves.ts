import { bladeNames, type Blade } from '../../content/sections'
import { MAX_TECHNIQUES, statIds, techniqueCardIds } from './rules/cards'
import type { Run } from './sim/types'

/* What the game keeps in this browser: the run in progress, the best result and the sound setting. */

const RUN = 'trial-run'
const BEST = 'trial-best'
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
  return run
}

export const loadRun = () => parseRun(read(RUN))
export const saveRun = (run: Run | null) => write(RUN, run)

export const loadBest = (): Best | null => {
  const best = read(BEST) as Best | null
  return best && isCount(best.score) && isCount(best.level) && isBlade(best.blade) ? best : null
}
/** Keeps the result if it beats the last best one, and says whether it did. */
export const keepBest = ({ score, level, blade }: Best) => {
  if (score <= (loadBest()?.score ?? 0)) return false
  write(BEST, { score, level, blade })
  return true
}

export const loadMuted = () => read(MUTED) === true
export const saveMuted = (muted: boolean) => write(MUTED, muted || null)
