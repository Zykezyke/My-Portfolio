import { useSyncExternalStore } from 'react'
import { onSound, play, setSound, soundIsOn } from './sound'

/** Turns the site's sound on and off. It starts off, and the choice is remembered. */
export function SoundToggle() {
  const on = useSyncExternalStore(onSound, soundIsOn, () => false)
  return (
    <button type="button" className="sound-toggle" data-on={on} aria-label={`Sound: ${on ? 'on' : 'off'}`} onClick={() => void setSound(!on).then(() => play('tap'))}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
        <path d={on ? 'M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'} />
      </svg>
      <span aria-hidden="true">{on ? 'On' : 'Off'}</span>
    </button>
  )
}
