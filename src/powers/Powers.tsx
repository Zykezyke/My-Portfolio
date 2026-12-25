import { useEffect, useRef, useState } from 'react'
import type { Place, startPowers } from './engine'
import { SoundSets, SoundToggle } from '../sound/SoundToggle'
import { startSoundWithSwipe } from '../sound/firstSwipe'
import { onSound, prepare, setIsOn, soundState } from '../sound/sound'
import { choices, loadChoice, pickMotion, readSpecs, saveChoice, stepDown, type Choice, type Motion } from './motion'

const labels: Record<Motion, string> = { full: 'full', reduced: 'reduced', none: 'none' }

/** Milliseconds a browser gets to allow sound by itself, and then the visitor to press something. */
const ASKS = 600
const WAITS = 3500

/** Whether the first opening would play in silence, though the visitor wants to hear it. */
const silent = () => soundState() === 'waiting' && setIsOn('openings')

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
  // Only the portfolio waits for a press before its first opening. The Forge and the game ask for one of their own
  const [held, setHeld] = useState(() => !places && motion !== 'none' && silent())
  const holding = useRef(held)
  const [asking, setAsking] = useState(false)

  useEffect(() => {
    // The portfolio asks for its own as the visitor gets to them
    const openings = places?.flatMap(({ blade, sound = blade }) => (typeof sound === 'string' ? [sound] : []))
    if (openings) prepare(openings)
  }, [places])

  useEffect(() => {
    let gone = false
    // Loaded separately so the page's text and links never wait for the artwork
    void import('./engine').then(({ startPowers }) => {
      if (gone || !canvas.current || !front.current) return
      powers.current = startPowers(canvas.current, front.current, wanted.current, () => setFitting(stepDown), places, end, holding.current)
    })
    return () => {
      gone = true
      powers.current?.stop()
      powers.current = null
    }
  }, [places, end])

  useEffect(() => (places ? undefined : startSoundWithSwipe()), [places])

  useEffect(() => {
    if (!held) return
    const go = () => {
      holding.current = false
      powers.current?.go()
      setHeld(false)
    }
    const heard = () => !silent() && go()
    const ask = window.setTimeout(() => setAsking(true), ASKS)
    // Nobody has to press anything to see the page
    const late = window.setTimeout(go, ASKS + WAITS)
    const unheard = onSound(heard)
    heard()
    window.addEventListener('scroll', go, { passive: true })
    window.addEventListener('wheel', go, { passive: true })
    return () => {
      window.clearTimeout(ask)
      window.clearTimeout(late)
      unheard()
      window.removeEventListener('scroll', go)
      window.removeEventListener('wheel', go)
    }
  }, [held])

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
      {held && asking && motion !== 'none' && (
        <button type="button" className="begin">
          Press anywhere to begin
        </button>
      )}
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
