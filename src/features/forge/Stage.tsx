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
  /** What that artwork's opening starts from. */
  ground?: string
  anchor?: string
  edge: ReactNode
  /** Shares the figure's column, above it. */
  aside?: ReactNode
  below: ReactNode
  children: ReactNode
}

/** An opening and a living power behind `children`, closed off by `edge`, with `below` on plain ground. */
export function Stage({ blade, power, ground, anchor = anchors[blade], edge, aside, below, children }: StageProps) {
  const places = useMemo((): readonly Place[] => [{ id: 'forge', blade, power, ground }], [blade, power, ground])
  useEffect(() => {
    document.documentElement.dataset.blade = blade
  }, [blade])
  // The artwork measures the page again, since the figure can move without the section changing size
  const crowded = Boolean(aside)
  useEffect(() => {
    window.dispatchEvent(new Event('resize'))
  }, [crowded])
  return (
    <>
      <section id="forge" data-blade={blade} aria-labelledby="page-title" className="bg-ground pt-16">
        <div className="above-powers wrap forge-stage">
          <div className="min-w-0">{children}</div>
          {anchor && (
            <div className="min-w-0">
              {aside}
              <div data-power-anchor={anchor} data-figure={anchor} data-small={Boolean(aside)} className="forge-figure" />
            </div>
          )}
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
