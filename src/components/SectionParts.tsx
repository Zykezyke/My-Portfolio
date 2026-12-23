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

/** The slanted border with the section above, whose ground fills the space over it. */
export function CutEdge({ after, flip = false }: { after: Blade; flip?: boolean }) {
  return (
    <div className="cut-edge" data-flip={flip} aria-hidden="true">
      <div data-blade={after} />
    </div>
  )
}

/** The section's sword, kept small: its power is the main act. */
export function SwordMark({ blade, className = '' }: { blade: Blade; className?: string }) {
  return (
    <figure className={`quiet flex w-fit items-center gap-4 ${className}`}>
      <Sword blade={blade} className="w-40 shrink-0 md:w-56" />
      <figcaption className="text-base whitespace-nowrap text-muted">Inspired by {names[blade]}</figcaption>
    </figure>
  )
}
