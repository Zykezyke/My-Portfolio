import type { CSSProperties } from 'react'
import { useSeen } from '../hooks/useSeen'

/* Original decorative artwork. Everything here is hidden from assistive tech. */

const delay = (ms: number) => ({ '--delay': `${ms}ms` }) as CSSProperties

/** Enten: one slash with a trail like a goldfish's fins. Shares the cut line of `.cut-name`. */
export function Slash({ className = 'cut-slash' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <g className="fin" fill="var(--accent-2)">
        <path d="M-4 63 C8 61 20 60 30 61 C20 57.5 8 59.5 -4 63z" opacity=".75" />
        <path d="M-9 64.5 C6 65 20 66 38 58 C22 62 8 62 -9 64.5z" opacity=".45" />
      </g>
      <path d="M-12 65 C30 54.2 90 40 190 16.2 C90 41.6 40 54.4 -12 65z" fill="var(--accent)" />
    </svg>
  )
}

/** Kuregumo: a cloud band and one thin branching line. */
export function Storm({ className }: { className?: string }) {
  const [ref, seen] = useSeen<SVGSVGElement>()
  const clouds = [
    'M20 52 H210 a18 18 0 0 0 0-36 a26 26 0 0 0-48-8',
    'M70 72 H330 a16 16 0 0 0 0-32 h-30',
    'M0 92 H180',
    'M226 92 H400',
  ]
  return (
    <svg ref={ref} data-seen={seen} className={className} viewBox="0 0 420 260" fill="none" aria-hidden="true">
      <g stroke="var(--accent-2)" strokeWidth="2" strokeLinecap="round">
        {clouds.map((d, i) => (
          <path key={d} className="cloud" style={delay(i * 90)} d={d} />
        ))}
      </g>
      <g stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
        <path className="draw" pathLength="1" style={delay(500)} d="M204 92 l-16 40 22 8 -30 52 18 6 -26 58" />
        <path className="draw" pathLength="1" style={delay(800)} d="M210 140 l34 20 -4 20 22 16" />
        <path className="draw" pathLength="1" style={delay(900)} d="M180 192 l-24 14 -6 18" />
      </g>
    </svg>
  )
}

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
      <path d={barbs} strokeWidth="1" opacity=".55" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** Magatsumi: a web whose threads divide the four skill groups. */
export function Web({ className }: { className?: string }) {
  const [ref, seen] = useSeen<SVGSVGElement>()
  const ring = (r: number) => {
    const points = Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4
      return [Math.cos(a) * r, Math.sin(a) * r] as const
    })
    return (
      points
        .map(([x, y], i) => {
          const [nx, ny] = points[(i + 1) % 8]!
          const sag = 0.38
          return `${i ? '' : `M${x} ${y}`} Q${(x + nx) * sag} ${(y + ny) * sag} ${nx} ${ny}`
        })
        .join('') + 'z'
    )
  }
  return (
    <svg ref={ref} data-seen={seen} className={className} viewBox="-60 -60 120 120" fill="none" aria-hidden="true">
      <g stroke="var(--accent)" strokeWidth="1">
        {[0, 45, 90, 135].map((angle) => (
          <path key={angle} className="draw" pathLength="1" d="M-58 0H58" transform={`rotate(${angle})`} />
        ))}
        {[14, 27, 40, 52].map((r, i) => (
          <path key={r} className="draw" pathLength="1" style={delay(250 + i * 130)} d={ring(r)} stroke="var(--accent-2)" />
        ))}
      </g>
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
