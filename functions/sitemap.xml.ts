import { pages, SITE } from '../src/content/pages'
import { allPosts, type Context } from './_posts'

/** Every page there is, for search engines. */
export const onRequestGet = async ({ env }: Context) => {
  // Without the posts it still lists the rest, but isn't kept
  const posts = await allPosts(env).catch(() => null)
  const urls = [
    ...Object.values(pages).map(({ path }) => `  <url><loc>${SITE}${path}</loc></url>`),
    ...(posts ?? []).map(({ slug, updated_at }) => `  <url><loc>${SITE}/blog/${slug}</loc><lastmod>${new Date(updated_at).toISOString()}</lastmod></url>`),
  ]
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': posts ? 'public, max-age=300' : 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })
}
