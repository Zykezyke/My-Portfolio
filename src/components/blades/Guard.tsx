import type { ReactNode } from 'react'
import type { Blade } from '../../content/sections'
import { turns } from './shapes'

/* Sword guards seen face on, centred on the origin with a radius of about 100.
   Drawn from scratch in the spirit of each sword: same metals and general
   character, but simplified, and not traced from any published artwork. */

const thick = { fill: 'none', stroke: 'var(--metal)', strokeLinejoin: 'round', strokeLinecap: 'round' } as const

/** Solid gold oval, engraved with running water. */
const enten = (
  <>
    <ellipse rx="98" ry="92" fill="var(--metal)" stroke="var(--metal-dark)" strokeWidth="5" />
    <g fill="none" stroke="var(--metal-dark)" strokeWidth="4" strokeLinecap="round">
      <path d="M-84 -26 C-50 -50 -22 -10 14 -34 S62 -52 82 -32 M-90 4 C-58 -16 -40 6 -28 2 M34 0 C52 -14 70 2 88 -6 M-80 34 C-44 14 -14 50 22 30 S62 20 82 32 M-54 62 C-26 48 6 76 50 58 M-52 -62 C-22 -78 8 -52 50 -66" />
    </g>
  </>
)

/** Gold hoop of beads around an open centre. */
const magatsumi = (
  <>
    {turns(22).map((deg) => (
      <ellipse key={deg} cy="-86" rx="10.5" ry="17" transform={`rotate(${deg})`} fill="var(--metal)" stroke="var(--metal-dark)" strokeWidth="3" />
    ))}
    <circle r="68" {...thick} strokeWidth="9" />
    {turns(4, 45).map((deg) => (
      <path key={deg} d="M-9 -28 C-20 -42 -16 -58 0 -68 C16 -58 20 -42 9 -28" transform={`rotate(${deg})`} {...thick} strokeWidth="8" />
    ))}
  </>
)

/** Black openwork: four pairs of folded wings. */
const tobimune = turns(4, 45).map((deg) => (
  <g key={deg} transform={`rotate(${deg})`} {...thick} strokeWidth="9">
    <path d="M-6 -26 C-52 -46 -58 -88 -28 -98 C-8 -102 0 -80 0 -62" />
    <path d="M6 -26 C52 -46 58 -88 28 -98 C8 -102 0 -80 0 -62" />
  </g>
))

/** Silver openwork: rolled clouds joined into a ring. */
const kuregumo = turns(4, 45).map((deg) => (
  <g key={deg} transform={`rotate(${deg})`} {...thick} strokeWidth="11">
    <path d="M-62 -62 C-60 -92 -26 -104 -6 -84 C10 -108 54 -100 62 -62" />
    <path d="M-8 -84 C-2 -64 -26 -54 -32 -68 C-34 -78 -22 -80 -20 -72 M10 -82 C6 -62 32 -54 36 -68" strokeWidth="7" />
    <path d="M0 -26 V-58" strokeWidth="9" />
  </g>
))

/** Aged gold plate, cut in steps. */
const kumeyuri = (
  <path
    d="M-28 -92 H30 L42 -78 L30 -62 L48 -44 H78 L92 -28 V22 L70 34 L78 52 L56 74 H24 L12 92 H-34 L-46 76 L-34 60 L-52 42 H-80 L-92 26 V-24 L-72 -36 L-80 -54 L-58 -76 H-40z M-40 -34 L-58 -14 V14 L-40 30 L-26 14 V-16z M40 -30 L26 -14 V16 L40 34 L58 14 V-12z"
    fill="var(--metal)"
    fillRule="evenodd"
    stroke="var(--metal-dark)"
    strokeWidth="5"
    strokeLinejoin="round"
  />
)

/** Twisted gold rope that only sweeps out on two sides. */
const koyoi = [0, 180].map((deg) => (
  <g key={deg} transform={`rotate(${deg})`}>
    <path d="M0 -20 C-10 -60 30 -98 66 -84 C92 -72 92 -36 70 -30" fill="none" stroke="var(--metal-dark)" strokeWidth="27" strokeLinecap="round" />
    <path d="M0 -20 C-10 -60 30 -98 66 -84 C92 -72 92 -36 70 -30" {...thick} strokeWidth="21" strokeDasharray="9 5" strokeLinecap="butt" />
  </g>
))

export const guards: Record<Blade, ReactNode> = { enten, magatsumi, tobimune, kuregumo, kumeyuri, koyoi }
