/* The combo: hits landed one after another, without waiting too long or being hit too often. */

/** Ticks until it runs out, counted from the last hit. */
export const COMBO_TICKS = 180
/** Hits the player can take before it is lost. */
export const SLIPS = 3

export const ranks = [
  { name: 'F', from: 0, times: 1 },
  { name: 'E', from: 10, times: 1.2 },
  { name: 'D', from: 25, times: 1.5 },
  { name: 'C', from: 50, times: 2 },
  { name: 'B', from: 90, times: 2.5 },
  { name: 'A', from: 150, times: 3 },
] as const

/** The place in `ranks` of a combo this long. */
export const rankOf = (combo: number) => {
  let rank = 0
  while (rank + 1 < ranks.length && combo >= ranks[rank + 1]!.from) rank++
  return rank
}
/** What the score is multiplied by. `more` is what Encore adds. */
export const timesOf = (combo: number, more = 0) => 1 + (ranks[rankOf(combo)]!.times - 1) * (1 + more)
