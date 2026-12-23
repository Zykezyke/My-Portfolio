import { bladeNames } from '../../content/sections'
import { techniques } from '../../content/techniques'
import type { Question } from './questions'
import { bladeTraits, forge, tally } from './scoring'
import { TraitBars } from './TraitBars'

/** The visitor's traits so far, and the blade they would get if they stopped here. */
export function Tracker({ questions, answers }: { questions: readonly Question[]; answers: readonly number[] }) {
  const scores = tally(questions, answers)
  const { blade, technique } = forge(scores)
  return (
    <section aria-label="Your traits so far" className="tracker">
      <p className="text-base font-semibold">
        {answers.length === 0 ? (
          'Answer a question to see your traits move'
        ) : (
          <>
            Right now: <span className="text-accent">{bladeNames[blade]}</span>, {techniques[blade].find(({ id }) => id === technique)!.name}
          </>
        )}
      </p>
      <TraitBars scores={scores} strong={answers.length ? bladeTraits[blade] : []} className="tracker-bars" />
    </section>
  )
}
