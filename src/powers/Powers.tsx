import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Place, startPowers } from './engine'
import { SoundSets, SoundToggle } from '../sound/SoundToggle'
import { useNarrow } from '../hooks/useNarrow'
import { startSoundWithSwipe } from '../sound/firstSwipe'
import { LoadingBar } from '../components/LoadingBar'
import { sections } from '../content/sections'
import { whenReady } from './ready'
import { choices, loadChoice, pickMotion, readSpecs, saveChoice, stepDown, type Choice, type Motion } from './motion'

const labels: Record<Motion, string> = { full: 'full', reduced: 'reduced', none: 'none' }

/** The files heard as the section on screen opens. */
const soundsOf = (places: readonly Place[]) => {
  const place = places.find(({ id }) => (document.getElementById(id)?.getBoundingClientRect().bottom ?? 0) > window.innerHeight / 2) ?? places[0]
  const sound = place?.sound ?? place?.blade
  return typeof sound === 'string' ? [sound] : (sound?.files ?? [])
}

/**
 * The blades' powers, drawn around the content, with a control for how much they move.
 * `places` has to keep its identity between renders. Left out, it is the portfolio's sections.
 * `end` selects what comes after the last one. The first opening plays once everything it needs has loaded, and
 * nothing begins while the page is `waiting` for something of its own.
 */
export function Powers({ places, end, waiting = false }: { places?: readonly Place[]; end?: string; waiting?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const front = useRef<HTMLCanvasElement>(null)
  const powers = useRef<ReturnType<typeof startPowers> | null>(null)
  const [choice, setChoice] = useState<Choice>(loadChoice)
  const [fitting, setFitting] = useState<Motion>(() => pickMotion(readSpecs()))
  const motion = choice === 'auto' ? fitting : choice
  const wanted = useRef(motion)
  const narrow = useNarrow()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (waiting) return
    let gone = false
    let loaded = false
    // Loaded separately so the page's text and links never wait for the artwork
    const artwork = import('./engine').then(({ startPowers }) => {
      if (gone || !canvas.current || !front.current) return
      powers.current = startPowers(canvas.current, front.current, wanted.current, () => setFitting(stepDown), places, end, !loaded)
    })
    artwork.catch(() => {
      // The page does without
      delete front.current?.dataset.waiting
      document.documentElement.dataset.powers = ''
    })
    void whenReady(() => (wanted.current === 'none' ? [] : soundsOf(places ?? sections)), artwork).then(() => {
      if (gone) return
      loaded = true
      powers.current?.go()
      setLoading(false)
    })
    return () => {
      gone = true
      powers.current?.stop()
      powers.current = null
    }
  }, [places, end, waiting])

  useEffect(() => (places ? undefined : startSoundWithSwipe()), [places])

  // Before the first paint, or the page would show for a moment and then be covered
  useLayoutEffect(() => {
    document.documentElement.dataset.motion = motion
  }, [motion])
  useEffect(() => {
    wanted.current = motion
    powers.current?.setMotion(motion)
  }, [motion])

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const follow = () => setFitting(pickMotion(readSpecs()))
    query.addEventListener('change', follow)
    return () => query.removeEventListener('change', follow)
  }, [])

  const picker = (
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
  )

  return (
    <>
      <div className="powers-page">
        <canvas ref={canvas} className="powers" aria-hidden="true" />
        {/* Black until the artwork loads, so the intro's opening starts from a black screen */}
        <canvas ref={front} className="powers powers-front" data-waiting="" aria-hidden="true" />
      </div>
      {loading && motion !== 'none' && <LoadingBar />}
      <aside aria-label="Motion and sound settings" className="motion-control">
        <SoundToggle />
        {narrow ? <SoundSets label="Sound and motion settings">{picker}</SoundSets> : <SoundSets />}
        {!narrow && picker}
      </aside>
    </>
  )
}
