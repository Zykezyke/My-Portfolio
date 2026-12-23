import { useEffect, useRef } from 'react'
import { DASH, JUMP, LEFT, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL } from './sim/types'

/** By position on the keyboard, so other layouts work too. */
const keys: Record<string, number> = {
  KeyA: LEFT, ArrowLeft: LEFT, KeyD: RIGHT, ArrowRight: RIGHT,
  Space: JUMP, KeyW: JUMP, ArrowUp: JUMP,
  KeyJ: SLASH, KeyK: PRIMARY, KeyL: SECONDARY, KeyI: SPECIAL,
  KeyS: PARRY, ArrowDown: PARRY, KeyU: PARRY,
  ShiftLeft: DASH, ShiftRight: DASH,
}

export const controlList = [
  ['A D or arrow keys', 'Move'],
  ['Space', 'Jump (hold to go higher)'],
  ['J', 'Slash. Three in a row make a combo'],
  ['S or U', 'Parry, if pressed just as an attack lands. Hold it to block'],
  ['K and L', 'Your blade’s two techniques'],
  ['I', 'Special, once the gauge is full'],
  ['Shift', 'Dash. Nothing can hit you while you dash'],
  ['Esc', 'Pause'],
] as const

/** The buttons held now, from keyboard and touch together. Keys only count while `active`. */
export const useControls = (active: boolean, onPause: () => void) => {
  const typed = useRef(new Set<string>())
  const touched = useRef(0)
  const pause = useRef(onPause)
  useEffect(() => {
    pause.current = onPause
  })

  useEffect(() => {
    if (!active) return
    const down = (event: KeyboardEvent) => {
      if (event.code === 'Escape') {
        if (!event.repeat) pause.current()
        return
      }
      // Leave browser shortcuts alone
      if (!(event.code in keys) || event.ctrlKey || event.metaKey || event.altKey) return
      event.preventDefault()
      typed.current.add(event.code)
    }
    const up = (event: KeyboardEvent) => typed.current.delete(event.code)
    const leave = () => {
      if (document.hidden || !document.hasFocus()) pause.current()
    }
    const held = typed.current
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', leave)
    document.addEventListener('visibilitychange', leave)
    return () => {
      held.clear()
      touched.current = 0
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', leave)
      document.removeEventListener('visibilitychange', leave)
    }
  }, [active])

  return {
    held: () => {
      let bits = touched.current
      for (const code of typed.current) bits |= keys[code]!
      return bits
    },
    touch: (button: number, down: boolean) => {
      if (down) touched.current |= button
      else touched.current &= ~button
    },
  }
}
