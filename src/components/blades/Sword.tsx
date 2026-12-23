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

interface SwordProps {
  blade: Blade
  /** Overall length in drawing units. The hilt is always 484 of them. */
  length?: number
  /** Width of the drawing, when it should be wider than the sword. */
  frame?: number
  className?: string
}

export function Sword({ blade, length: end = 1500, frame = end + 10, className = '' }: SwordProps) {
  const id = useId()
  // A katana's point: the spine runs on to the tip, and the edge curves up to meet it
  const steel = `M470 -19 H${end - 14} L${end} -17 C${end - 14} 2 ${end - 42} 18 ${end - 88} 20 H470z`
  // The temper line: slow waves running down the edge
  const waves = steps(560, end - 260, 130)
    .map((x, i) => `Q${x + 65} ${i % 2 ? 3 : 10} ${x + 130} 7`)
    .join(' ')
  return (
    <svg className={className} data-blade={blade} viewBox={`-10 -140 ${frame} 280`} aria-hidden="true">
      <defs>
        <clipPath id={`${id}grip`}>
          <path d={GRIP} />
        </clipPath>
        <clipPath id={`${id}blade`}>
          <path d={steel} />
        </clipPath>
      </defs>
      <path d={steel} fill="var(--steel)" stroke="var(--canvas)" strokeWidth="3" />
      <path d={`M470 7 H560 ${waves} L${end - 92} 8 C${end - 56} 8 ${end - 30} -2 ${end - 10} -16 L${end} -17 V24 H470z`} fill="var(--steel-light)" clipPath={`url(#${id}blade)`} />
      <path d={`M470 -11 H${end - 88} L${end - 12} -17 M${end - 88} -18 V19`} fill="none" stroke="var(--steel-light)" strokeWidth="1.5" opacity=".7" />
      {/* The tang, so nothing shows through between grip, guard and blade */}
      <path d="M398 -20 H480 V20 H398z" fill="var(--metal-dark)" />
      <path d="M432 -22 H484 V23 H432z" fill="var(--metal)" stroke="var(--metal-dark)" strokeWidth="3" />
      <g transform="translate(436 0) scale(.72 1.14)" className="guard-edge">
        {guards[blade]}
      </g>
      <g transform="translate(422 0) scale(.72 1.14)">{guards[blade]}</g>
      <Grip blade={blade} clip={`url(#${id}grip)`} />
      <path d="M390 -30 H416 C422 -18 422 18 416 30 H390 C396 18 396 -18 390 -30z" fill="var(--metal)" stroke="var(--metal-dark)" strokeWidth="3" />
      <path d="M22 -29 C2 -28 -6 -16 -6 0 C-6 16 2 28 22 29 C16 16 16 -16 22 -29z" fill="var(--metal)" stroke="var(--metal-dark)" strokeWidth="3" />
    </svg>
  )
}
