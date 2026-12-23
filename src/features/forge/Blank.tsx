import { useSyncExternalStore, type CSSProperties } from 'react'
import { Hilt } from '../../components/SectionParts'

/* The sword being forged, lying along the cut where the finished one will be. A dashed outline shows
   the whole sword. The steel fills it from the tang on, one length for each answer, and the end that
   was just forged is still hot. */

/** The drawing's full length. It is as wide as the swords that divide the portfolio's sections. */
const FRAME = 2350
/** Where the blade begins, past the grip and the guard. */
const BLADE = 470
/** The first length is already on the fire. */
const START = 230

/** Where the tip goes to stay on the screen, however narrow. The drawing's width is set by `.blank`. */
const fitting = () => {
  const { innerWidth } = window
  return Math.round((FRAME * innerWidth * 0.95) / Math.max(innerWidth * 1.03, 704))
}
const watch = (changed: () => void) => {
  window.addEventListener('resize', changed)
  return () => window.removeEventListener('resize', changed)
}

export function Blank({ done, of }: { done: number; of: number }) {
  const end = useSyncExternalStore(watch, fitting)
  const blade = `M${BLADE} -21 H${end - 120} C${end - 60} -20 ${end - 24} -12 ${end} 2 C${end - 30} 16 ${end - 70} 22 ${end - 110} 22 H${BLADE}z`
  const steel = `M60 -12 L${BLADE} -17 V-21 H${end - 120} C${end - 60} -20 ${end - 24} -12 ${end} 2 C${end - 30} 16 ${end - 70} 22 ${end - 110} 22 H${BLADE} V17 L60 13z`
  const reach = BLADE + START + (done / of) * (end - BLADE - START)
  const box = `-10 -140 ${FRAME} 280`
  return (
    <div className="divider">
      <div className="cut-edge" aria-hidden="true">
        <div data-blade="kumeyuri" />
      </div>
      <div className="divider-sword blank" style={{ '--reach': `${((reach + 10) / FRAME) * 100}%` } as CSSProperties} aria-hidden="true">
        {/* What it will become */}
        <svg viewBox={box} className="blank-plan">
          <path d={blade} />
          <path d="M6 -27 Q210 -23 404 -29 V29 Q210 23 6 27 C-4 17 -4 -17 6 -27z" />
          <ellipse cx="434" rx="30" ry="98" />
        </svg>
        <svg viewBox={box} className="blank-steel">
          <path d={steel} fill="#8f939c" stroke="#08080b" strokeWidth="3" />
          <path d={`M${BLADE} 8 H${end - 60} L${end} 2 C${end - 30} 16 ${end - 70} 22 ${end - 110} 22 H${BLADE}z`} fill="#c9ccd3" />
          <path d={`M${BLADE} -11 H${end - 110}`} stroke="#dfe1e4" strokeWidth="2" />
          {/* The bare tang, with its peg holes and file marks */}
          <path d={`M60 -12 L${BLADE} -17 V17 L60 13z`} fill="#5f636e" stroke="#08080b" strokeWidth="3" />
          <path d={Array.from({ length: 24 }, (_, i) => `M${78 + i * 15} 10 l9 -20`).join('')} stroke="#474a54" strokeWidth="2.5" />
          <circle cx="170" r="6" fill="#141519" />
          <circle cx="330" r="6" fill="#141519" />
        </svg>
        {(['red', 'orange', 'white'] as const).map((heat) => (
          <svg key={heat} viewBox={box} className={`blank-hot blank-${heat}`}>
            <path d={steel} stroke="#08080b" strokeWidth="3" />
          </svg>
        ))}
      </div>
      <Hilt blade="kumeyuri" label="Forge" />
    </div>
  )
}
