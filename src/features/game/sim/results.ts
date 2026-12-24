import type { Run } from './types.ts'

/** What the leaderboard has a list for, in the order they are shown. */
export const categories = ['score', 'cleared', 'beaten', 'bosses', 'combo', 'damage'] as const
export type Category = (typeof categories)[number]

/** What a run counts for on each list. The level it ended on wasn't cleared. */
export const resultsOf = (run: Run): Record<Category, number> => ({
  score: run.score,
  cleared: run.level - 1,
  beaten: run.beaten,
  bosses: run.bosses,
  combo: run.bestCombo,
  damage: Math.round(run.damage),
})
