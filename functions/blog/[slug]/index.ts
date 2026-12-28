import { describe, pages, postPage } from '../../../src/content/pages'
import { findPost, type Context } from '../../_posts'

/** The blog's page with this post's own title, summary and picture in it, for search engines and link previews. */
export const onRequestGet = async (context: Context) => {
  const { request, env, params } = context
  const [page, found] = await Promise.all([
    env.ASSETS.fetch(new URL(pages.blog.path, request.url)),
    findPost(context, String(params.slug)).catch(() => 'unknown' as const),
  ])
  // The page finds the post by itself, and says so if it can't
  if (found === 'unknown') return page
  const headers = new Headers(page.headers)
  // These belong to the page as it was
  headers.delete('etag')
  headers.delete('content-length')
  if (found) return new Response(describe(await page.text(), postPage(found)), { headers })
  headers.set('X-Robots-Tag', 'noindex')
  return new Response(page.body, { status: 404, headers })
}
