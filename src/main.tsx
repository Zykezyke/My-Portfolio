import '@fontsource-variable/sofia-sans'
import '@fontsource-variable/sofia-sans-extra-condensed'
import '@fontsource-variable/spline-sans-mono'
import { lazy, StrictMode, Suspense, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { PageError } from './components/PageError'
import './styles/index.css'

/** Pages besides the portfolio. Each is a separate download, so the portfolio never carries them. */
const pages: Record<string, ComponentType> = {
  '/forge': lazy(() => import('./features/forge/ForgeApp')),
  '/trial': lazy(() => import('./features/game/TrialPage')),
  '/blog': lazy(() => import('./features/blog/BlogApp')),
  '/admin/blog': lazy(() => import('./features/blog-admin/AdminApp')),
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
    ) : (
      <App />
    )}
  </StrictMode>,
)
