import { useEffect, useRef, useState } from 'react'
import type { startPowers } from './engine'
import { SoundToggle } from '../sound/SoundToggle'
import { choices, loadChoice, pickMotion, readSpecs, saveChoice, stepDown, type Choice, type Motion } from './motion'

const labels: Record<Motion, string> = { full: 'full', reduced: 'reduced', none: 'none' }

/** The blades' powers, drawn around the content, with a control for how much they move. */
export function Powers() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const front = useRef<HTMLCanvasElement>(null)
  const powers = useRef<ReturnType<typeof startPowers> | null>(null)
  const [choice, setChoice] = useState<Choice>(loadChoice)
  const [fitting, setFitting] = useState<Motion>(() => pickMotion(readSpecs()))
  const motion = choice === 'auto' ? fitting : choice
  const wanted = useRef(motion)

  useEffect(() => {
    let gone = false
    // Loaded separately so the page's text and links never wait for the artwork
    void import('./engine').then(({ startPowers }) => {
      if (gone || !canvas.current || !front.current) return
      powers.current = startPowers(canvas.current, front.current, wanted.current, () => setFitting(stepDown))
    })
    return () => {
      gone = true
      powers.current?.stop()
      powers.current = null
    }
  }, [])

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
