import type { ReactNode } from 'react'
import type { Blade } from '../../content/sections'
import { useSeen } from '../../hooks/useSeen'
import { Goldfish, petalPath, Plume } from './shapes'

/* Sword guards seen face on, centred on the origin with a radius of about 100. */

export type DrawnBlade = Exclude<Blade, 'kumeyuri'>

const turns = (count: number, offset = 0) => Array.from({ length: count }, (_, i) => offset + (i * 360) / count)

const polygon = (sides: number, radius: number) =>
  turns(sides, 180 / sides)
    .map((deg) => {
      const a = (deg * Math.PI) / 180
      return `${(Math.cos(a) * radius).toFixed(1)} ${(Math.sin(a) * radius).toFixed(1)}`
    })
    .join('L')

/** Two goldfish circling in open water. */
function EntenGuard() {
  return (
    <>
      <circle r="98" fill="var(--iron)" />
      <circle r="82" fill="var(--tint)" />
      <circle r="98" fill="none" stroke="var(--accent-2)" strokeWidth="4" />
      <circle r="82" fill="none" stroke="var(--accent-2)" strokeWidth="1.5" />
      {turns(24).map((deg) => (
        <path key={deg} d="M-9 -84 Q0 -97 9 -84" transform={`rotate(${deg})`} fill="none" stroke="var(--iron-light)" strokeWidth="1.5" />
      ))}
      <Goldfish transform="translate(12 -50) rotate(14) scale(.88)" />
      <Goldfish transform="rotate(180) translate(12 -50) rotate(14) scale(.88)" body="var(--iron-light)" fins="var(--iron-light)" />
    </>
  )
}

/** Rolled storm clouds, split by lightning. */
function KuregumoGuard() {
  return (
    <>
      <g fill="var(--iron)" stroke="var(--accent-2)" strokeWidth="5">
        {turns(8).map((deg) => (
          <circle key={deg} cy="-64" r="33" transform={`rotate(${deg})`} />
        ))}
      </g>
      <g fill="var(--iron)">
        <circle r="70" />
        {turns(8).map((deg) => (
          <circle key={deg} cy="-64" r="31" transform={`rotate(${deg})`} />
        ))}
      </g>
      {turns(8).map((deg) => (
        <path
          key={deg}
          d="M-25 -60 C-25 -86 8 -92 14 -72 C17 -58 -5 -54 -6 -66 C-6 -73 3 -74 5 -69"
          transform={`rotate(${deg})`}
          fill="none"
          stroke="var(--accent-2)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      ))}
      <path d="M58 -78 L14 -40 L32 -32 L8 0 L-14 -6 L-34 34 L-20 40 L-58 80 L-44 44 L-58 38 L-26 -18 L-6 -14 L10 -34 L-6 -42z" fill="var(--accent)" stroke="var(--iron)" strokeWidth="3" />
    </>
  )
}

/** A wheel of overlapping feathers in three plumages. */
function TobimuneGuard() {
  const fills = ['var(--accent)', 'var(--iron-light)', 'var(--accent-2)', 'var(--iron-light)']
  return (
    <>
      {turns(16, 11.25).map((deg) => (
        <Plume key={deg} transform={`rotate(${deg}) scale(1.02)`} fill="var(--iron)" shaft="var(--iron-light)" />
      ))}
      {turns(16).map((deg, i) => (
        <Plume key={deg} transform={`rotate(${deg}) scale(.94)`} fill={fills[i % 4]!} />
      ))}
      <circle r="40" fill="var(--iron)" stroke="var(--accent)" strokeWidth="2.5" />
      {turns(20).map((deg) => (
        <path key={deg} d="M-5 -28 L0 -36 L5 -28" transform={`rotate(${deg})`} fill="none" stroke="var(--accent-2)" strokeWidth="1.5" />
      ))}
    </>
  )
}

/** An eight-legged shell holding a web. */
function MagatsumiGuard() {
  return (
    <>
      {turns(8, 22.5).map((deg) => (
        <g key={deg} transform={`rotate(${deg})`} fill="var(--iron-light)" stroke="var(--ground)" strokeWidth="1.5">
          <path d="M-6 -62 L-8 -84 L0 -90 L8 -84 L6 -62z" />
          <path d="M-7 -84 C-8 -96 2 -106 20 -108 C10 -100 8 -92 7 -84 L0 -88z" fill="var(--accent)" />
        </g>
      ))}
      <path d={`M${polygon(8, 80)}z M${polygon(8, 60)}z`} fill="var(--iron)" fillRule="evenodd" stroke="var(--accent)" strokeWidth="2.5" />
      <g fill="none" stroke="var(--accent-2)" strokeWidth="1.6">
        {[52, 43, 34].map((r) => (
          <path key={r} d={`M${polygon(8, r)}z`} />
        ))}
        {turns(8, 22.5).map((deg) => (
          <path key={deg} d="M0 -24 V-60" transform={`rotate(${deg})`} />
        ))}
      </g>
      {turns(8).map((deg) => (
        <circle key={deg} cy="-66" r="3.5" fill="var(--accent-2)" transform={`rotate(${deg})`} />
      ))}
    </>
  )
}

/** An open lily with sprigs of mimosa between its petals. */
function KoyoiGuard() {
  return (
    <>
      {turns(6, 30).map((deg) => (
        <g key={deg} transform={`rotate(${deg})`}>
          <path d="M0 -40 V-78 M0 -56 L-13 -72 M0 -56 L13 -72" stroke="var(--iron-light)" strokeWidth="2.5" />
          {[
            [0, -86, 10],
            [-15, -76, 8],
            [15, -76, 8],
          ].map(([x, y, r]) => (
            <circle key={x} cx={x} cy={y} r={r} fill="var(--accent)" stroke="var(--ground)" strokeWidth="1.5" strokeDasharray="2.5 2" />
          ))}
        </g>
      ))}
      {turns(6).map((deg, i) => (
        <g key={deg} transform={`rotate(${deg})`}>
          <path d={petalPath} fill={i % 2 ? 'var(--iron-light)' : 'var(--accent-2)'} stroke="var(--ground)" strokeWidth="2" />
          <path d="M0 -26 C-2 -52 0 -76 0 -90 M-5 -34 C-10 -52 -10 -66 -7 -76 M5 -34 C10 -52 10 -66 7 -76" fill="none" stroke="var(--ground)" strokeWidth="1.5" opacity=".45" />
        </g>
      ))}
      <circle r="31" fill="var(--iron)" stroke="var(--accent)" strokeWidth="2.5" />
    </>
  )
}

export const guards: Record<DrawnBlade, () => ReactNode> = {
  enten: EntenGuard,
  kuregumo: KuregumoGuard,
  tobimune: TobimuneGuard,
  magatsumi: MagatsumiGuard,
  koyoi: KoyoiGuard,
}

/** A guard on its own, with the slot its blade passes through. */
export function Guard({ blade, className = '' }: { blade: DrawnBlade; className?: string }) {
  const [ref, seen] = useSeen<SVGSVGElement>()
  const Face = guards[blade]
  return (
    <svg ref={ref} data-seen={seen} className={`guard ${className}`} viewBox="-116 -116 232 232" aria-hidden="true">
      <g className="guard-turn">
        <Face />
        <ellipse rx="17" ry="25" fill="var(--iron)" stroke="var(--accent-2)" strokeWidth="2" />
        <path d="M-4 -17 H4 L5 14 L0 19 L-5 14z" fill="var(--ground)" />
      </g>
    </svg>
  )
}

