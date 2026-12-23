import type { Blade } from '../content/sections'
import { Sword } from './blades/Sword'

const DIVIDER = 2350
/** Koyoi is a prototype: a wakizashi, though a slightly long one. */
const lengths: Partial<Record<Blade, number>> = { koyoi: 1480 }

/**
 * The slanted border under a section, whose ground fills the space over it. That section's own
 * sword lies along the cut, so each blade closes its section. Goes first in whatever follows.
 */
export function CutEdge({ after, flip = false }: { after: Blade; flip?: boolean }) {
  return (
    <div className="divider" data-flip={flip} aria-hidden="true">
      <div className="cut-edge">
        <div data-blade={after} />
      </div>
      <Sword blade={after} length={lengths[after] ?? DIVIDER} frame={DIVIDER} className="divider-sword" />
    </div>
  )
}
