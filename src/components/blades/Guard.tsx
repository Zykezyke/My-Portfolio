import type { ReactNode } from 'react'
import type { Blade } from '../../content/sections'
import { turns } from './shapes'

/* Sword guards seen face on, centred on the origin with a radius of about 100.
   Drawn from scratch in the spirit of each sword: same metals and general
   character, but simplified, and not traced from any published artwork. */

const thick = { fill: 'none', stroke: 'var(--metal)', strokeLinejoin: 'round', strokeLinecap: 'round' } as const

/** The solid middle of an openwork guard, which the blade passes through. */
const seat = <ellipse rx="34" ry="31" fill="var(--metal)" stroke="var(--metal-dark)" strokeWidth="4" />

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
    {seat}
  </>
)

/** Black openwork: four pairs of folded wings, edged so they show on dark ground. */
const tobimune = (
  <>
  {turns(4, 45).map((deg) => (
  <g key={deg} transform={`rotate(${deg})`} strokeLinecap="round">
    {[
      { stroke: 'var(--metal-dark)', strokeWidth: 14 },
      { stroke: 'var(--metal)', strokeWidth: 9 },
    ].map((line) => (
      <path
        key={line.strokeWidth}
        d="M-6 -26 C-52 -46 -58 -88 -28 -98 C-8 -102 0 -80 0 -62 M6 -26 C52 -46 58 -88 28 -98 C8 -102 0 -80 0 -62"
        fill="none"
        {...line}
      />
    ))}
  </g>
  ))}
  {seat}
  </>
)

/** Silver openwork: rolled clouds joined into a ring. */
const kuregumo = (
  <>
  {turns(4, 45).map((deg) => (
  <g key={deg} transform={`rotate(${deg})`} {...thick} strokeWidth="11">
    <path d="M-62 -62 C-60 -92 -26 -104 -6 -84 C10 -108 54 -100 62 -62" />
    <path d="M-8 -84 C-2 -64 -26 -54 -32 -68 C-34 -78 -22 -80 -20 -72 M10 -82 C6 -62 32 -54 36 -68" strokeWidth="7" />
    <path d="M0 -26 V-58" strokeWidth="9" />
  </g>
  ))}
  {seat}
  </>
)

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

/** A lopsided gold wing: short and upright on one side, sweeping long and low on the other. */
const koyoi = (
  // Drawn as it looks from the side, so this undoes the squash that Sword applies
  <g transform="scale(1.5 1)" strokeLinecap="round" strokeLinejoin="round">
    <path
      d="M-10 -20 C-14 -44 -6 -62 8 -74 C18 -84 34 -88 37 -80 C40 -72 33 -66 35 -57 C38 -48 28 -42 29 -31 C31 -20 21 -12 21 2 C22 18 12 26 11 42 C10 58 -2 66 -8 80 C-14 96 -30 108 -43 112 C-52 114 -51 105 -45 99 C-50 94 -43 87 -39 81 C-43 72 -33 66 -31 56 C-34 46 -23 40 -22 28 C-25 14 -13 4 -10 -20z"
      fill="var(--metal)"
      stroke="var(--metal-dark)"
      strokeWidth="3.5"
    />
    <path
      d="M31 -76 C14 -64 4 -44 3 -20 C2 14 -8 48 -42 102 M33 -58 C20 -48 14 -34 12 -18 C10 10 4 36 -8 58 M26 -32 C20 -22 18 -8 15 6 M-14 12 C-12 34 -20 54 -34 74 M-4 -30 C-4 -44 2 -56 12 -66"
      fill="none"
      stroke="var(--metal-dark)"
      strokeWidth="2.4"
    />
  </g>
)

export const guards: Record<Blade, ReactNode> = { enten, magatsumi, tobimune, kuregumo, kumeyuri, koyoi }
