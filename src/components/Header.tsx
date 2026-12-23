import { useEffect, useRef, useState } from 'react'
import { sections } from '../content/sections'

export function Header({ activeId }: { activeId: string }) {
  const [open, setOpen] = useState(false)
  const header = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      toggle.current?.focus()
    }
    const onPointer = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  return (
    <header ref={header} className="fixed inset-x-0 top-0 z-20 border-b border-divider bg-canvas">
      <div className="wrap flex h-16 items-center justify-between">
        <a href="#intro" className="font-display text-2xl font-extrabold">
          Zyke R. Victoria
        </a>
        <button
          ref={toggle}
          type="button"
          className="button min-h-11 px-4 md:hidden"
          aria-expanded={open}
          aria-controls="site-nav"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Close' : 'Menu'}
        </button>
        <nav
          id="site-nav"
          aria-label="Sections"
          className={`${open ? 'block' : 'hidden'} absolute inset-x-0 top-full border-b border-divider bg-raised md:static md:block md:border-0 md:bg-transparent`}
        >
          <ul className="wrap py-2 md:flex md:w-auto md:gap-4 lg:gap-8 md:py-0">
            {sections.slice(1).map(({ id, label }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  aria-current={activeId === id ? 'location' : undefined}
                  onClick={() => setOpen(false)}
                  className="flex h-12 items-center border-l-3 border-transparent pl-4 text-base text-muted transition-colors duration-150 hover:text-text aria-[current]:border-accent aria-[current]:text-text md:h-16 md:border-b-3 md:border-l-0 md:pt-[3px] md:pl-0"
                >
                  {label}
                </a>
              </li>
            ))}
            <li>
              <a
                href="/forge"
                className="flex h-12 items-center border-l-3 border-transparent pl-4 text-base text-muted transition-colors duration-150 hover:text-text md:h-16 md:border-b-3 md:border-l-0 md:pt-[3px] md:pl-0"
              >
                The Forge
              </a>
            </li>
            <li>
              <a
                href="/trial"
                className="flex h-12 items-center border-l-3 border-transparent pl-4 text-base text-muted transition-colors duration-150 hover:text-text md:h-16 md:border-b-3 md:border-l-0 md:pt-[3px] md:pl-0"
              >
                The Endless Trial
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  )
}
