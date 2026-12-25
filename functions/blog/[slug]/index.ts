import { describe, pages, postPage } from '../../../src/content/pages'
import { findPost, type Context } from '../../_posts'

/** The blog's page with this post's own title, summary and picture in it, for search engines and link previews. */
export const onRequestGet = async ({ request, env, params }: Context) => {
  const page = await env.ASSETS.fetch(new URL(pages.blog.path, request.url))
  try {
    const post = await findPost(env, String(params.slug))
    const headers = new Headers(page.headers)
    // These belong to the page as it was
    headers.delete('etag')
    headers.delete('content-length')
    if (post) return new Response(describe(await page.text(), postPage(post)), { headers })
    headers.set('X-Robots-Tag', 'noindex')
    return new Response(page.body, { status: 404, headers })
  } catch {
    // The page finds the post by itself, and says so if it can't
    return page
  }
}
