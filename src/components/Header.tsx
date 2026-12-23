import { useEffect, useRef, useState } from 'react'
import { sections } from '../content/sections'

const linkStyle =
  'flex h-12 items-center border-l-3 border-transparent pl-4 text-base text-muted transition-colors duration-150 hover:text-text aria-[current]:border-accent aria-[current]:text-text lg:h-16 lg:border-b-3 lg:border-l-0 lg:pt-[3px] lg:pl-0'

const pages = [
  ['/blog', 'Blog'],
  ['/forge', 'The Forge'],
  ['/trial', 'The Endless Trial'],
] as const

interface HeaderProps {
  /** The section on screen, on the portfolio. */
  activeId?: string
  /** The page it is on, anywhere else. */
  page?: (typeof pages)[number][0]
}

/** The bar at the top of every page. The portfolio's also lists its own sections. */
export function Header({ activeId, page }: HeaderProps) {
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
        <a href={page ? '/' : '#intro'} className="font-display text-2xl font-extrabold">
          Zyke R. Victoria
        </a>
        <button
          ref={toggle}
          type="button"
          className="button min-h-11 px-4 lg:hidden"
          aria-expanded={open}
          aria-controls="site-nav"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Close' : 'Menu'}
        </button>
        <nav
          id="site-nav"
          aria-label="Site"
          className={`${open ? 'block' : 'hidden'} absolute inset-x-0 top-full border-b border-divider bg-raised lg:static lg:block lg:border-0 lg:bg-transparent`}
        >
          <ul className="wrap py-2 lg:flex lg:w-auto lg:gap-4 lg:py-0 xl:gap-7">
            {page ? (
              <li>
                <a href="/" className={linkStyle}>
                  Portfolio
                </a>
              </li>
            ) : (
              sections.slice(1).map(({ id, label }) => (
                <li key={id}>
                  <a href={`#${id}`} aria-current={activeId === id ? 'location' : undefined} onClick={() => setOpen(false)} className={linkStyle}>
                    {label}
                  </a>
                </li>
              ))
            )}
            {pages.map(([href, label], i) => (
              <li key={href} className={i || page ? undefined : 'max-lg:mt-2 max-lg:border-t max-lg:border-divider max-lg:pt-2 lg:border-l lg:border-divider lg:pl-4 xl:pl-7'}>
                <a href={href} aria-current={href === page ? 'page' : undefined} className={linkStyle}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  )
}
