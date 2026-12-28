import '@fontsource-variable/sofia-sans'
import '@fontsource-variable/sofia-sans-extra-condensed'
import '@fontsource-variable/spline-sans-mono'
import { lazy, StrictMode, Suspense, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { NotFound } from './components/NotFound'
import { PageError } from './components/PageError'
import './styles/index.css'

declare global {
  interface Window {
    /** Loads the page again soon, unless that was just tried. Says whether it will. From index.html. */
    retryPage?: () => boolean
  }
}

const page = (load: () => Promise<{ default: ComponentType }>) =>
  lazy(() =>
    load().catch((problem: unknown) => {
      if (window.retryPage?.()) return new Promise<never>(() => {})
      throw problem
    }),
  )

/** Pages besides the portfolio. Each is a separate download, so the portfolio never carries them. */
const pages: Record<string, ComponentType> = {
  '/forge': page(() => import('./features/forge/ForgeApp')),
  '/trial': page(() => import('./features/game/TrialPage')),
  '/blog': page(() => import('./features/blog/BlogApp')),
  '/admin/blog': page(() => import('./features/blog-admin/AdminApp')),
}

const Page = Object.entries(pages).find(([base]) => `${location.pathname}/`.startsWith(`${base}/`))?.[1]

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {Page ? (
      <PageError>
        <Suspense>
          <Page />
        </Suspense>
      </PageError>
    ) : location.pathname === '/' ? (
      <App />
    ) : (
      <NotFound />
    )}
  </StrictMode>,
)
