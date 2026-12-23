import type { CSSProperties } from 'react'

/* The unfinished sword that lies along the cut while the questions are answered: a bare tang and
   raw steel, one length longer for each answer. The end just forged is still hot. */

const LENGTH = 2350
const STEEL = `M46 -13 L470 -19 H${LENGTH - 90} C${LENGTH - 40} -17 ${LENGTH - 12} -8 ${LENGTH} 4 C${LENGTH - 40} 14 ${LENGTH - 80} 19 ${LENGTH - 110} 20 H470 L46 14z`

export function Blank({ done, of }: { done: number; of: number }) {
  return (
    <div className="divider" aria-hidden="true">
      <div className="cut-edge">
        <div data-blade="kumeyuri" />
      </div>
      <div className="divider-sword blank" style={{ '--forged': done / of } as CSSProperties}>
        <svg viewBox={`-10 -140 ${LENGTH} 280`}>
          <path d={STEEL} fill="#8f939c" stroke="var(--canvas)" strokeWidth="3" />
          {/* Hammer marks */}
          <path
            d={Array.from({ length: 30 }, (_, i) => `M${500 + i * 60} ${-12 + (i % 3) * 7} q16 ${i % 2 ? 6 : -5} 34 2`).join('')}
            fill="none"
            stroke="#5a5e68"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="M46 -13 L470 -19 V20 L46 14z" fill="#5a5e68" />
          <circle cx="210" cy="0" r="7" fill="var(--canvas)" />
        </svg>
        <svg viewBox={`-10 -140 ${LENGTH} 280`} className="blank-hot">
          <path d={STEEL} fill="#e0662f" stroke="var(--canvas)" strokeWidth="3" />
        </svg>
        <svg viewBox={`-10 -140 ${LENGTH} 280`} className="blank-white">
          <path d={STEEL} fill="#f6d38a" stroke="var(--canvas)" strokeWidth="3" />
        </svg>
      </div>
    </div>
  )
}
