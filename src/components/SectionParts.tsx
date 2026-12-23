import { bladeNames, type Blade } from '../content/sections'
import { Sword } from './blades/Sword'

const DIVIDER = 2350
/** Koyoi is a prototype: a wakizashi, though a slightly long one. */
const lengths: Partial<Record<Blade, number>> = { koyoi: 1480 }

/**
 * The slanted border with the section above, whose ground fills the space over it.
 * The section's own sword lies along the cut.
 */
export function CutEdge({ blade, after, flip = false }: { blade: Blade; after: Blade; flip?: boolean }) {
  return (
    <div className="divider" data-flip={flip} aria-hidden="true">
      <div className="cut-edge">
        <div data-blade={after} />
      </div>
      <Sword blade={blade} length={lengths[blade] ?? DIVIDER} frame={DIVIDER} className="divider-sword" />
    </div>
  )
}

export function InspiredBy({ blade, className = '' }: { blade: Blade; className?: string }) {
  return <p className={`quiet w-fit text-base text-muted ${className}`}>Inspired by {bladeNames[blade]}</p>
}

/** Kumeyuri's wobble, for the text marked `data-tipsy`. banquet.ts turns it down to nothing, then takes it off. */
export function TipsyFilter() {
  return (
    <svg className="absolute size-0" aria-hidden="true">
      <filter id="tipsy" x="-15%" y="-15%" width="130%" height="130%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.004 0.014" numOctaves="1" seed="4" result="waves" />
        <feDisplacementMap in="SourceGraphic" in2="waves" scale="0" xChannelSelector="R" yChannelSelector="G" />
        <feGaussianBlur stdDeviation="0" />
      </filter>
    </svg>
  )
}
