import '@fontsource-variable/sofia-sans'
import '@fontsource-variable/sofia-sans-extra-condensed'
import '@fontsource-variable/spline-sans-mono'
import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { PageError } from './components/PageError'
import './styles/index.css'

// Separate downloads, so the portfolio never carries the blog
const Blog = lazy(() => import('./features/blog/BlogApp'))
const BlogAdmin = lazy(() => import('./features/blog-admin/AdminApp'))

const within = (base: string) => `${location.pathname}/`.startsWith(`${base}/`)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {within('/blog') || within('/admin/blog') ? (
      <PageError>
        <Suspense>{within('/blog') ? <Blog /> : <BlogAdmin />}</Suspense>
      </PageError>
    ) : (
      <App />
    )}
  </StrictMode>,
)
