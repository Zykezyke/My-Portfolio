import { sections, type Blade } from '../content/sections'
import { replay } from '../powers/replay'
import { Sword } from './blades/Sword'

const DIVIDER = 2350
/** Koyoi is a prototype: a wakizashi, though a slightly long one. */
const lengths: Partial<Record<Blade, number>> = { koyoi: 1480 }

/**
 * The slanted border under a section, whose ground fills the space over it. That section's own
 * sword lies along the cut, so each blade closes its section, and clicking it plays the section's
 * transition again. Goes first in whatever follows. `label` names the transition, which on the
 * portfolio is its section's.
 */
export function CutEdge({ after, flip = false, label = sections.find(({ blade }) => blade === after)?.label }: { after: Blade; flip?: boolean; label?: string }) {
  return (
    <div className="divider" data-flip={flip}>
      <div className="cut-edge" aria-hidden="true">
        <div data-blade={after} />
      </div>
      <Sword blade={after} length={lengths[after] ?? DIVIDER} frame={DIVIDER} className="divider-sword" />
      <button type="button" className="sword-button" aria-label={`Replay the ${label} transition`} title={`Replay the ${label} transition`} onClick={() => replay(after)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M19 12a7 7 0 1 1-2.6-5.4M17 2.5v4.6h-4.6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  )
}
