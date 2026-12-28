import type { Blade } from '../../content/sections'
import { reader, readerFiles } from '../../lib/supabase/reader'
import { mediaIdsIn } from './mediaRefs'

/* Everything visitors can load. The database only gives out published posts; the same
   filter is repeated here so the owner, who may read drafts, sees what visitors see. */

export interface Label {
  name: string
  slug: string
}
export type LabelKind = 'category' | 'tag'
export interface PostSummary {
  id: string
  title: string
  slug: string
  excerpt: string
  blade: Blade
  published_at: string
  categories: Label[]
}
export interface Media {
  id: string
  kind: 'image' | 'audio' | 'video'
  mime: string
  width: number | null
  height: number | null
  alt: string
  caption: string
  captions_vtt: string | null
  bucket: string
  path: string
  /** A signed address that works for an hour. */
  url: string
  poster: { url: string } | null
}
export interface Post extends PostSummary {
  body: string
  cover: Media | null
  tags: Label[]
}

export const PAGE_SIZE = 12
const SUMMARY = 'id, title, slug, excerpt, blade, published_at, categories(name, slug)'
export const MEDIA = 'id, kind, mime, width, height, alt, caption, captions_vtt, bucket, path, poster:poster_id(bucket, path)'
const now = () => new Date().toISOString()

const tables = { category: 'categories', tag: 'tags' } as const

export const listPosts = async (pages: number, filter?: { kind: LabelKind; slug: string }) => {
  // The filter joins the labels a second time, so each post still lists all of its categories
  const wanted = filter ? `${SUMMARY}, wanted:${tables[filter.kind]}!inner(slug)` : SUMMARY
  let query = reader.from('posts').select(wanted, { count: 'exact' }).eq('status', 'published').lte('published_at', now())
  if (filter) query = query.eq('wanted.slug', filter.slug)
  const { data, error, count } = await query.order('published_at', { ascending: false }).order('id').range(0, pages * PAGE_SIZE - 1)
  if (error) throw error
  return { posts: data as unknown as PostSummary[], total: count ?? 0 }
}

export type PinPlace = 'main' | 'secondary'
/** The posts the owner pinned. The blog does without them when they don't load, and doesn't wait for more tries. */
export const listPins = async (): Promise<Partial<Record<PinPlace, PostSummary>>> => {
  const { data, error } = await reader.from('post_pins').select(`place, post:posts!inner(${SUMMARY})`).eq('post.status', 'published').lte('post.published_at', now()).retry(false)
  if (error) {
    console.error(error)
    return {}
  }
  return Object.fromEntries((data as unknown as { place: PinPlace; post: PostSummary }[]).map(({ place, post }) => [place, post]))
}

export const listCategories = async () => {
  const { data, error } = await reader.from('categories').select('name, slug').order('name')
  if (error) throw error
  return data
}

type Unsigned = Omit<Media, 'url' | 'poster'> & { poster: { bucket: string; path: string } | null }

let storage: Pick<typeof readerFiles, 'from'> = readerFiles
/** Signs files as someone else from now on. The owner's pages also show files that visitors can't open. */
export const signWith = (owner: typeof storage) => {
  storage = owner
}

const HOUR = 3600
/** Files are private, so each one needs a signed address before the page can show it. */
export const signFiles = async (files: readonly { bucket: string; path: string }[]) => {
  const urls = new Map<string, string>()
  await Promise.all(
    [...new Set(files.map((f) => f.bucket))].map(async (bucket) => {
      const paths = files.filter((f) => f.bucket === bucket).map((f) => f.path)
      const { data, error } = await storage.from(bucket).createSignedUrls([...new Set(paths)], HOUR)
      if (error) throw error
      for (const { path, signedUrl } of data) if (path && signedUrl) urls.set(path, signedUrl)
    }),
  )
  return urls
}

export const signMedia = async (items: readonly Unsigned[]): Promise<Media[]> => {
  const urls = await signFiles(items.flatMap((item) => (item.poster ? [item, item.poster] : [item])))
  return items.map((item) => {
    const poster = item.poster && urls.get(item.poster.path)
    return { ...item, url: urls.get(item.path) ?? '', poster: poster ? { url: poster } : null }
  })
}

const loadMedia = async (ids: readonly string[]) => {
  if (ids.length === 0) return new Map<string, Media>()
  const { data, error } = await reader.from('media').select(MEDIA).in('id', ids)
  if (error) throw error
  return new Map((await signMedia(data as unknown as Unsigned[])).map((item) => [item.id, item]))
}

const neighbour = async (post: PostSummary, newer: boolean) => {
  const query = reader.from('posts').select('title, slug').eq('status', 'published').lte('published_at', now())
  const side = newer ? query.gt('published_at', post.published_at) : query.lt('published_at', post.published_at)
  const { data, error } = await side.order('published_at', { ascending: newer }).limit(1).maybeSingle()
  if (error) throw error
  return data as Pick<PostSummary, 'title' | 'slug'> | null
}

/** Null when there is no published post at that address. `onFound` gets its words as soon as they are there, ahead of its files. */
export const loadPost = async (slug: string, onFound?: (post: PostSummary) => void) => {
  const { data, error } = await reader
    .from('posts')
    .select(`${SUMMARY}, body, cover_id, tags(name, slug)`)
    .eq('slug', slug)
    .eq('status', 'published')
    .lte('published_at', now())
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const row = data as unknown as Omit<Post, 'cover'> & { cover_id: string | null }
  onFound?.(row)
  const [media, newer, older] = await Promise.all([
    loadMedia([...mediaIdsIn(row.body), ...(row.cover_id ? [row.cover_id] : [])]),
    neighbour(row, true),
    neighbour(row, false),
  ])
  const post: Post = { ...row, cover: (row.cover_id && media.get(row.cover_id)) || null }
  return { post, media, newer, older }
}
