import { readFileSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import type { Context } from '../../functions/_posts'
import { onRequestGet as postAnswer } from '../../functions/blog/[slug]/index'
import { onRequestGet as coverAnswer } from '../../functions/blog/[slug]/cover'
import { onRequestGet as sitemap } from '../../functions/sitemap.xml'
import { describe as withDetails, hiddenPages, pages, postPage, SITE, type PageInfo } from '../../src/content/pages'

const shell = readFileSync('index.html', 'utf8')
const post = {
  slug: 'a-post',
  title: 'Cuts & "quotes" </script><script>alert(1)</script>',
  excerpt: 'Its summary.',
  published_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
  cover_id: '0123abcd-0000-4000-8000-000000000000',
}
const read = (html: string) => new DOMParser().parseFromString(html, 'text/html')
const meta = (page: Document, key: string) => page.querySelector(`meta[property="${key}"], meta[name="${key}"]`)?.getAttribute('content')

/** An answer from the site's own files: the picture if there is one, otherwise a page. */
const context = (slug: string, picture = false): Context => ({
  request: new Request(`${SITE}/blog/${slug}`),
  params: { slug },
  waitUntil: () => {},
  env: {
    ASSETS: {
      fetch: async ({ pathname }) =>
        picture && pathname.endsWith('.jpg')
          ? new Response('jpeg', { headers: { 'content-type': 'image/jpeg' } })
          : new Response(withDetails(shell, pages.blog), { headers: { 'content-type': 'text/html', etag: 'old', 'content-security-policy': 'kept' } }),
    },
    VITE_SUPABASE_URL: 'https://db.example',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'key',
  },
})
const database = (answer: (path: string) => Response | Promise<Response>) => vi.stubGlobal('fetch', vi.fn((url: string) => Promise.resolve(answer(url.replace('https://db.example', '')))))
afterEach(() => vi.unstubAllGlobals())

it.each(Object.values(pages) as PageInfo[])('tells search engines and link previews about $path', (info) => {
  const page = read(withDetails(shell, info))
  expect(page.querySelectorAll('title')).toHaveLength(1)
  expect(page.title).toBe(info.title)
  expect(page.querySelector('link[rel=canonical]')?.getAttribute('href')).toBe(SITE + info.path)
  expect(meta(page, 'og:image')).toBe(SITE + info.image)
  expect(readFileSync(`public${info.image}`).subarray(0, 2).toString('hex')).toBe('ffd8')
  // Longer ones are cut off in search results
  expect(info.description.length).toBeLessThanOrEqual(160)
})

it('gives a post its own details, whatever its title holds', () => {
  const page = read(withDetails(withDetails(shell, pages.blog), postPage(post)))
  expect(page.title).toBe(`${post.title} | Zyke R. Victoria`)
  expect(meta(page, 'og:title')).toBe(page.title)
  expect(meta(page, 'og:image')).toBe(`${SITE}/blog/a-post/cover?v=0123abcd`)
  const data = page.querySelectorAll('script[type="application/ld+json"]')
  expect(data).toHaveLength(1)
  expect(JSON.parse(data[0]!.textContent!)).toMatchObject({ '@type': 'BlogPosting', headline: post.title })
  expect([...page.scripts].filter((script) => script.textContent === 'alert(1)')).toEqual([])
})

it('answers a post’s address with its details and the security headers', async () => {
  database(() => Response.json([post]))
  const answer = await postAnswer(context('a-post'))
  expect(answer.status).toBe(200)
  expect(answer.headers.get('content-security-policy')).toBe('kept')
  expect(answer.headers.get('etag')).toBeNull()
  expect(read(await answer.text()).title).toContain('Cuts &')
})

it('answers 404 where there is no public post, and never asks about an address no post can have', async () => {
  database(() => Response.json([]))
  const answer = await postAnswer(context('nope'))
  expect(answer.status).toBe(404)
  expect(answer.headers.get('x-robots-tag')).toBe('noindex')
  expect(await answer.text()).toContain('id="root"')
  vi.mocked(fetch).mockClear()
  expect((await postAnswer(context('a&select=body'))).status).toBe(404)
  expect(fetch).not.toHaveBeenCalled()
})

it('keeps search engines away from pages that aren’t for them', () => {
  const page = read(withDetails(shell, hiddenPages.lost))
  expect(page.title).toBe('Page not found | Zyke R. Victoria')
  expect(meta(page, 'robots')).toBe('noindex')
  expect(page.querySelector('link[rel=canonical]')).toBeNull()
})

it('remembers a post for the next visitor, looks it up again behind them, and forgets one that was taken down', async () => {
  const kept = new Map<string, Response>()
  vi.stubGlobal('caches', {
    default: {
      match: async (key: string) => kept.get(key)?.clone(),
      put: async (key: string, answer: Response) => void kept.set(key, answer),
      delete: async (key: string) => kept.delete(key),
    },
  })
  vi.useFakeTimers({ toFake: ['Date'] })
  const work: Promise<unknown>[] = []
  const visit = async () => {
    const answer = await postAnswer({ ...context('a-post'), waitUntil: (task) => void work.push(task) })
    while (work.length) await work.shift()
    return answer
  }
  database(() => Response.json([post]))
  expect((await visit()).status).toBe(200)
  expect((await visit()).status).toBe(200)
  expect(fetch).toHaveBeenCalledTimes(1)
  vi.setSystemTime(Date.now() + 61_000)
  database(() => Response.json([]))
  expect((await visit()).status).toBe(200)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect((await visit()).status).toBe(404)
  vi.useRealTimers()
})

it('still serves the page when the database can’t be reached', async () => {
  database(() => Promise.reject(new Error('offline')))
  const answer = await postAnswer(context('a-post'))
  expect(answer.status).toBe(200)
  expect(read(await answer.text()).title).toBe(pages.blog.title)
})

it('serves the JPEG of a cover, or the cover itself, or the blog’s picture', async () => {
  database((path) =>
    path.startsWith('/storage') ? new Response('webp', { headers: { 'content-type': 'image/webp' } }) : Response.json(path.includes('/media') ? [{ bucket: 'blog-image', path: 'x.webp' }] : [post]),
  )
  expect(await (await coverAnswer(context('a-post', true))).text()).toBe('jpeg')
  const own = await coverAnswer(context('a-post'))
  expect(own.headers.get('content-type')).toBe('image/webp')
  expect(await own.text()).toBe('webp')
  database(() => Response.json([]))
  expect((await coverAnswer(context('nope'))).headers.get('location')).toBe(SITE + pages.blog.image)
})

it('lists every page and post in the sitemap, and the pages alone without a database', async () => {
  database(() => Response.json([post]))
  const full = await (await sitemap(context(''))).text()
  for (const { path } of Object.values(pages)) expect(full).toContain(`<loc>${SITE}${path}</loc>`)
  expect(full).toContain(`<loc>${SITE}/blog/a-post</loc><lastmod>2026-01-02`)
  database(() => Promise.reject(new Error('offline')))
  const answer = await sitemap(context(''))
  expect(await answer.text()).not.toContain('a-post')
  expect(answer.headers.get('cache-control')).toBe('no-store')
})
