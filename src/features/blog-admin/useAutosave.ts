import { useCallback, useEffect, useRef, useState } from 'react'

export type SaveState = 'saved' | 'unsaved' | 'saving' | 'failed'

const WAIT = 1500

/**
 * Saves `value` a moment after it stops changing. Saves never overlap: a change made during
 * one is saved right after it. `flush` saves now and resolves once nothing is waiting.
 */
export function useAutosave<T>(value: T, save: (value: T) => Promise<void>) {
  const [state, setState] = useState<SaveState>('saved')
  const [error, setError] = useState<unknown>(null)
  const latest = useRef(value)
  const saved = useRef(value)
  const saver = useRef(save)
  const running = useRef<Promise<void> | null>(null)

  useEffect(() => {
    saver.current = save
  })

  const flush = useCallback((): Promise<void> => {
    if (running.current) return running.current
    if (latest.current === saved.current) return Promise.resolve()
    running.current = (async () => {
      try {
        while (latest.current !== saved.current) {
          const next = latest.current
          setState('saving')
          await saver.current(next)
          saved.current = next
        }
        setState('saved')
        setError(null)
      } catch (problem) {
        console.error(problem)
        setState('failed')
        setError(problem)
        throw problem
      } finally {
        running.current = null
      }
    })()
    return running.current
  }, [])

  useEffect(() => {
    latest.current = value
    if (value === saved.current) return
    setState((now) => (now === 'saving' ? now : 'unsaved'))
    const timer = window.setTimeout(() => void flush().catch(() => {}), WAIT)
    return () => window.clearTimeout(timer)
  }, [value, flush])

  /** Says that `next` is what the server now holds, after saving it some other way. */
  const settle = useCallback((next: T) => {
    latest.current = saved.current = next
    setState('saved')
    setError(null)
  }, [])

  return { state, error, flush, settle }
}
