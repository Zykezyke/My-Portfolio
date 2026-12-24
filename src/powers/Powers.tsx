import { useEffect, useRef, useState } from 'react'
import type { Place, startPowers } from './engine'
import { SoundSets, SoundToggle } from '../sound/SoundToggle'
import { sections } from '../content/sections'
import { prepare, prepareLater } from '../sound/sound'
import { choices, loadChoice, pickMotion, readSpecs, saveChoice, stepDown, type Choice, type Motion } from './motion'

const labels: Record<Motion, string> = { full: 'full', reduced: 'reduced', none: 'none' }

/**
 * The blades' powers, drawn around the content, with a control for how much they move.
 * `places` has to keep its identity between renders. Left out, it is the portfolio's sections.
 * `end` selects what comes after the last one.
 */
export function Powers({ places, end }: { places?: readonly Place[]; end?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const front = useRef<HTMLCanvasElement>(null)
  const powers = useRef<ReturnType<typeof startPowers> | null>(null)
  const [choice, setChoice] = useState<Choice>(loadChoice)
  const [fitting, setFitting] = useState<Motion>(() => pickMotion(readSpecs()))
  const motion = choice === 'auto' ? fitting : choice
  const wanted = useRef(motion)

  useEffect(() => {
    const shown: readonly Place[] = places ?? sections
    prepare(shown.flatMap(({ blade, sound = blade }) => (typeof sound === 'string' ? [sound] : [])))
    prepareLater(shown.map(({ blade }) => `${blade}-loop`))
  }, [places])

  useEffect(() => {
    let gone = false
    // Loaded separately so the page's text and links never wait for the artwork
    void import('./engine').then(({ startPowers }) => {
      if (gone || !canvas.current || !front.current) return
      powers.current = startPowers(canvas.current, front.current, wanted.current, () => setFitting(stepDown), places, end)
    })
    return () => {
      gone = true
      powers.current?.stop()
      powers.current = null
    }
  }, [places, end])

  useEffect(() => {
    wanted.current = motion
    powers.current?.setMotion(motion)
    document.documentElement.dataset.motion = motion
  }, [motion])

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const follow = () => setFitting(pickMotion(readSpecs()))
    query.addEventListener('change', follow)
    return () => query.removeEventListener('change', follow)
  }, [])

  return (
    <>
      <div className="powers-page">
        <canvas ref={canvas} className="powers" aria-hidden="true" />
        {/* Black until the artwork loads, so the intro's opening starts from a black screen */}
        <canvas ref={front} className="powers powers-front" data-waiting="" aria-hidden="true" />
      </div>
      <aside aria-label="Motion and sound settings" className="motion-control">
        <SoundToggle />
        <SoundSets />
        <select
          aria-label="Motion"
          value={choice}
          onChange={(event) => {
            const next = event.target.value as Choice
            setChoice(next)
            saveChoice(next)
          }}
        >
          {choices.map((value) => (
            <option key={value} value={value}>
              Motion: {value === 'auto' ? `auto (${labels[fitting]})` : labels[value]}
            </option>
          ))}
        </select>
      </aside>
    </>
  )
}
