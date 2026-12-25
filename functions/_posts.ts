import type { PostInfo } from '../src/content/pages'

/* What the small programs in this folder share. Cloudflare Pages runs them when their address is asked for.
   They read as any visitor does, so the database's own rules keep drafts and scheduled posts out. */

export interface Context {
  request: Request
  params: Record<string, string | string[]>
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

/** Null when no public post has this address. */
export const findPost = async (env: Env, slug: string) => {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null
  const posts = (await (await ask(env, `/rest/v1/posts?select=${FIELDS}&status=eq.published&slug=eq.${slug}`, 60)).json()) as PostInfo[]
  return posts[0] ?? null
}
