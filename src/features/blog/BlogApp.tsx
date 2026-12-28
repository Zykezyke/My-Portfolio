import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import { blogEnabled } from '../../lib/supabase/config'
import '../../styles/blog.css'
import { BlogIndex } from './BlogIndex'
import { Loading, Notice } from './Notice'
import { Shell } from './Shell'

/** Reading a post takes the Markdown parser, which the list of posts does without. */
const loadPostPage = () => import('./PostPage')
/** Asked for at once by whoever arrives at a post. */
const early = location.pathname.startsWith('/blog/') ? loadPostPage() : undefined
// If it fails, it is tried again below
early?.catch(() => {})
const PostPage = lazy(() => (early ?? loadPostPage()).catch(loadPostPage).then((page) => ({ default: page.PostPage })))

export default function BlogApp() {
  // Ready by the time a visitor has picked a post. If it fails now, it is tried again then
  useEffect(() => {
    const timer = window.setTimeout(() => void loadPostPage().catch(() => {}), 1500)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <BrowserRouter>
      <Shell>
        {blogEnabled ? (
          <Routes>
            <Route path="/blog" element={<BlogIndex />} />
            <Route
              path="/blog/:slug"
              element={
                <Suspense fallback={<Loading what="the post" />}>
                  <PostPage />
                </Suspense>
              }
            />
            <Route path="*" element={<Notice title="No page here">{<a className="button button-primary" href="/blog">See every post</a>}</Notice>} />
          </Routes>
        ) : (
          <Notice title="The blog isn’t open yet">
            <a className="button button-primary" href="/">
              Go to the portfolio
            </a>
          </Notice>
        )}
      </Shell>
    </BrowserRouter>
  )
}
