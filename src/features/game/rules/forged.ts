import type { Blade } from '../../../content/sections.ts'
import { statCards, techniqueCards, type StatId, type TechniqueCardId } from './cards.ts'

/* What a run starts with when it is played with the blade The Forge gave the visitor:
   three stat cards that suit the blade, and one technique card. */

export interface Gift {
  stats: Partial<Record<StatId, number>>
  card: TechniqueCardId
}

export const forgedGift: Record<Blade, Gift> = {
  enten: { stats: { edge: 2, vigor: 1 }, card: 'opening-cut' },
  kuregumo: { stats: { stride: 2, focus: 1 }, card: 'fifth-spark' },
  tobimune: { stats: { stride: 2, edge: 1 }, card: 'ghost-step' },
  magatsumi: { stats: { mend: 2, edge: 1 }, card: 'red-thread' },
  koyoi: { stats: { vigor: 2, mend: 1 }, card: 'second-wind' },
  kumeyuri: { stats: { focus: 2, guard: 1 }, card: 'open-sleeve' },
}

/** Such as "2 Edge cards, 1 Vigor card and Opening Cut". */
export const giftText = (blade: Blade) => {
  const { stats, card } = forgedGift[blade]
  const cards = Object.entries(stats).map(([id, n]) => `${n} ${statCards[id as StatId].name} card${n === 1 ? '' : 's'}`)
  return `${cards.join(', ')} and ${techniqueCards[card].name}`
}
