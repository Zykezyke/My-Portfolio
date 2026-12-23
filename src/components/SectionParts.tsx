import type { Blade } from '../content/sections'
import { Sword } from './blades/Sword'

const names: Record<Blade, string> = {
  enten: 'Enten',
  kuregumo: 'Kuregumo',
  tobimune: 'Tobimune',
  magatsumi: 'Magatsumi',
  koyoi: 'Koyoi',
  kumeyuri: 'Kumeyuri',
}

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
  return <p className={`quiet w-fit text-base text-muted ${className}`}>Inspired by {names[blade]}</p>
}
