/* The game's earlier rules, so that a run started before an update can still be posted after it. Empty here:
   `npm run functions:past` (scripts/past-rules.mjs) writes them over this file just before a release. Don't commit that. */

/** What is needed to check a run played under one version of the rules. */
export type Rules = Pick<typeof import('../../../src/features/game/sim/tape.ts'), 'RULES' | 'MAX_TICKS' | 'parseTape' | 'replay' | 'ticksIn'> &
  Pick<typeof import('../../../src/features/game/sim/results.ts'), 'resultsOf'>

export const past: Rules[] = []
