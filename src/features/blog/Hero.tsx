import { useEffect, useMemo, type ReactNode } from 'react'
import { CutEdge, InspiredBy, TipsyFilter } from '../../components/SectionParts'
import type { Blade } from '../../content/sections'
import type { Place } from '../../powers/engine'
import { Powers } from '../../powers/Powers'

/** Where each power puts its largest figure. The others need no spot of their own. */
const anchors: Partial<Record<Blade, string>> = { tobimune: 'owl', magatsumi: 'butterfly', koyoi: 'lily', kumeyuri: 'stage' }

/**
 * The top of a blog page: the blade's opening and living power behind `children`, then its
 * sword along the cut. The power stays up here, so the text below is read in peace.
 */
export function Hero({ blade, children, below }: { blade: Blade; children: ReactNode; below: ReactNode }) {
  const places = useMemo((): readonly Place[] => [{ id: 'hero', blade }, { id: 'below-hero' }], [blade])
  useEffect(() => {
    document.documentElement.dataset.blade = blade
  }, [blade])
  return (
    <>
      <section id="hero" data-blade={blade} aria-labelledby="page-title" className="bg-ground pt-16">
        <div className="above-powers wrap grid min-h-[min(44rem,calc(100svh-6rem))] items-center gap-x-10 py-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          {blade === 'kumeyuri' && <TipsyFilter />}
          <div className="min-w-0" data-tipsy={blade === 'kumeyuri' ? '' : undefined}>
            {children}
            <InspiredBy blade={blade} className="mt-10" />
          </div>
          {anchors[blade] && <div data-power-anchor={anchors[blade]} data-figure={blade} className="hero-figure" />}
        </div>
      </section>
      <section id="below-hero" data-blade={blade} className="below-hero">
        <CutEdge blade={blade} after={blade} />
        <div className="above-powers wrap pb-20">{below}</div>
      </section>
      <Powers key={blade} places={places} />
    </>
  )
}
