import type { ReactNode } from 'react'
import type { Blade } from '../../content/sections'
import { drawings, type Drawing, type SignId } from './icons'
import { techniqueCards, type Card, type ExtraId, type StatId } from './rules/cards'
import { slotOf, type Slot } from './rules/realms'

/* The icons on cards, techniques and buttons, and the soft color that goes with each kind of card. They always
   come with a name, on the screen or for screen readers. */
export type { SignId }

export const Sign = ({ id }: { id: SignId }): ReactNode => {
  const { solid, line, cut }: Drawing = drawings[id]
  return (
    <svg className="trial-sign" viewBox="0 0 24 24" aria-hidden="true">
      {solid && <path className="trial-sign-solid" d={solid} />}
      {line && <path d={line} />}
      {cut && <path className="trial-sign-cut" d={cut} />}
    </svg>
  )
}

/** The icon of one of a blade's techniques, whether Awakened or not. */
export const techniqueSign = (blade: Blade, slot: Slot): SignId => `${blade}-${slot}`

type Tone = 'red' | 'orange' | 'gold' | 'green' | 'teal' | 'blue' | 'violet' | 'pale'
const tones: Record<ExtraId, Tone> = {
  reach: 'red', sharp: 'red', crit: 'orange', shock: 'orange', ember: 'orange', swift: 'teal', quick: 'teal',
  tough: 'blue', chill: 'blue', leech: 'green', gauge: 'violet', linger: 'violet', wise: 'gold',
}
const statTones: Record<StatId, Tone> = { vigor: 'green', edge: 'red', stride: 'teal', mend: 'green', guard: 'blue', focus: 'violet' }

/** The icon and color of a card. Every ability has an icon of its own, and the color of the first thing it gains when stacked. */
export const looksOf = (card: Card): { sign: SignId; tone: Tone } => {
  if (card.type === 'realm') return { sign: techniqueSign(card.id.split('-')[0] as Blade, slotOf(card.id)), tone: 'pale' }
  if (card.type === 'stat') return { sign: `stat-${card.id}`, tone: statTones[card.id] }
  return { sign: `card-${card.id}`, tone: tones[techniqueCards[card.id].extras[0]] }
}
