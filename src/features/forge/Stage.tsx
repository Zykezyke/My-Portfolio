import { useEffect, useMemo, type ReactNode } from 'react'
import type { Blade } from '../../content/sections'
import type { Place } from '../../powers/engine'
import type { Power } from '../../powers/kit'
import { Powers } from '../../powers/Powers'

/** Where each power puts its largest figure. The others need no spot of their own. */
const anchors: Partial<Record<Blade, string>> = { tobimune: 'owl', magatsumi: 'butterfly', koyoi: 'lily', kumeyuri: 'stage' }

interface StageProps {
  blade: Blade
  /** Replaces the blade's own power, with its largest figure at `anchor`. Has to keep its identity between renders. */
  power?: () => Power
  anchor?: string
  edge: ReactNode
  below: ReactNode
  children: ReactNode
}

/** An opening and a living power behind `children`, closed off by `edge`, with `below` on plain ground. */
export function Stage({ blade, power, anchor = anchors[blade], edge, below, children }: StageProps) {
  const places = useMemo((): readonly Place[] => [{ id: 'forge', blade, power }], [blade, power])
  useEffect(() => {
    document.documentElement.dataset.blade = blade
  }, [blade])
  return (
    <>
      <section id="forge" data-blade={blade} aria-labelledby="page-title" className="bg-ground pt-16">
        <div className="above-powers wrap forge-stage">
          <div className="min-w-0">{children}</div>
          {anchor && <div data-power-anchor={anchor} data-figure={anchor} className="forge-figure" />}
        </div>
      </section>
      <section id="below-forge" data-blade={blade} aria-label="How it works" className="forge-below">
        {edge}
        <div className="above-powers wrap pb-20">{below}</div>
      </section>
      <Powers key={blade} places={places} end="#below-forge" />
    </>
  )
}
