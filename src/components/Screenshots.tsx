import { useEffect, useRef, useState, type CSSProperties } from 'react'

interface Screen {
  src: string
  alt: string
  caption: string
}

/** Milliseconds each picture stays in the middle. */
const STAY = 3500

/**
 * A row of screenshots on wide screens. On narrow ones it is a carousel that turns by itself while
 * it is on screen, and that visitors can swipe, step through or pause. It never turns by itself
 * when motion is off.
 */
export function Screenshots({ label, screens }: { label: string; screens: readonly Screen[] }) {
  const [current, setCurrent] = useState(0)
  const [paused, setPaused] = useState(false)
  const [seen, setSeen] = useState(false)
  const frame = useRef<HTMLDivElement>(null)
  const swipe = useRef<number | null>(null)
  const count = screens.length
  const turn = (by: number) => setCurrent((now) => (now + by + count) % count)

  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => setSeen(entry!.isIntersecting), { threshold: 0.5 })
    watcher.observe(frame.current!)
    return () => watcher.disconnect()
  }, [])

  // Starts over with every picture, so a visitor's own choice gets its full time too
  useEffect(() => {
    if (paused || !seen) return
    const timer = window.setInterval(() => {
      if (document.documentElement.dataset.motion !== 'none') setCurrent((now) => (now + 1) % count)
    }, STAY)
    return () => window.clearInterval(timer)
  }, [current, paused, seen, count])

  return (
    <div ref={frame} role="group" aria-roledescription="carousel" aria-label={label} className="mt-14">
      <ul
        className="screens"
        onPointerDown={(event) => (swipe.current = event.clientX)}
        onPointerCancel={() => (swipe.current = null)}
        onPointerUp={(event) => {
          const moved = swipe.current === null ? 0 : event.clientX - swipe.current
          swipe.current = null
          if (Math.abs(moved) > 36) turn(moved < 0 ? 1 : -1)
        }}
      >
        {screens.map(({ src, alt, caption }, i) => {
          // How far round it is from the middle, going whichever way is shorter
          const place = ((i - current + count + Math.floor(count / 2)) % count) - Math.floor(count / 2)
          return (
            <li key={caption} data-away={Math.min(2, Math.abs(place))} style={{ '--place': place } as CSSProperties}>
              <figure>
                <img src={src} alt={alt} width={480} height={932} loading="lazy" draggable={false} className="w-full rounded-2xl border border-divider" />
                <figcaption className="mt-3 text-base text-muted max-lg:text-center">{caption}</figcaption>
              </figure>
            </li>
          )
        })}
      </ul>
      <div className="mt-4 flex items-center justify-center gap-2 lg:hidden">
        <button type="button" className="button carousel-button" aria-label="Previous screenshot" onClick={() => turn(-1)}>
          <Icon d="M15 5 L8 12 L15 19" />
        </button>
        <p className="w-16 text-center font-mono text-sm text-muted">
          {current + 1} of {count}
        </p>
        <button type="button" className="button carousel-button" aria-label="Next screenshot" onClick={() => turn(1)}>
          <Icon d="M9 5 L16 12 L9 19" />
        </button>
        <button type="button" className="button carousel-button" aria-label={paused ? 'Play screenshots' : 'Pause screenshots'} onClick={() => setPaused(!paused)}>
          <Icon d={paused ? 'M8 5 L18 12 L8 19z' : 'M8 5 V19 M16 5 V19'} />
        </button>
      </div>
    </div>
  )
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}
