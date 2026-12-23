import { useCallback, useEffect, useState } from 'react'

interface Result<T> {
  key: string
  data?: T
  failed?: boolean
}

/**
 * Loads data for `key`, again whenever the key changes. `load` is only ever called with the
 * newest key, and an answer that arrives after the key has moved on is dropped.
 */
export function useLoad<T>(key: string, load: () => Promise<T>) {
  const [tries, setTries] = useState(0)
  const [result, setResult] = useState<Result<T> | null>(null)
  const current = `${tries} ${key}`

  useEffect(() => {
    let stale = false
    load().then(
      (data) => !stale && setResult({ key: current, data }),
      (error: unknown) => {
        console.error(error)
        if (!stale) setResult({ key: current, failed: true })
      },
    )
    return () => {
      stale = true
    }
    // `load` is new on every render; `current` is what says when to run it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current])

  const ready = result?.key === current ? result : null
  return {
    data: ready?.data,
    failed: ready?.failed ?? false,
    loading: !ready,
    reload: useCallback(() => setTries((n) => n + 1), []),
  }
}
