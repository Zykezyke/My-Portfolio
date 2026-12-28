import type { Blade } from '../../content/sections'
import { supabase } from '../../lib/supabase/client'
import { supabaseKey, supabaseUrl } from '../../lib/supabase/config'
import type { Database } from '../../lib/supabase/database.types'
import { extensionOf, type MediaKind } from '../../lib/validation/media'
import { MEDIA, signMedia, signWith, type Media, type PinPlace } from '../blog/api'
import { mediaIdsIn } from '../blog/mediaRefs'
import { shrink } from './shrink'

/* What the owner can load and change. The database checks who is asking on every call. */

signWith(supabase.storage)

export type Status = 'draft' | 'published' | 'archived'

/** Everything the editor edits. Also the shape `save_post` takes and `post_drafts` stores. */
export interface PostContent {
  title: string
  slug: string
  excerpt: string
  body: string
  blade: Blade
  cover_id: string | null
  published_at: string | null
  category_ids: string[]
  tag_ids: string[]
  /** Sections are no longer shown anywhere. Kept because `save_post` clears a post's sections when they are left out. */
  section_ids: string[]
}
export interface SavedPost {
  id: string
  status: Status
  content: PostContent
  /** Sent back with the next save, so a change made in another tab is never overwritten. */
  version: string
  /** Edits to a live post that visitors can't see yet. */
  edits: PostContent | null
  openedAt: number
}
export interface PostRow {
  id: string
  title: string
  slug: string | null
  status: Status
  blade: Blade
  published_at: string | null
  updated_at: string
  categories: { id: string; name: string }[]
  /** One-to-one, so an object or null. */
  post_drafts: { updated_at: string } | null
  /** Also one-to-one: where the post is pinned, if it is. */
  post_pins: { place: PinPlace } | null
}
export interface LibraryItem extends Media {
  filename: string
  size: number
  poster_id: string | null
  created_at: string
  posts: { id: string; title: string }[]
}
export type LabelTable = 'categories' | 'tags'
export interface LabelRow {
  id: string
  name: string
  slug: string
  uses: number
}

/** Database errors that the owner can do something about, in words. */
export const explain = (error: unknown): string => {
  const { code, message } = (error ?? {}) as { code?: string; message?: string }
  if (code === 'PT409') return 'This post was changed in another tab or window. Copy anything you need, then reload the page.'
  if (code === '23505') return message?.includes('posts_slug') ? 'Another post already uses that address.' : 'That name is already used.'
  if (code === '23503') return 'A post still uses this file. Take it out of the post first.'
  if (code === '42501' || code === 'PGRST301' || code === 'PGRST303') return 'You’re signed out, or this account isn’t the owner. Sign in again.'
  if (code === '23514') return 'Something here isn’t in the right form. Check the title, address and text.'
  if (/fetch|network|load failed/i.test(message ?? '')) return 'No connection. Your work is kept in this browser.'
  return 'Something went wrong. Try again.'
}

const must = <T>({ data, error }: { data: T; error: unknown }): NonNullable<T> => {
  if (error) throw error
  return data as NonNullable<T>
}

export const listAllPosts = async () => {
  const result = await supabase
    .from('posts')
    .select('id, title, slug, status, blade, published_at, updated_at, categories(id, name), post_drafts(updated_at), post_pins(place)')
    .order('updated_at', { ascending: false })
  return must(result) as unknown as PostRow[]
}

/** Pins a post, or empties the place when `id` is left out. */
export const pinPost = async (place: PinPlace, id?: string) => {
  const { error } = await supabase.rpc('pin_post', { place, post: id })
  if (error) throw error
}

export const createPost = async () => {
  const id = crypto.randomUUID()
  must(await supabase.from('posts').insert({ id }).select('id').single())
  return id
}

export const loadForEditing = async (id: string): Promise<SavedPost | null> => {
  const { data, error } = await supabase
    .from('posts')
    .select('*, post_categories(category_id), post_tags(tag_id), post_sections(section_id), post_drafts(content)')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const drafts = data.post_drafts as unknown as { content: PostContent } | null
  return {
    id,
    status: data.status as Status,
    version: data.updated_at,
    edits: drafts?.content ?? null,
    openedAt: Date.now(),
    content: {
      title: data.title,
      slug: data.slug ?? '',
      excerpt: data.excerpt,
      body: data.body,
      blade: data.blade as Blade,
      cover_id: data.cover_id,
      published_at: data.published_at,
      category_ids: data.post_categories.map((row) => row.category_id),
      tag_ids: data.post_tags.map((row) => row.tag_id),
      section_ids: data.post_sections.map((row) => row.section_id),
    },
  }
}

export const savePost = async (id: string, content: PostContent, status: Status, version: string) => {
  const saved = must(await supabase.rpc('save_post', { post: id, content: { ...content, status } as never, expected: version }))
  return { version: saved.updated_at, published_at: saved.published_at }
}
/** Keeps edits to a live post without showing them to visitors. */
export const saveEdits = async (id: string, content: PostContent) => {
  must(await supabase.from('post_drafts').upsert({ post_id: id, content: content as never }).select('post_id'))
}
export const discardEdits = async (id: string) => {
  must(await supabase.from('post_drafts').delete().eq('post_id', id).select('post_id'))
}
export const deletePost = async (id: string) => {
  must(await supabase.from('posts').delete().eq('id', id).select('id').single())
}

// ---------------------------------------------------------------- Library

const LIBRARY = `${MEDIA}, filename, size, poster_id, created_at, posts!post_media(id, title)`

/** The whole library, or only the given files. */
export const listLibrary = async (ids?: readonly string[]) => {
  let query = supabase.from('media').select(LIBRARY)
  if (ids) query = query.in('id', ids)
  const items = must(await query.order('created_at', { ascending: false })) as unknown as Omit<LibraryItem, 'url'>[]
  return (await signMedia(items as never)) as LibraryItem[]
}

export const mediaIdsOf = (content: PostContent) => [...mediaIdsIn(content.body), ...(content.cover_id ? [content.cover_id] : [])]

/** Uploads to private storage. Uses XMLHttpRequest because fetch can't report upload progress. */
const sendFile = async (file: Blob, kind: MediaKind, mime: string, onProgress: (share: number) => void) => {
  const { data } = await supabase.auth.getSession()
  const path = `${crypto.randomUUID()}.${extensionOf(mime)}`
  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', `${supabaseUrl}/storage/v1/object/blog-${kind}/${path}`)
    request.setRequestHeader('Authorization', `Bearer ${data.session?.access_token ?? ''}`)
    request.setRequestHeader('apikey', supabaseKey)
    request.setRequestHeader('Content-Type', mime)
    request.upload.onprogress = (event) => event.lengthComputable && onProgress(event.loaded / event.total)
    request.onload = () => (request.status < 300 ? resolve() : reject(new Error(`Upload refused: ${request.status} ${request.responseText}`)))
    request.onerror = () => reject(new Error('Network error during upload'))
    // A typed slice, so the browser sends the checked type and not the one the file name suggests
    request.send(file.slice(0, file.size, mime))
  })
  return path
}

const removeFile = async (bucket: string, path: string) => {
  const { data, error } = await supabase.storage.from(bucket).remove([path])
  if (error) throw error
  if (data.length === 0) throw new Error('The file was not removed from storage')
}

/** Width and height, so pages can hold the space before a picture or video loads. */
const measure = async (file: Blob, kind: MediaKind): Promise<{ width?: number; height?: number }> => {
  try {
    if (kind === 'image') {
      const bitmap = await createImageBitmap(file)
      const { width, height } = bitmap
      bitmap.close()
      return { width, height }
    }
    if (kind === 'video') {
      const url = URL.createObjectURL(file)
      try {
        return await new Promise((resolve, reject) => {
          const video = document.createElement('video')
          video.preload = 'metadata'
          video.onloadedmetadata = () => resolve(video.videoWidth ? { width: video.videoWidth, height: video.videoHeight } : {})
          video.onerror = () => reject(new Error('Unreadable video'))
          video.src = url
        })
      } finally {
        URL.revokeObjectURL(url)
      }
    }
  } catch (error) {
    console.warn('Could not measure the file', error)
  }
  return {}
}

export const uploadMedia = async (file: File, checked: { kind: MediaKind; mime: string }, onProgress: (share: number) => void) => {
  const stored = checked.kind === 'image' ? await shrink(file, checked.mime) : { file, mime: checked.mime }
  const size = await measure(stored.file, checked.kind)
  const path = await sendFile(stored.file, checked.kind, stored.mime, onProgress)
  const { data, error } = await supabase.from('media').insert({ kind: checked.kind, path, filename: file.name.slice(0, 255), ...size }).select('id').single()
  if (error) {
    await removeFile(`blog-${checked.kind}`, path).catch(console.error)
    throw error
  }
  return data.id
}

/** Swaps the file behind a library entry. Posts that use it show the new one. */
export const replaceMedia = async (item: LibraryItem, file: File, mime: string, onProgress: (share: number) => void) => {
  const stored = item.kind === 'image' ? await shrink(file, mime) : { file, mime }
  const size = await measure(stored.file, item.kind)
  const path = await sendFile(stored.file, item.kind, stored.mime, onProgress)
  const { error } = await supabase.from('media').update({ path, filename: file.name.slice(0, 255), width: null, height: null, ...size }).eq('id', item.id).select('id').single()
  if (error) {
    await removeFile(item.bucket, path).catch(console.error)
    throw error
  }
  await removeFile(item.bucket, item.path)
}

export const describeMedia = async (id: string, details: Pick<Database['public']['Tables']['media']['Update'], 'alt' | 'caption' | 'captions_vtt' | 'poster_id'>) => {
  must(await supabase.from('media').update(details).eq('id', id).select('id').single())
}

/** The library entry goes first: the database refuses while a post uses the file. */
export const deleteMedia = async (item: LibraryItem) => {
  must(await supabase.from('media').delete().eq('id', item.id).select('id').single())
  await removeFile(item.bucket, item.path)
}

// ---------------------------------------------------------------- Categories and tags

const junctions = { categories: 'post_categories', tags: 'post_tags' } as const

export const listLabelRows = async (table: LabelTable): Promise<LabelRow[]> => {
  const rows = must(await supabase.from(table).select(`id, name, slug, uses:${junctions[table]}(count)`).order('name')) as unknown as (Omit<LabelRow, 'uses'> & { uses: { count: number }[] })[]
  return rows.map((row) => ({ ...row, uses: row.uses[0]?.count ?? 0 }))
}
export const listEveryLabel = async () => {
  const [categories, tags] = await Promise.all([listLabelRows('categories'), listLabelRows('tags')])
  return { categories, tags }
}
export const addLabel = async (table: LabelTable, name: string, slug: string) =>
  must(await supabase.from(table).insert({ name, slug }).select('id').single()).id
export const renameLabel = async (table: LabelTable, id: string, name: string, slug: string) => {
  must(await supabase.from(table).update({ name, slug }).eq('id', id).select('id').single())
}
export const deleteLabel = async (table: LabelTable, id: string) => {
  must(await supabase.from(table).delete().eq('id', id).select('id').single())
}
