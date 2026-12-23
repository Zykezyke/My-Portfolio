import { useEffect, useState } from 'react'
import { sections } from '../content/sections'
import { pickActive } from '../lib/activeSection'

export function useActiveSection() {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const tops = sections.map(
        ({ id }) => document.getElementById(id)?.getBoundingClientRect().top ?? Infinity,
      )
      const root = document.documentElement
      const atBottom = window.scrollY > 0 && window.innerHeight + window.scrollY >= root.scrollHeight - 2
      setIndex(pickActive(tops, window.innerHeight * 0.4, atBottom))
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(measure)
    }
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [])

  const active = sections[index] ?? sections[0]

  useEffect(() => {
    document.documentElement.dataset.blade = active.blade
  }, [active.blade])

  return active
}
