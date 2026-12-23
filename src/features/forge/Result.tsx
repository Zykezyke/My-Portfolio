import { useEffect, useRef } from 'react'
import { bladeNames } from '../../content/sections'
import { techniques } from '../../content/techniques'
import { traits, type ForgeResult } from './result'
import { readings, techniqueNotes, traitNames } from './results'
import { bladeTraits, rank } from './scoring'

export function Result({ result, onAgain }: { result: ForgeResult; onAgain: () => void }) {
  const { blade } = result
  const heading = useRef<HTMLHeadingElement>(null)
  const technique = techniques[blade].find(({ id }) => id === result.technique)!

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  return (
    <div data-tipsy={blade === 'kumeyuri' ? '' : undefined}>
      <h1 id="page-title" ref={heading} tabIndex={-1} className="font-display font-black outline-none">
        <span className="quiet block w-fit font-sans text-2xl leading-normal font-semibold">Your blade is</span>
        <span className="forge-name block text-accent">{bladeNames[blade]}</span>
      </h1>
      <div className="quiet mt-6 max-w-[44ch]">
        <p className="text-xl">{readings[blade]}</p>
        <h2 className="mt-6 text-4xl leading-none">{technique.name}</h2>
        <p className="mt-2">{techniqueNotes[result.technique]}</p>
      </div>
      <div className="mt-8 flex flex-wrap gap-4">
        <button type="button" className="button button-primary" onClick={onAgain}>
          Forge another
        </button>
        <a className="button bg-ground" href={`/trial?blade=${blade}`}>
          Fight with {bladeNames[blade]}
        </a>
        <a className="button bg-ground" href="/">
          Go to the portfolio
        </a>
      </div>
    </div>
  )
}

/** Shows how the answers led to the blade. */
export function Reasons({ result }: { result: ForgeResult }) {
  const { blade, traits: scores } = result
  const deciding = bladeTraits[blade]
  const [first, second, third] = deciding.map((trait) => traitNames[trait].toLowerCase())
  const next = rank(scores).find((other) => other.blade !== blade)!
  return (
    <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_1.35fr]">
      <div>
        <h2 className="forge-heading">Why {bladeNames[blade]}</h2>
        <p className="mt-4 max-w-[46ch]">
          Every answer adds points to three of seven traits, and each blade is tied to three. You got the blade whose three
          came out highest together: {first}, {second} and {third}.
        </p>
        <p className="mt-4 max-w-[46ch]">
          {bladeNames[next.blade]} came second. The same answers always forge the same blade.
        </p>
      </div>
      <dl className="grid content-start gap-4">
        {traits.map((trait) => {
          const decides = deciding.includes(trait)
          return (
            <div key={trait} className="trait" data-decides={decides}>
              <dt>{traitNames[trait]}</dt>
              <dd>{scores[trait]}</dd>
              <svg viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true">
                <rect width="100" height="1" className="trait-track" />
                <rect width={scores[trait]} height="1" className="trait-fill" />
              </svg>
            </div>
          )
        })}
      </dl>
    </div>
  )
}
