/** Seeded random numbers whose state can be saved, so a run can be continued or replayed exactly. */
export interface Rng {
  state: number
}

export const roll = (rng: Rng) => {
  rng.state = (rng.state + 0x6d2b79f5) | 0
  let t = Math.imul(rng.state ^ (rng.state >>> 15), 1 | rng.state)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export const between = (rng: Rng, lo: number, hi: number) => lo + roll(rng) * (hi - lo)
export const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(roll(rng) * list.length)]!

/** Takes `count` different items, in a random order. */
export const draw = <T>(rng: Rng, list: readonly T[], count: number) => {
  const left = [...list]
  return Array.from({ length: Math.min(count, left.length) }, () => left.splice(Math.floor(roll(rng) * left.length), 1)[0]!)
}
