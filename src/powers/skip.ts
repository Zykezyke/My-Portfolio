import type { Spot } from './kit'

/* Two quick clicks or taps on empty space skip the opening that is playing. */

/** Milliseconds between the two, and how far apart they may be in pixels. */
const QUICK = 400
const NEAR = 40
/** Pixels a press may wander before it counts as a drag. */
const STEADY = 10

/** What a visitor presses for its own sake. Everything else is empty space, text included. */
const USED = 'a, button, input, select, textarea, label, summary, video, audio, iframe, dialog, [role="button"], [role="dialog"], [contenteditable], [tabindex]:not([tabindex="-1"]), .hilt, .motion-control'

interface Skips {
  /** Ends what is playing. `at` is where in the window it was asked for. */
  skip: (at: Spot) => void
  /** Whether something is hidden behind the opening right now. It counts as empty space, and can't be clicked by accident. */
  hides?: (el: Element) => boolean
}

/**
 * Listens for two quick clicks or taps on empty space, while there is something to skip:
 *
 *   const skips = watchSkips({ skip: () => endOpening() })
 *   skips.ready(true)    an opening has begun
 *   skips.ready(false)   it is over, so clicks do nothing special again
 *   skips.stop()         the page is closing
 */
export const watchSkips = ({ skip, hides = () => false }: Skips) => {
  let ready = false
  /** The press going on now, if it began on empty space. */
  let press: Spot | null = null
  /** The click before this one. */
  let last: (Spot & { when: number }) | null = null
  /** Whether the click that follows this press is swallowed. */
  let swallow = false

  const spot = ({ clientX: x, clientY: y }: MouseEvent): Spot => ({ x, y })
  const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y)

  const down = (event: PointerEvent) => {
    const { target, isPrimary, button } = event
    press = null
    swallow = ready && target instanceof Element && hides(target)
    if (!ready || !isPrimary || button || !(target instanceof Element) || (!swallow && target.closest(USED))) {
      last = null
      return
    }
    press = spot(event)
  }
  const up = (event: PointerEvent) => {
    const at = spot(event)
    const steady = press !== null && apart(press, at) < STEADY
    press = null
    if (!ready || !steady) {
      last = null
      return
    }
    const when = event.timeStamp
    if (!last || when - last.when > QUICK || apart(last, at) > NEAR) {
      last = { ...at, when }
      return
    }
    last = null
    // What was behind the opening is about to appear under the pointer
    swallow = true
    skip(at)
  }
  // The browser has taken the touch over, to scroll or zoom
  const cancel = () => {
    press = last = null
  }
  // A double click would otherwise select a word, and a press would focus what can't be seen
  const mouse = (event: MouseEvent) => {
    if (swallow || (ready && press && event.detail > 1)) event.preventDefault()
  }
  const click = (event: MouseEvent) => {
    // Keyboards and scripts click without a pointer, and always mean it
    if (!swallow || !event.detail) return
    swallow = false
    event.preventDefault()
    event.stopPropagation()
  }

  // Ahead of everything on the page
  const listening = new AbortController()
  const early = { capture: true, signal: listening.signal }
  window.addEventListener('pointerdown', down, early)
  window.addEventListener('pointerup', up, early)
  window.addEventListener('pointercancel', cancel, early)
  window.addEventListener('mousedown', mouse, early)
  window.addEventListener('click', click, early)

  const setReady = (next: boolean) => {
    if (next === ready) return
    ready = next
    // Also stops phones from zooming in on the second tap. See motion.css
    document.documentElement.toggleAttribute('data-skippable', next)
    if (!next) last = null
  }
  return {
    ready: setReady,
    stop() {
      setReady(false)
      listening.abort()
    },
  }
}
