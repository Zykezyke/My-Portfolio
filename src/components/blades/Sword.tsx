import { useId } from 'react'
import type { Blade } from '../../content/sections'
import { guards } from './Guard'
import { steps } from './shapes'

/* A sword along the x axis: grip 0 to 404, guard at 424, then the blade. */

const GRIP = 'M6 -25 Q210 -21 404 -27 V27 Q210 21 6 25 C-4 16 -4 -16 6 -25z'

/** Cord-wrapped grips with ray skin showing through as diamonds. */
const diamonds: ReadonlySet<Blade> = new Set<Blade>(['enten', 'magatsumi'])

function Grip({ blade, clip }: { blade: Blade; clip: string }) {
  return (
    <g clipPath={clip}>
      <path d={GRIP} fill="var(--cord)" />
      {diamonds.has(blade)
        ? steps(18, 390, 34).map((x) => (
            <g key={x}>
              <path d={`M${x} 0 L${x + 13} -11 L${x + 26} 0 L${x + 13} 11z`} fill="var(--metal)" />
              <path d={`M${x + 13} -14 L${x + 32} -30 M${x + 13} 14 L${x + 32} 30 M${x + 7} -14 L${x + 26} -30 M${x + 7} 14 L${x + 26} 30`} stroke="var(--cord-light)" strokeWidth="2" />
            </g>
          ))
        : steps(0, 400, 13).map((x, i) => (
            <path key={x} d={`M${x} 30 C${x + 4} 10 ${x + 12} -10 ${x + 18} -30`} fill="none" stroke={i % 5 === 2 && blade === 'kumeyuri' ? 'var(--metal)' : 'var(--cord-light)'} strokeWidth={i % 5 === 2 ? 4 : 2.5} />
          ))}
    </g>
  )
}

/** A small sword whose blade fades out, so the hilt is what you notice. */
export function Sword({ blade, className = '' }: { blade: Blade; className?: string }) {
  const id = useId()
  // Koyoi is a prototype, about half the length of the others
  const end = blade === 'koyoi' ? 700 : 1180
  const steel = `M470 -19 H${end - 70} C${end - 30} -17 ${end - 10} -8 ${end} 4 C${end - 30} 14 ${end - 60} 19 ${end - 90} 20 H470z`
  return (
    <svg className={className} data-blade={blade} viewBox="-10 -104 1000 208" aria-hidden="true">
      <defs>
        <clipPath id={`${id}grip`}>
          <path d={GRIP} />
        </clipPath>
        <linearGradient id={`${id}fade`}>
          <stop offset=".62" stopColor="var(--text)" />
          <stop offset="1" stopColor="var(--text)" stopOpacity="0" />
        </linearGradient>
        <mask id={`${id}mask`} maskUnits="userSpaceOnUse" x="-10" y="-104" width="1000" height="208">
          <rect x="-10" y="-104" width="1000" height="208" fill={`url(#${id}fade)`} />
        </mask>
      </defs>
      <g mask={blade === 'koyoi' ? undefined : `url(#${id}mask)`}>
        <path d={steel} fill="var(--steel)" stroke="var(--steel-light)" strokeWidth="1.5" />
        <path d={`M470 6 Q520 1 570 7 T670 6 T770 7 T870 6 T970 7 T1070 6 L${end} 4 L${end - 90} 20 H470z`} fill="var(--steel-light)" clipPath={`url(#${id}blade)`} />
      </g>
      <clipPath id={`${id}blade`}>
        <path d={steel} />
      </clipPath>
      <path d="M432 -22 H484 V23 H432z" fill="var(--metal)" stroke="var(--metal-dark)" strokeWidth="3" />
      <g transform="translate(432 0) scale(.42 1)" className="guard-edge">
        {guards[blade]}
      </g>
      <g transform="translate(422 0) scale(.42 1)">{guards[blade]}</g>
      <Grip blade={blade} clip={`url(#${id}grip)`} />
      <path d="M390 -30 H416 C422 -18 422 18 416 30 H390 C396 18 396 -18 390 -30z" fill="var(--metal)" stroke="var(--metal-dark)" strokeWidth="3" />
      <path d="M22 -29 C2 -28 -6 -16 -6 0 C-6 16 2 28 22 29 C16 16 16 -16 22 -29z" fill="var(--metal)" stroke="var(--metal-dark)" strokeWidth="3" />
    </svg>
  )
}
