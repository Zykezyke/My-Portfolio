/* An attack that hits the same enemy more than once does the most with its first hit. */

/** What is left of its later hits, one after the other. The last stands for all that follow. */
const WANES = [1, 0.6, 0.45, 0.35, 0.3] as const
export const waned = (before: number) => WANES[Math.min(before, WANES.length - 1)]!
