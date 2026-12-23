import { traits, type Trait, type Traits } from './result'
import { traitNames } from './results'

/** All seven traits as bars, with the ones in `strong` picked out. */
export function TraitBars({ scores, strong, className = '' }: { scores: Traits; strong: readonly Trait[]; className?: string }) {
  return (
    <dl className={`grid content-start ${className}`}>
      {traits.map((trait) => (
        <div key={trait} className="trait" data-decides={strong.includes(trait)}>
          <dt>{traitNames[trait]}</dt>
          <dd>{scores[trait]}</dd>
          <div className="trait-track" aria-hidden="true">
            <div style={{ transform: `scaleX(${scores[trait] / 100})` }} />
          </div>
        </div>
      ))}
    </dl>
  )
}
