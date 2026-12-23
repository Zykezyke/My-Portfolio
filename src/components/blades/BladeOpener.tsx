import type { CSSProperties, ReactNode } from 'react'
import type { Blade } from '../../content/sections'
import { useSeen } from '../../hooks/useSeen'
import type { DrawnBlade } from './Guard'
import { cloudBody, cloudCurl, petalPath, Plume } from './shapes'
import { Sword } from './Sword'

const delay = (ms: number) => ({ '--delay': `${ms}ms` }) as CSSProperties

/** Clouds gather over the blade and lightning branches from it. */
const storm = (
  <>
    {[
      [600, -38, 1.15],
      [760, -30, 0.8],
      [1130, -34, 1.35],
    ].map(([x, y, scale], i) => (
      <g key={x} className="cloud" style={delay(500 + i * 120)}>
        <g transform={`translate(${x} ${y}) scale(${scale})`}>
          <path d={cloudBody} fill="var(--iron)" />
          <path d={cloudCurl} fill="none" stroke="var(--accent-2)" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </g>
    ))}
    <g fill="none" stroke="var(--accent)" strokeLinejoin="round" strokeLinecap="round">
      <path className="draw" pathLength="1" style={delay(850)} strokeWidth="4" d="M560 30 l-12 26 18 6 -22 34 14 5 -18 30" />
      <path className="draw" pathLength="1" style={delay(1050)} strokeWidth="2.5" d="M566 62 l26 14 -4 16 20 14 M558 101 l22 12" />
      <path className="draw" pathLength="1" style={delay(950)} strokeWidth="4" d="M900 28 l24 30 -14 8 34 32 -12 8 26 30" />
      <path className="draw" pathLength="1" style={delay(1150)} strokeWidth="2.5" d="M910 66 l-26 16 6 14 -24 20" />
    </g>
  </>
)

const feathers = (
  <>
    {[
      [560, 52, 62, 0.72, 'var(--accent)'],
      [668, 84, 118, 0.6, 'var(--accent-2)'],
      [640, -52, 74, 0.55, 'var(--accent-2)'],
      [840, 58, 100, 0.8, 'var(--accent)'],
      [1010, -44, 48, 0.6, 'var(--accent)'],
      [1120, 74, 78, 0.66, 'var(--accent-2)'],
    ].map(([x, y, deg, scale, fill], i) => (
      <g key={i} className="fall" style={delay(450 + i * 110)}>
        <Plume transform={`translate(${x} ${y}) rotate(${deg}) scale(${scale})`} fill={String(fill)} />
      </g>
    ))}
  </>
)

/** A web strung in the corner between guard and blade. */
const web = (() => {
  const spokes = [4, 26, 48, 70, 88].map((deg) => {
    const a = (deg * Math.PI) / 180
    return [Math.cos(a), Math.sin(a)] as const
  })
  const at = ([x, y]: readonly [number, number], r: number) => `${(480 + x * r * 1.9).toFixed(1)} ${(24 + y * r).toFixed(1)}`
  return (
    <g fill="none" strokeLinecap="round">
      {spokes.map((spoke, i) => (
        <path key={i} className="draw" pathLength="1" style={delay(600 + i * 60)} d={`M480 24 L${at(spoke, 116)}`} stroke="var(--accent)" strokeWidth="2" />
      ))}
      {[26, 48, 72, 98].map((r, ringIndex) => (
        <path
          key={r}
          className="draw"
          pathLength="1"
          style={delay(850 + ringIndex * 110)}
          d={spokes.slice(1).map((spoke, i) => {
            const from = spokes[i]!
            const middle = [(from[0] + spoke[0]) / 2, (from[1] + spoke[1]) / 2] as const
            return `${i ? '' : `M${at(from, r)} `}Q${at(middle, r * 0.84)} ${at(spoke, r)}`
          }).join(' ')}
          stroke="var(--accent-2)"
          strokeWidth="2"
        />
      ))}
    </g>
  )
})()

const petals = (
  <>
    {[
      [540, -50, 70, 0.4],
      [600, 58, 130, 0.5],
      [700, -40, 100, 0.34],
      [780, 82, 60, 0.44],
      [930, 50, 110, 0.36],
      [1080, -46, 80, 0.46],
      [1200, 66, 140, 0.4],
    ].map(([x, y, deg, scale], i) => (
      <g key={x} className="fall" style={delay(400 + i * 100)}>
        <path d={petalPath} transform={`translate(${x} ${y}) rotate(${deg}) scale(${scale})`} fill={i % 3 === 1 ? 'var(--accent)' : 'var(--accent-2)'} />
      </g>
    ))}
  </>
)

const motifs: Record<DrawnBlade, ReactNode> = {
  enten: null,
  kuregumo: storm,
  tobimune: feathers,
  magatsumi: web,
  koyoi: petals,
}

/**
 * Opens a section: its sword lies across the page, and the cut it makes is the
 * border between the previous section's colour and this one's.
 */
export function BladeOpener({
  blade,
  name,
  after,
  flip = false,
  sheathed = false,
}: {
  blade: DrawnBlade
  name: string
  /** Blade of the section above, whose colour fills the space over the cut. */
  after: Blade
  flip?: boolean
  sheathed?: boolean
}) {
  const [ref, seen] = useSeen<HTMLElement>()
  return (
    <figure ref={ref} data-seen={seen} data-flip={flip} className="opener">
      <div className="opener-axis">
        <div data-blade={after} className="opener-above" />
        <svg className="opener-sword" viewBox="-110 -130 1710 260" aria-hidden="true">
          {motifs[blade]}
          <g className="sword-slide">
            <Sword blade={blade} sheathed={sheathed} />
          </g>
        </svg>
      </div>
      <figcaption className="opener-caption">Hilt inspired by {name}</figcaption>
    </figure>
  )
}
