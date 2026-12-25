import { useEffect, useState } from 'react'
import type { Blade } from '../../content/sections'
import { Sign, techniqueSign, type SignId } from './Signs'
import { actionIds, actions, defaultKeys, keyFrom, takenBy, type Action, type Keys } from './controls'

const techniques = { primary: 0, secondary: 1, special: 2 } as const
const signOf = (id: Action, blade: Blade): SignId => (id === 'primary' || id === 'secondary' || id === 'special' ? techniqueSign(blade, techniques[id]) : id)

/** The keys, each of which can be changed. A key can only ever do one thing. */
export function Controls({ blade, keys, onKeys }: { blade: Blade; keys: Keys; onKeys: (keys: Keys) => void }) {
  const [asking, setAsking] = useState<Action | null>(null)
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!asking) return
    const press = (event: KeyboardEvent) => {
      // Not for the dialog or the button underneath
      event.preventDefault()
      event.stopPropagation()
      if (event.repeat) return
      if (event.code === 'Escape' || event.code === 'Tab') {
        setAsking(null)
        setNote('')
        return
      }
      const key = keyFrom(event)
      if (!key) return setNote('That key can’t be used. Press another one, or Esc to keep the old one.')
      const taken = takenBy(keys, asking, key)
      if (taken) return setNote(`${key.label} is already ${actions[taken].name}. Press another key, or Esc to keep the old one.`)
      onKeys({ ...keys, [asking]: key })
      setAsking(null)
      setNote(`${actions[asking].name} is now ${key.label}.`)
    }
    const stop = () => setAsking(null)
    window.addEventListener('keydown', press, true)
    window.addEventListener('pointerdown', stop)
    return () => {
      window.removeEventListener('keydown', press, true)
      window.removeEventListener('pointerdown', stop)
    }
  }, [asking, keys, onKeys])

  const changed = actionIds.some((id) => keys[id].code !== defaultKeys[id].code)
  return (
    <div>
      <ul className="trial-keys">
        {actionIds.map((id) => {
          const action = actions[id]
          return (
            <li key={id}>
              <button
                type="button"
                className="trial-key"
                data-asking={asking === id}
                aria-label={asking === id ? `Press a key for ${action.name}` : `${action.name}: ${keys[id].label}. Change`}
                onClick={() => {
                  setAsking(id)
                  setNote('Press the new key, or Esc to keep the old one.')
                }}
              >
                {asking === id ? 'Press a key' : keys[id].label}
              </button>
              <Sign id={signOf(id, blade)} />
              <span>
                {action.name}
                {'does' in action && <span className="text-muted">. {action.does}</span>}
              </span>
            </li>
          )
        })}
      </ul>
      <p role="status" className="mt-3 min-h-[1.5em] text-sm">
        {note}
      </p>
      <p className="text-sm text-muted">Select a key to change it. The arrow keys also move and aim unless you use them for something else, and Esc pauses.</p>
      {changed && (
        <button
          type="button"
          className="button mt-3"
          onClick={() => {
            onKeys(defaultKeys)
            setNote('All keys are back to how they were.')
          }}
        >
          <Sign id="again" />
          Reset the keys
        </button>
      )}
    </div>
  )
}
