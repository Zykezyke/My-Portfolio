import type { CSSProperties } from 'react'
import { useSeen } from '../hooks/useSeen'

/* Original decorative artwork. Everything here is hidden from assistive tech. */

const delay = (ms: number) => ({ '--delay': `${ms}ms` }) as CSSProperties

/** Tobimune: a feather laid flat, wiped in between projects. */
export function Feather() {
  const [ref, seen] = useSeen<SVGSVGElement>()
  const barbs = Array.from({ length: 96 }, (_, i) => {
    const x = 40 + i * 12
    const t = i / 95
    const length = 17 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)) ** 0.6
    // Two notches where the vane has parted
    const parted = i === 31 || i === 32 || i === 70
    return parted ? '' : `M${x} 20 q${length * 0.7} ${-length * 0.35} ${length * 1.5} ${-length} M${x} 20 q${length * 0.7} ${length * 0.3} ${length * 1.4} ${length * 0.7}`
  }).join('')
  return (
    <svg ref={ref} data-seen={seen} className="feather" viewBox="0 0 1200 40" preserveAspectRatio="none" fill="none" stroke="currentColor" aria-hidden="true">
      <path d="M0 20 H1190" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <path
        d="M40 20 C140 2 420 0 700 3 C920 6 1080 12 1190 20 C1080 30 900 36 700 36 C400 38 140 36 40 20z"
        fill="currentColor"
        stroke="none"
        opacity=".2"
      />
      <path d={barbs} strokeWidth="1.5" opacity=".8" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** Koyoi: a lily whose petals settle once beside a milestone. */
export function Lily({ className }: { className?: string }) {
  const [ref, seen] = useSeen<SVGSVGElement>()
  return (
    <svg ref={ref} data-seen={seen} className={className} viewBox="-24 -24 48 48" aria-hidden="true">
      {[0, 60, 120, 180, 240, 300].map((angle, i) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <path
            className="petal"
            style={delay(i * 70)}
            d="M0 -3 C6 -9 5 -17 0 -23 C-5 -17 -6 -9 0 -3z"
            fill={i % 2 ? 'var(--accent)' : 'var(--accent-2)'}
          />
        </g>
      ))}
    </svg>
  )
}
