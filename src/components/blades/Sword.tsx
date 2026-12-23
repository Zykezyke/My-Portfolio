import { useId } from 'react'
import { gripOutline, grips, pommels } from './Grip'
import { guards, type DrawnBlade } from './Guard'
import { Goldfish } from './shapes'

/* A whole sword along the x axis: grip 0 to 404, guard at 424, point at 1550. */

const EDGE = [
  [474, 23],
  [1000, 25],
  [1470, 7],
] as const

const edgeAt = (t: number) => {
  const [a, b, c] = EDGE
  const mix = (i: 0 | 1) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * b[i] + t ** 2 * c[i]
  return [mix(0), mix(1)] as const
}

/** Temper-line height above the cutting edge. Each blade has its own rhythm. */
const temper: Record<DrawnBlade, (i: number) => number> = {
  enten: (i) => 12 + 5 * Math.sin(i * 0.42) + 2.5 * Math.sin(i * 1.1),
  kuregumo: (i) => [7, 19, 11, 15, 6, 21, 9][i % 7]!,
  tobimune: (i) => 8 + ((i * 2.2) % 13),
  magatsumi: (i) => 8 + 10 * Math.abs(Math.sin(i * 0.4)),
  koyoi: (i) => 19 - 10 * Math.abs(Math.sin(i * 0.3)),
}

const temperPath = (blade: DrawnBlade) => {
  const count = 110
  const line = Array.from({ length: count + 1 }, (_, i) => {
    const [x, y] = edgeAt(i / count)
    return `${x.toFixed(1)} ${(y - temper[blade](i)).toFixed(1)}`
  })
  return `M${line.join('L')} L1548 -34 C1530 -10 1504 2 1470 7 Q1000 25 474 23z`
}

const steel = 'M474 -21 Q1050 -13 1550 -36 C1532 -10 1504 2 1470 7 Q1000 25 474 23z'

export function Sword({ blade, sheathed = false }: { blade: DrawnBlade; sheathed?: boolean }) {
  const id = useId()
  const Grip = grips[blade]
  const Guard = guards[blade]
  return (
    <g>
      <defs>
        <linearGradient id={`${id}steel`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--steel-dark)" />
          <stop offset=".34" stopColor="var(--steel)" />
          <stop offset=".4" stopColor="var(--steel-dark)" />
          <stop offset="1" stopColor="var(--steel)" />
        </linearGradient>
        <linearGradient id={`${id}round`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--canvas)" stopOpacity=".5" />
          <stop offset=".3" stopColor="var(--text)" stopOpacity=".14" />
          <stop offset=".6" stopColor="var(--canvas)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--canvas)" stopOpacity=".62" />
        </linearGradient>
        <linearGradient id={`${id}glint`}>
          <stop offset="0" stopColor="var(--text)" stopOpacity="0" />
          <stop offset=".5" stopColor="var(--text)" stopOpacity=".85" />
          <stop offset="1" stopColor="var(--text)" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}grip`}>
          <path d={gripOutline} />
        </clipPath>
        <clipPath id={`${id}blade`}>
          <path d={steel} />
        </clipPath>
      </defs>

      <g className={sheathed ? 'sword-sheathing' : undefined}>
        <g clipPath={`url(#${id}blade)`}>
          <path d={steel} fill={`url(#${id}steel)`} />
          <path d={temperPath(blade)} fill="var(--steel-light)" />
          <path d="M474 -5 Q1040 3 1468 -14 L1548 -35" fill="none" stroke="var(--steel-light)" strokeWidth="1.5" />
          <path d="M1468 -31 V9" stroke="var(--steel-dark)" strokeWidth="1.5" />
          {!sheathed && <path className="glint" d="M380 -50 H520 L470 50 H330z" fill={`url(#${id}glint)`} />}
        </g>
        <path d="M440 -23 H494 L502 -19 V24 L494 25 H440z" fill="var(--accent-2)" />
        <path d="M494 -21 V24 M440 -8 H494 M452 -22 V24" stroke="var(--iron)" strokeWidth="1.5" opacity=".5" />

        <g className="guard-edge" transform="translate(434 0) scale(.42 .98)">
          <Guard />
        </g>
        <g transform="translate(424 0) scale(.42 .98)">
          <Guard />
        </g>

        {blade === 'magatsumi' ? <Grip /> : <g clipPath={`url(#${id}grip)`}><Grip /></g>}
        <path d={gripOutline} fill={`url(#${id}round)`} />
        <path d="M392 -30 H418 C424 -20 424 20 418 30 H392 C398 20 398 -20 392 -30z" fill="var(--iron)" stroke="var(--accent-2)" strokeWidth="2.5" />
        {pommels[blade]}
      </g>

      {sheathed && (
        <g>
          <path d="M456 -31 Q1040 -23 1556 -46 C1580 -42 1580 -6 1556 0 Q1040 38 456 33z" fill="var(--iron)" stroke="var(--iron-light)" strokeWidth="2" />
          <path d="M470 -20 Q1040 -12 1552 -35" fill="none" stroke="var(--iron-light)" strokeWidth="4" strokeLinecap="round" opacity=".8" />
          <path d="M456 -33 H486 V35 H456z M610 -31 H640 V35 H610z" fill="var(--accent-2)" />
          <path d="M534 -34 H546 V37 H534z M552 -34 H564 V37 H552z M570 -34 H582 V37 H570z" fill="var(--accent)" />
          <path d="M558 34 C540 66 566 84 540 116 L554 112 L560 120 C580 88 556 66 572 36z M566 34 C584 58 596 74 590 104 L602 98 L610 104 C614 74 596 54 580 34z" fill="var(--accent)" opacity=".85" />
          <Goldfish transform="translate(900 5) scale(.52)" />
          <Goldfish transform="translate(1046 1) scale(.42)" body="var(--accent-2)" fins="var(--accent-2)" />
        </g>
      )}
    </g>
  )
}
