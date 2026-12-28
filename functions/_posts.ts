import { SITE, type PostInfo } from '../src/content/pages'

/* What the small programs in this folder share. Cloudflare Pages runs them when their address is asked for.
   They read as any visitor does, so the database's own rules keep drafts and scheduled posts out. */

export interface Context {
  request: Request
  params: Record<string, string | string[]>
  /** Keeps the program running for this after it has answered. */
  waitUntil: (work: Promise<unknown>) => void
  env: { ASSETS: { fetch: (address: URL) => Promise<Response> }; VITE_SUPABASE_URL?: string; VITE_SUPABASE_PUBLISHABLE_KEY?: string }
}
type Env = Context['env']

/** Asks Supabase as a visitor. Fails when it is slow, or when the site has no project. `keep` is how many seconds an answer may be reused. */
export const ask = async (env: Env, path: string, keep = 0) => {
  if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_PUBLISHABLE_KEY) throw new Error('No Supabase project')
  const response = await fetch(env.VITE_SUPABASE_URL + path, {
    headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY },
    signal: AbortSignal.timeout(3000),
    ...(keep && { cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': keep, '300-599': 0 } } }),
  })
  if (!response.ok) throw new Error(`Supabase answered ${response.status}`)
  return response
}

const FIELDS = 'slug,title,excerpt,published_at,updated_at,cover_id'

/** Every public post, newest first. */
export const allPosts = async (env: Env) =>
  (await ask(env, `/rest/v1/posts?select=${FIELDS}&status=eq.published&order=published_at.desc`, 60)).json() as Promise<PostInfo[]>

/** Seconds after which what is remembered of a post is looked up again, and after which it is forgotten. */
const FRESH = 60
const KEEP = 86400

/**
 * Null when no public post has this address. What a post says about itself is remembered close to its readers, since the
 * database is far from many of them. Someone who asks again later gets that at once, and it is looked up again behind them.
 */
export const findPost = async (context: Context, slug: string): Promise<PostInfo | null> => {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null
  const { env } = context
  // Cloudflare's own, which other places that run this don't have
  const memory = (globalThis.caches as (CacheStorage & { default?: Cache }) | undefined)?.default
  // Never asked for by anyone. The rest of it keeps apart what other versions of this remembered
  const key = `${SITE}/remembered/${slug}?${new URLSearchParams({ from: env.VITE_SUPABASE_URL ?? '', fields: FIELDS })}`
  const look = async () => {
    const [post = null] = (await (await ask(env, `/rest/v1/posts?select=${FIELDS}&status=eq.published&slug=eq.${slug}`)).json()) as PostInfo[]
    const note = post
      ? memory?.put(key, Response.json(post, { headers: { 'Cache-Control': `public, max-age=${KEEP}`, 'X-Looked-Up': String(Date.now()) } }))
      : memory?.delete(key)
    if (note) context.waitUntil(note.catch(() => {}))
    return post
  }
  const known = await memory?.match(key).catch(() => undefined)
  if (!known) return look()
  if (Date.now() - Number(known.headers.get('X-Looked-Up')) > FRESH * 1000) context.waitUntil(look().catch(() => {}))
  return known.json() as Promise<PostInfo>
}
