import { useEffect, useRef, useState } from 'react'

/** True once the element has entered the viewport, and stays true. */
export function useSeen<T extends Element>() {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)

  useEffect(() => {
    if (!ref.current) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setSeen(true)
        observer.disconnect()
      },
      { rootMargin: '0px 0px -15% 0px' },
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  return [ref, seen] as const
}
