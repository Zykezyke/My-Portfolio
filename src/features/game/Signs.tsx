import type { ReactNode } from 'react'
import { techniqueCards, type Card, type ExtraId, type StatId } from './rules/cards'

/* The small signs on cards and buttons, and the soft color that goes with each kind. */

const paths = {
  reach: 'M3 20C11 18 18 12 21 4M14 4.5l7-.5 1 7',
  sharp: 'M8.5 15.5 20 4l-1 5.5-8 8.500M5.5 13.500l5 5M8 16l-4.5 4.5',
  swift: 'M3 8.500h11a2.7 2.7 0 1 0-2.7-2.700M2.5 12.500h16a2.7 2.7 0 1 1-2.7 2.700M4 16.500h7',
  tough: 'M12 3l7.5 2.800v5.400c0 4.8-3 7.9-7.5 9.8-4.5-1.9-7.5-5-7.5-9.800V5.800zM12 7.500v8.5',
  quick: 'M20.5 12a8.5 8.5 0 1 1-2.8-6.300M18 2v4.200h-4.200M12 7.500V12l3 2',
  gauge: 'M12 2.500l2.3 7.2 7.2 2.3-7.2 2.300L12 21.500l-2.3-7.200L2.5 12l7.2-2.300z',
  leech: 'M12 20.500C5.5 16 3 12.5 3 9a4.6 4.6 0 0 1 9-1.500A4.6 4.6 0 0 1 21 9c0 3.5-2.5 7-9 11.500z',
  ember: 'M12.5 2.500c.5 4.5 6 6 6 11.500a6.5 6.5 0 0 1-13 0c0-3 2-4.5 2.5-7.5 1.7.8 2.7 2 3 4 1.3-2.3 1.8-5 1.5-8z',
  chill: 'M12 2.500v19M3.8 7.200l16.4 9.600M20.2 7.2 3.8 16.800M9.5 4 12 6.3 14.5 4M9.5 20l2.5-2.3 2.5 2.3',
  crit: 'M12 2v5M12 17v5M2 12h5M17 12h5M12 8.500l3.5 3.5-3.5 3.500L8.5 12z',
  linger: 'M12 12c-2-3.5-4-4.5-6-4.500a4.5 4.5 0 0 0 0 9c2 0 4-1 6-4.500s4-4.5 6-4.500a4.5 4.5 0 0 1 0 9c-2 0-4-1-6-4.500z',
  shock: 'M12 2.500V13M8 9.500l4 4 4-4M7 15c-3.5.7-4.5 1.8-4.5 2.800C2.5 20 7 21.5 12 21.500s9.5-1.5 9.5-3.700c0-1-1-2.1-4.5-2.8',
  wise: 'M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM12 9a3 3 0 1 0 .01 0z',
  mend: 'M12 4c3 3 3 5 0 8-3-3-3-5 0-8zM12 12c4-1 6 0 8 3-3 2-6 1-8-3zM12 12c-4-1-6 0-8 3 3 2 6 1 8-3zM12 12v8.5',
  realm: 'M2.5 5c6.5 2 12.5 2 19 0M5 10h14M7.5 6.300V21M16.5 6.300V21',
  parry: 'M4 4l16 16M20 4 4 20M12 6.500V3M12 21v-3.5',
  dash: 'M10 5l7 7-7 7M4 5l7 7-7 7',
  jump: 'M12 20V5M5.5 11 12 4.500l6.5 6.5',
  again: 'M4 11a8 8 0 0 1 14-4.500L20.5 9M20.5 4v5h-5M20 13a8 8 0 0 1-14 4.500L3.5 15M3.5 20v-5h5',
} as const
export type SignId = keyof typeof paths

export const Sign = ({ id }: { id: SignId }): ReactNode => (
  <svg className="trial-sign" viewBox="0 0 24 24" aria-hidden="true">
    <path d={paths[id]} />
  </svg>
)

type Tone = 'red' | 'orange' | 'gold' | 'green' | 'teal' | 'blue' | 'violet' | 'pale'
const tones: Record<ExtraId, Tone> = {
  reach: 'red', sharp: 'red', crit: 'orange', shock: 'orange', ember: 'orange', swift: 'teal', quick: 'teal',
  tough: 'blue', chill: 'blue', leech: 'green', gauge: 'violet', linger: 'violet', wise: 'gold',
}
const statSigns: Record<StatId, readonly [SignId, Tone]> = {
  vigor: ['leech', 'green'], edge: ['sharp', 'red'], stride: ['swift', 'teal'], mend: ['mend', 'green'], guard: ['tough', 'blue'], focus: ['quick', 'violet'],
}

/** The sign and color of a card. Ability cards go by the first thing they gain when stacked. */
export const looksOf = (card: Card): { sign: SignId; tone: Tone } => {
  if (card.type === 'realm') return { sign: 'realm', tone: 'pale' }
  if (card.type === 'stat') return { sign: statSigns[card.id][0], tone: statSigns[card.id][1] }
  const { about, extras } = techniqueCards[card.id] as { about?: 'parry' | 'combo'; extras: readonly ExtraId[] }
  return { sign: about === 'parry' ? 'parry' : extras[0]!, tone: tones[extras[0]!] }
}
