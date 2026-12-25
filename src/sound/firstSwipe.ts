import { onSound, soundState } from './sound'

/** Pixels a finger moves before it is a swipe. */
const STEADY = 8
/** Milliseconds a let-go page takes to lose most of its speed, much as phones do it. */
const GLIDE = 325
/** Milliseconds of the swipe's end that its speed is taken from. */
const RECENT = 80

/**
 * Phones let a page make sound after a tap, but not after a swipe the browser scrolls with, so someone who
 * only scrolls would hear nothing. While sound waits, the page scrolls for the finger itself, which makes the
 * first swipe count as well. From then on the browser scrolls again. Returns how to stop.
 */
export const startSoundWithSwipe = () => {
  const html = document.documentElement
  let finger: { id: number; y: number; moved: boolean; trail: { y: number; when: number }[] } | null = null
  let frame = 0
  const scroll = (top: number) => window.scrollBy({ top, behavior: 'instant' })
  const rest = () => cancelAnimationFrame(frame)

  const down = (event: PointerEvent) => {
    rest()
    // More than one finger is not a swipe, and one on the first screen only begins the opening
    const begins = event.target instanceof Element && event.target.closest('.begin')
    const ours = event.pointerType === 'touch' && event.isPrimary && !begins && html.hasAttribute('data-first-swipe')
    finger = ours ? { id: event.pointerId, y: event.clientY, moved: false, trail: [{ y: event.clientY, when: event.timeStamp }] } : null
  }
  const move = (event: PointerEvent) => {
    if (!finger || event.pointerId !== finger.id) return
    if (!finger.moved && Math.abs(event.clientY - finger.y) < STEADY) return
    finger.moved = true
    scroll(finger.y - event.clientY)
    finger.y = event.clientY
    finger.trail = [...finger.trail.filter(({ when }) => event.timeStamp - when < RECENT), { y: event.clientY, when: event.timeStamp }]
  }
  const up = (event: PointerEvent) => {
    if (!finger || event.pointerId !== finger.id) return
    const { moved, trail, y } = finger
    finger = null
    const from = trail.find(({ when }) => event.timeStamp - when < RECENT)
    if (!moved || !from || event.timeStamp <= from.when) return
    const speed = (from.y - y) / (event.timeStamp - from.when)
    const began = performance.now()
    let gone = 0
    const glide = () => {
      const now = speed * GLIDE * (1 - Math.exp((began - performance.now()) / GLIDE))
      // Whole pixels, or the browser would round each step away
      const step = Math.trunc(now - gone)
      gone += step
      if (step) scroll(step)
      if (performance.now() - began < GLIDE * 5) frame = requestAnimationFrame(glide)
    }
    frame = requestAnimationFrame(glide)
  }
  const cancel = () => (finger = null)

  // See motion.css. Without sound to start, the browser keeps every swipe
  const follow = () => html.toggleAttribute('data-first-swipe', soundState() === 'waiting')
  follow()
  const unheard = onSound(follow)
  const listening = new AbortController()
  const { signal } = listening
  window.addEventListener('pointerdown', down, { signal })
  window.addEventListener('pointermove', move, { signal, passive: true })
  window.addEventListener('pointerup', up, { signal })
  window.addEventListener('pointercancel', cancel, { signal })
  window.addEventListener('wheel', rest, { signal, passive: true })
  return () => {
    rest()
    unheard()
    listening.abort()
    html.removeAttribute('data-first-swipe')
  }
}
