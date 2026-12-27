import { useEffect, useRef } from 'react'
import { DASH, DOWN, JUMP, LEFT, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, UP } from './sim/types'

/** Everything a key can be set to, in the order it is listed. */
export const actions = {
  left: { name: 'Move left', does: 'Tap twice and hold to sprint', button: LEFT },
  right: { name: 'Move right', does: 'Tap twice and hold to sprint', button: RIGHT },
  up: { name: 'Up', does: 'With a slash, you cut upwards.', button: UP },
  down: { name: 'Down', does: 'Crouch, drop from a ledge, or slam down from the air. Slide with a dash, or while running', button: DOWN },
  jump: { name: 'Jump', does: 'Hold to go higher, press again in the air to jump twice', button: JUMP },
  slash: { name: 'Slash', does: 'You keep moving while you cut. Hold for a charged attack, and let go to strike. Hold a direction as you let go to aim it', button: SLASH },
  parry: { name: 'Parry', does: 'Press just as an attack lands. Hold to block', button: PARRY },
  dash: { name: 'Dash', does: 'Nothing can hit you while you dash', button: DASH },
  primary: { name: 'First technique', button: PRIMARY },
  secondary: { name: 'Second technique', button: SECONDARY },
  special: { name: 'Special', does: 'Once the gauge is full', button: SPECIAL },
} as const satisfies Record<string, { name: string; does?: string; button: number }>
export type Action = keyof typeof actions
export const actionIds = Object.keys(actions) as Action[]

/** A key by its position on the keyboard, so other layouts work too, and what is printed on it. */
export interface Key {
  code: string
  label: string
}
export type Keys = Record<Action, Key>

export const defaultKeys: Keys = {
  left: { code: 'KeyA', label: 'A' },
  right: { code: 'KeyD', label: 'D' },
  up: { code: 'KeyW', label: 'W' },
  down: { code: 'KeyS', label: 'S' },
  jump: { code: 'Space', label: 'Space' },
  slash: { code: 'KeyJ', label: 'J' },
  parry: { code: 'KeyF', label: 'F' },
  dash: { code: 'Shift', label: 'Shift' },
  primary: { code: 'KeyK', label: 'K' },
  secondary: { code: 'KeyL', label: 'L' },
  special: { code: 'KeyI', label: 'I' },
}

/** These also work, for as long as nothing else is set to them. */
const spare: Record<string, number> = { ArrowLeft: LEFT, ArrowRight: RIGHT, ArrowUp: UP, ArrowDown: DOWN }

/** Both Shift keys count as one. */
const codeOf = (event: KeyboardEvent) => event.code.replace(/^Shift(Left|Right)$/, 'Shift')

/** The key that was pressed, or null for one the browser or the game needs for itself. */
export const keyFrom = (event: KeyboardEvent): Key | null => {
  const code = codeOf(event)
  if (!code || event.ctrlKey || event.metaKey || event.altKey || /^(Escape|Tab|Control|Alt|Meta|OS|Context|CapsLock|F\d)/.test(code)) return null
  const printed = event.key.length === 1 && event.key.trim() ? event.key.toUpperCase() : code.replace(/^Arrow(.*)/, '$1 arrow')
  return { code, label: printed }
}

/** What already uses this key. No key can do two things. */
export const takenBy = (keys: Keys, action: Action, { code }: Key) => actionIds.find((other) => other !== action && keys[other]?.code === code)

/** Checks stored keys, which visitors can edit. Ones from before slashes could be aimed get keys for that too. */
export const parseKeys = (value: unknown): Keys => {
  if (!value || typeof value !== 'object') return defaultKeys
  const keys = { ...(value as Keys) }
  for (const [id, arrow] of [['up', 'ArrowUp'], ['down', 'ArrowDown']] as const)
    keys[id] ??= takenBy(keys, id, defaultKeys[id]) ? { code: arrow, label: `${arrow.slice(5)} arrow` } : defaultKeys[id]
  const fine = actionIds.every((id) => typeof keys[id]?.code === 'string' && typeof keys[id].label === 'string' && keys[id].label.length <= 16)
  return fine && new Set(actionIds.map((id) => keys[id].code)).size === actionIds.length ? keys : defaultKeys
}

/** The buttons held now, from keyboard and touch together. Keys only count while `active`. */
export const useControls = (keys: Keys, active: boolean, onPause: () => void) => {
  const typed = useRef(new Map<string, number>())
  const touched = useRef(0)
  // Pressed since the fight last looked, so a tap shorter than a frame still counts
  const fresh = useRef(0)
  const pause = useRef(onPause)
  useEffect(() => {
    pause.current = onPause
  })

  useEffect(() => {
    if (!active) return
    const buttons = new Map([...Object.entries(spare), ...actionIds.map((id) => [keys[id].code, actions[id].button] as const)])
    const held = typed.current
    const down = (event: KeyboardEvent) => {
      if (event.code === 'Escape') {
        // Or the same press would close the pause dialog it opens
        event.preventDefault()
        if (!event.repeat) pause.current()
        return
      }
      const button = buttons.get(codeOf(event))
      // Leave browser shortcuts alone
      if (button === undefined || event.ctrlKey || event.metaKey || event.altKey) return
      event.preventDefault()
      held.set(event.code, button)
      if (!event.repeat) fresh.current |= button
    }
    const up = (event: KeyboardEvent) => held.delete(event.code)
    const leave = () => {
      if (document.hidden || !document.hasFocus()) pause.current()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', leave)
    document.addEventListener('visibilitychange', leave)
    return () => {
      held.clear()
      touched.current = 0
      fresh.current = 0
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', leave)
      document.removeEventListener('visibilitychange', leave)
    }
  }, [active, keys])

  return {
    held: () => {
      let bits = touched.current | fresh.current
      fresh.current = 0
      for (const button of typed.current.values()) bits |= button
      return bits
    },
    touch: (button: number, down: boolean) => {
      if (down) {
        touched.current |= button
        fresh.current |= button
      } else touched.current &= ~button
    },
  }
}
