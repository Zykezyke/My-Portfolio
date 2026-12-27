import { BED } from '../sim/abilities'

/** Lilies in Yuri's bed, and where each grows. */
export const LILIES = 30
export const bedSpot = (i: number, reach: number) => {
  const stray = (n: number) => ((i * n) % 31) / 31
  // Every other one is up on a long stalk, as high as the bed reaches
  const high = i % 2 ? 62 + stray(11) * (BED.tall - 84) : 14 + stray(11) * 30
  return { off: ((i + 0.5) / LILIES - 0.5) * 2 * reach + (stray(17) - 0.5) * 12, high, size: (0.3 + stray(7) * 0.2) * (i % 2 ? 0.8 : 1) }
}
