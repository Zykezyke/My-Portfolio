import { BrowserRouter, Route, Routes } from 'react-router'
import { blogEnabled } from '../../lib/supabase/config'
import '../../styles/blog.css'
import { BlogIndex } from './BlogIndex'
import { Notice } from './Notice'
import { PostPage } from './PostPage'
import { Shell } from './Shell'

export default function BlogApp() {
  return (
    <BrowserRouter>
      <Shell>
        {blogEnabled ? (
          <Routes>
            <Route path="/blog" element={<BlogIndex />} />
            <Route path="/blog/:slug" element={<PostPage />} />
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
