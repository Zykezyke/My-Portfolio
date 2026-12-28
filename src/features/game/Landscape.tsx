import { useSyncExternalStore } from 'react'
import { Sign } from './Signs'

/* Phones play lying down, where there is room for the fight between the buttons. Tablets and unfolded
   phones are wide enough either way. */

export const touch = '(hover: none) and (pointer: coarse)'
const uprightPhone = `${touch} and (orientation: portrait) and (max-width: 599px)`

const watch = (query: string) => (tell: () => void) => {
  const media = matchMedia(query)
  media.addEventListener('change', tell)
  return () => media.removeEventListener('change', tell)
}
const watchUpright = watch(uprightPhone)

/** Whether this is a phone that has to be turned before the fight fits. */
export const useUpright = () => useSyncExternalStore(watchUpright, () => matchMedia(uprightPhone).matches)

type Lockable = ScreenOrientation & { lock?: (way: 'landscape') => Promise<void> }

/** Fills a phone's screen and turns it, where the browser lets a page do that. Has to follow a tap. */
export const layDown = async () => {
  if (!matchMedia(touch).matches || Math.min(screen.width, screen.height) >= 600) return
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    await (screen.orientation as Lockable).lock?.('landscape')
  } catch {
    // Not on this browser. The visitor is asked to turn it instead
  }
}
export const standUp = () => {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
}

export function TurnPhone({ onLeave }: { onLeave: () => void }) {
  return (
    <div className="trial-turn" role="alert">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <rect x="42" y="22" width="36" height="66" rx="6" />
        <path d="M54 80 h12" />
        <path d="M94 40 a44 44 0 0 1 -14 52 M80 92 l2 -13 M80 92 l13 1" />
      </svg>
      <p className="font-display">Turn your phone sideways</p>
      <p>The trial needs the wide side of the screen.</p>
      <button type="button" className="button" onClick={onLeave}>
        <Sign id="back" />
        Back
      </button>
    </div>
  )
}
