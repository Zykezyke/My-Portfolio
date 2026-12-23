import { useEffect, useRef, useState } from 'react'

const REDUCED = '(prefers-reduced-motion: reduce)'

/** The blades' powers, drawn behind the content, with a control to stop them. */
export function Powers() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const front = useRef<HTMLCanvasElement>(null)
  const powers = useRef<{ setMoving: (moving: boolean) => void; stop: () => void } | null>(null)
  const [moving, setMoving] = useState(() => !window.matchMedia(REDUCED).matches)
  const wanted = useRef(moving)

  useEffect(() => {
    let gone = false
    // Loaded separately so the page's text and links never wait for the artwork
    void import('./engine').then(({ startPowers }) => {
      if (!gone && canvas.current && front.current) powers.current = startPowers(canvas.current, front.current, wanted.current)
    })
    return () => {
      gone = true
      powers.current?.stop()
      powers.current = null
    }
  }, [])

  useEffect(() => {
    wanted.current = moving
    powers.current?.setMoving(moving)
    document.documentElement.dataset.motion = moving ? 'on' : 'off'
  }, [moving])

  useEffect(() => {
    const query = window.matchMedia(REDUCED)
    const follow = () => setMoving(!query.matches)
    query.addEventListener('change', follow)
    return () => query.removeEventListener('change', follow)
  }, [])

  return (
    <>
      <canvas ref={canvas} className="powers" aria-hidden="true" />
      {/* Black until the artwork loads, so the intro's opening starts from a black screen */}
      <canvas ref={front} className="powers powers-front" data-waiting="" aria-hidden="true" />
      <button type="button" className="button motion-toggle" onClick={() => setMoving(!moving)}>
        <svg viewBox="0 0 12 12" className="size-3" fill="currentColor" aria-hidden="true">
          <path d={moving ? 'M1 0h3.5v12H1zM7.5 0H11v12H7.5z' : 'M1 0l11 6-11 6z'} />
        </svg>
        <span className="max-md:sr-only">{moving ? 'Pause motion' : 'Play motion'}</span>
      </button>
    </>
  )
}
