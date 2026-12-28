import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { siteSets, type SoundSet } from './sets'
import { onSound, setIsOn, soundIsOn, soundState, switchSet, toggleSound } from './sound'

export function Speaker({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
      <path d={on ? 'M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'} />
    </svg>
  )
}

const labels = { on: 'Sound on', off: 'Sound off', waiting: 'Start sound' }

/** Turns all of the page's sound on and off. It starts on, and the choice is remembered. Until the browser allows sound, it offers to start it. */
export function SoundToggle() {
  const state = useSyncExternalStore(onSound, soundState, () => 'waiting' as const)
  return (
    <button type="button" className="sound-toggle" data-state={state} aria-label={state === 'waiting' ? 'Start sound' : `Sound: ${state}`} onClick={() => void toggleSound()}>
      <Speaker on={state === 'on'} />
      <span aria-hidden="true">{labels[state]}</span>
    </button>
  )
}

/** Whether one set of sounds is on, and how to switch it. */
export const useSet = (set: SoundSet) => [useSyncExternalStore(onSound, () => setIsOn(set)), (next: boolean) => switchSet(set, next)] as const

function SetSwitch({ set, label, disabled }: { set: SoundSet; label: string; disabled: boolean }) {
  const [on, change] = useSet(set)
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(event) => change(event.target.checked)} />
      {label}
    </label>
  )
}

/** Opens a small panel for turning sets of sounds on and off, and whatever else it is given. Goes beside the toggle, inside `.motion-control`. */
export function SoundSets({ sets = siteSets, label = 'Choose sounds', children }: { sets?: Partial<Record<SoundSet, string>>; label?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const all = useSyncExternalStore(onSound, soundIsOn)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    const onPointer = (event: PointerEvent) => {
      const to = event.target as Node
      if (!panel.current?.contains(to) && !button.current?.contains(to)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  return (
    <>
      <button ref={button} type="button" className="sound-toggle" aria-label={label} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 8h9M19 8h1M4 16h1M11 16h9" />
          <circle cx="16" cy="8" r="2.5" />
          <circle cx="8" cy="16" r="2.5" />
        </svg>
      </button>
      <div ref={panel} id={id} role="group" aria-label={children ? label : 'Sounds you hear'} className="sound-sets" hidden={!open}>
        {!all && <p>All sound is off.</p>}
        {(Object.entries(sets) as [SoundSet, string][]).map(([set, name]) => (
          <SetSwitch key={set} set={set} label={name} disabled={!all} />
        ))}
        {children}
      </div>
    </>
  )
}
