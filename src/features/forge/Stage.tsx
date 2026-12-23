import { useEffect, useMemo, type ReactNode } from 'react'
import type { Blade } from '../../content/sections'
import type { Place } from '../../powers/engine'
import { Powers } from '../../powers/Powers'

/** Where each power puts its largest figure. The others need no spot of their own. */
const anchors: Partial<Record<Blade, string>> = { tobimune: 'owl', magatsumi: 'butterfly', koyoi: 'lily', kumeyuri: 'stage' }

/** A blade's opening and living power behind `children`, closed off by `edge`, with `below` on plain ground. */
export function Stage({ blade, edge, below, children }: { blade: Blade; edge: ReactNode; below: ReactNode; children: ReactNode }) {
  const places = useMemo((): readonly Place[] => [{ id: 'forge', blade }], [blade])
  useEffect(() => {
    document.documentElement.dataset.blade = blade
  }, [blade])
  return (
    <>
      <section id="forge" data-blade={blade} aria-labelledby="page-title" className="bg-ground pt-16">
        <div className="above-powers wrap forge-stage">
          <div className="min-w-0">{children}</div>
          {anchors[blade] && <div data-power-anchor={anchors[blade]} data-figure={blade} className="forge-figure" />}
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
