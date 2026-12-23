import { useEffect, type ReactNode } from 'react'
import { Link, useLocation, useNavigationType } from 'react-router'
import { Disclaimer } from '../../sections/Contact'

export function usePageTitle(title: string | undefined) {
  useEffect(() => {
    if (title) document.title = `${title} | Zyke R. Victoria`
  }, [title])
}

/** Header, main area and footer shared by every public blog page. */
export function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const how = useNavigationType()

  // A new page starts at its top, for the eye and for the keyboard. Going back does not.
  useEffect(() => {
    if (how !== 'PUSH') return
    window.scrollTo({ top: 0, behavior: 'instant' })
    document.getElementById('main')?.focus({ preventScroll: true })
  }, [pathname, how])

  return (
    <>
      <a href="#main" className="button button-primary fixed top-2 left-2 z-30 not-focus:sr-only">
        Skip to content
      </a>
      <header className="fixed inset-x-0 top-0 z-20 border-b border-divider bg-canvas">
        <div className="wrap flex h-16 items-center justify-between gap-4">
          <a href="/" className="font-display text-2xl font-extrabold">
            Zyke R. Victoria
          </a>
          <nav aria-label="Site" className="flex gap-6 text-base sm:gap-8">
            <a href="/" className="flex h-16 items-center text-muted transition-colors duration-150 hover:text-text">
              Portfolio
            </a>
            <Link
              to="/blog"
              aria-current={pathname === '/blog' ? 'page' : 'true'}
              className="flex h-16 items-center border-b-3 border-accent pt-[3px] text-text"
            >
              Blog
            </Link>
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="overflow-x-clip outline-none">
        {children}
      </main>
      <footer>
        <Disclaimer />
      </footer>
    </>
  )
}
