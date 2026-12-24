import { useId } from 'react'
import type { Blade } from '../../content/sections'
import { steps } from './shapes'
import { Sword } from './Sword'

/** Leaves 150 units at the right for the scabbard to slide into. Matches `.rack-saya` in blog.css. */
const FRAME = 2500
const MOUTH = 478

/** Koyoi is a wakizashi, so its scabbard is shorter too. */
const tips: Partial<Record<Blade, number>> = { koyoi: 1520 }

interface SheathedSwordProps {
  blade: Blade
  /** Where the scabbard ends, in drawing units. The sword reaches almost as far. */
  tip?: number
  /** Width of the drawing. */
  frame?: number
  className?: string
}

/** A blade resting in its scabbard. CSS slides the scabbard off it, showing the steel. */
export function SheathedSword({ blade, tip = tips[blade] ?? 2310, frame = FRAME, className = 'rack-sword' }: SheathedSwordProps) {
  const clip = useId()
  const body = `M${MOUTH} -30 H${tip - 60} C${tip - 14} -28 ${tip} -14 ${tip} 4 C${tip} 24 ${tip - 14} 33 ${tip - 60} 34 H${MOUTH}z`
  return (
    <div className={className} aria-hidden="true">
      <Sword blade={blade} length={tip - 40} frame={frame} />
      <svg viewBox={`-10 -140 ${frame} 280`} className="rack-saya" data-blade={blade}>
        <clipPath id={clip}>
          <path d={body} />
        </clipPath>
        <path d={body} fill="var(--saya)" stroke="var(--saya-line)" strokeWidth="3" />
        {/* Lacquer: one long highlight, and hatching towards the edge */}
        <path d={`M${MOUTH + 60} -16 H${tip - 380} M${tip - 340} -16 H${tip - 240}`} stroke="var(--saya-line)" strokeWidth="4" strokeLinecap="round" />
        <g clipPath={`url(#${clip})`} stroke="var(--saya-line)" strokeWidth="1.6" opacity=".55">
          {steps(MOUTH + 320, tip - 60, 26).map((x) => (
            <path key={x} d={`M${x} 40 L${x + 20} ${14 - ((x * 7) % 9)}`} />
          ))}
        </g>
        {/* The mouth, the end cap and the knob the cord runs through */}
        <path d={`M${MOUTH - 4} -35 H${MOUTH + 34} V39 H${MOUTH - 4}z M${tip - 74} -34 C${tip - 10} -34 ${tip + 6} -16 ${tip + 6} 4 C${tip + 6} 28 ${tip - 10} 38 ${tip - 74} 38 C${tip - 60} 16 ${tip - 60} -12 ${tip - 74} -34z`} fill="var(--metal)" stroke="var(--metal-dark)" strokeWidth="3" />
        {/* Cord in the blade's own color, tied and left hanging */}
        <g fill="none" stroke="var(--accent)" strokeWidth="9" strokeLinecap="round">
          {steps(MOUTH + 150, MOUTH + 206, 14).map((x) => (
            <path key={x} d={`M${x} -34 C${x + 6} -12 ${x + 6} 14 ${x} 38`} />
          ))}
          <path d={`M${MOUTH + 178} 36 C${MOUTH + 168} 70 ${MOUTH + 214} 78 ${MOUTH + 204} 116 M${MOUTH + 180} 36 C${MOUTH + 210} 62 ${MOUTH + 150} 76 ${MOUTH + 166} 104`} strokeWidth="6" />
        </g>
      </svg>
    </div>
  )
}
