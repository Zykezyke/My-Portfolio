import { useEffect, type ReactNode } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { Header } from '../../components/Header'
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
      <Header page="/blog" />
      <main id="main" tabIndex={-1} className="overflow-x-clip outline-none">
        {children}
      </main>
      <footer>
        <Disclaimer />
      </footer>
    </>
  )
}
