import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { configured, owner, png, resetBlog, signIn, sql, stranger, visitor } from '../support/local'

if (!configured) throw new Error('Start the local Supabase stack first: npm run db:start')

type Client = ReturnType<typeof visitor>

const post = (over: Record<string, unknown> = {}) => ({ title: 'A post', slug: `post-${randomUUID().slice(0, 8)}`, body: 'Text', excerpt: '', blade: 'enten', status: 'published', ...over })
const save = async (client: Client, content: Record<string, unknown>, id: string = randomUUID(), expected?: string) => {
  const { data, error } = await client.rpc('save_post', { post: id, content: content as never, expected })
  if (error) throw error
  return data
}
const upload = async (client: Client, extra: Record<string, unknown> = {}) => {
  const path = `${randomUUID()}.png`
  const stored = await client.storage.from('blog-image').upload(path, png, { contentType: 'image/png' })
  if (stored.error) throw stored.error
  const { data, error } = await client.from('media').insert({ kind: 'image', path, filename: 'private name.png', ...extra }).select().single()
  if (error) throw error
  return data
}

describe('who can read and change the blog', () => {
  let mine: Client
  let theirs: Client
  const anyone = visitor()

  beforeAll(async () => {
    await resetBlog()
    mine = await signIn(owner)
    theirs = await signIn(stranger)
  })

  it('has row level security on every table', async () => {
    const open = await sql(`select n.nspname || '.' || relname as name from pg_class c join pg_namespace n on n.oid = relnamespace where nspname in ('public', 'private') and relkind in ('r', 'p') and not relrowsecurity`)
    expect(open).toEqual([])
  })

  it('knows the owner from any other account, and lets nobody sign up', async () => {
    expect((await mine.rpc('blog_access')).data).toBe('owner')
    expect((await theirs.rpc('blog_access')).data).toBe('none')
    expect((await anyone.rpc('blog_access')).error).toBeTruthy()
    expect((await anyone.auth.signUp({ email: 'new@example.com', password: 'a-long-enough-password' })).error).toBeTruthy()
  })

  it('shows visitors published posts, but not drafts, archived or scheduled ones', async () => {
    const tomorrow = new Date(Date.now() + 864e5).toISOString()
    const live = await save(mine, post())
    await save(mine, post({ status: 'draft' }))
    await save(mine, post({ status: 'archived' }))
    await save(mine, post({ published_at: tomorrow }))
    for (const client of [anyone, theirs]) {
      const { data, error } = await client.from('posts').select('id')
      expect(error).toBeNull()
      expect(data).toEqual([{ id: live.id }])
    }
    expect((await mine.from('posts').select('id')).data).toHaveLength(4)
  })

  it('takes a post away from visitors as soon as it is unpublished', async () => {
    const live = await save(mine, post())
    const read = async () => (await anyone.from('posts').select('id').eq('id', live.id)).data
    expect(await read()).toHaveLength(1)
    await save(mine, post({ status: 'draft' }), live.id, live.updated_at)
    expect(await read()).toEqual([])
  })

  it('keeps unpublished edits, account ids and original file names from visitors', async () => {
    const live = await save(mine, post())
    expect((await mine.from('post_drafts').insert({ post_id: live.id, content: { title: 'Secret' } })).error).toBeNull()
    expect((await anyone.from('post_drafts').select()).error).toBeTruthy()
    expect((await theirs.from('post_drafts').select()).data).toEqual([])
    expect((await anyone.from('posts').select('owner_id')).error).toBeTruthy()
    expect((await anyone.from('media').select('filename')).error).toBeTruthy()
    expect((await anyone.from('post_media').select()).error).toBeTruthy()
  })

  it('shows only the categories, tags and sections that published posts use', async () => {
    for (const [table, key] of [['categories', 'category_ids'], ['tags', 'tag_ids'], ['sections', 'section_ids']] as const) {
      const { data } = await mine.from(table).insert([{ name: 'Used', slug: 'used' }, { name: 'Draft only', slug: 'draft-only' }, { name: 'Unused', slug: 'unused' }]).select('id, slug')
      const id = (slug: string) => data!.find((row) => row.slug === slug)!.id
      await save(mine, post({ [key]: [id('used')] }))
      await save(mine, post({ status: 'draft', [key]: [id('draft-only')] }))
      expect((await anyone.from(table).select('slug')).data).toEqual([{ slug: 'used' }])
      expect((await theirs.from(table).select('slug')).data).toEqual([{ slug: 'used' }])
    }
    expect((await anyone.from('post_categories').select()).data).toHaveLength(1)
  })

  it('refuses every change from visitors and from other accounts', async () => {
    const live = await save(mine, post())
    const item = await upload(mine)
    for (const client of [anyone, theirs]) {
      expect((await client.rpc('save_post', { post: randomUUID(), content: post() as never })).error).toBeTruthy()
      expect((await client.from('posts').insert({ title: 'x' })).error).toBeTruthy()
      await client.from('posts').update({ title: 'Changed' }).eq('id', live.id)
      await client.from('posts').delete().eq('id', live.id)
      await client.from('media').delete().eq('id', item.id)
      expect((await client.from('categories').insert({ name: 'x', slug: 'x' })).error).toBeTruthy()
      expect((await client.storage.from('blog-image').upload(`${randomUUID()}.png`, png, { contentType: 'image/png' })).error).toBeTruthy()
      await client.storage.from('blog-image').remove([item.path])
    }
    expect((await mine.from('posts').select('title').eq('id', live.id).single()).data).toEqual({ title: 'A post' })
    expect((await mine.from('media').select('id').eq('id', item.id)).data).toHaveLength(1)
    expect((await mine.storage.from('blog-image').download(item.path)).error).toBeNull()
  })

  it('opens a file to visitors only while a published post uses it', async () => {
    const item = await upload(mine)
    const canRead = async (client: Client) => {
      const signed = await client.storage.from('blog-image').createSignedUrl(item.path, 60)
      const loaded = signed.data ? (await fetch(signed.data.signedUrl)).status === 200 : false
      const row = (await client.from('media').select('id').eq('id', item.id)).data!.length === 1
      const direct = !(await client.storage.from('blog-image').download(item.path)).error
      expect(row).toBe(loaded)
      expect(direct).toBe(loaded)
      return loaded
    }
    expect(await canRead(anyone)).toBe(false)
    const body = `Look:\n\n![Alt](media:${item.id} "Caption")`
    let current = await save(mine, post({ status: 'draft', body }))
    expect(await canRead(anyone)).toBe(false)
    current = await save(mine, post({ body }), current.id, current.updated_at)
    expect(await canRead(anyone)).toBe(true)
    expect(await canRead(theirs)).toBe(true)
    // Never at a permanent public address
    expect((await fetch(anyone.storage.from('blog-image').getPublicUrl(item.path).data.publicUrl)).ok).toBe(false)
    current = await save(mine, post({ body: 'Without it', cover_id: item.id }), current.id, current.updated_at)
    expect(await canRead(anyone)).toBe(true)
    await save(mine, post({ body: 'Without it' }), current.id, current.updated_at)
    expect(await canRead(anyone)).toBe(false)
  })

  it('lets only the owner pin posts, and shows visitors the pins of public ones', async () => {
    const live = await save(mine, post())
    const draft = await save(mine, post({ status: 'draft' }))
    expect((await mine.rpc('pin_post', { place: 'main', post: live.id })).error).toBeNull()
    expect((await mine.rpc('pin_post', { place: 'secondary', post: draft.id })).error).toBeNull()
    for (const client of [anyone, theirs]) {
      expect((await client.rpc('pin_post', { place: 'secondary', post: live.id })).error).toBeTruthy()
      await client.rpc('pin_post', { place: 'main' })
      await client.from('post_pins').delete().eq('place', 'main')
      expect((await client.from('post_pins').insert({ place: 'secondary', post_id: live.id })).error).toBeTruthy()
      expect((await client.from('post_pins').select()).data).toEqual([{ place: 'main', post_id: live.id }])
    }
    expect((await mine.from('post_pins').select()).data).toHaveLength(2)
  })

  it('lists no private files for visitors', async () => {
    const item = await upload(mine)
    const { data } = await anyone.storage.from('blog-image').list()
    expect((data ?? []).map((file) => file.name)).not.toContain(item.path)
  })
})

describe('rules that hold even for the owner', () => {
  let mine: Client
  beforeAll(async () => {
    await resetBlog()
    mine = await signIn(owner)
  })

  it('will not publish a post without a title, address or text', async () => {
    for (const missing of ['title', 'slug', 'body']) await expect(save(mine, post({ [missing]: '' }))).rejects.toMatchObject({ code: '23514' })
    await expect(save(mine, post({ slug: 'Not A Slug' }))).rejects.toMatchObject({ code: '23514' })
  })

  it('refuses to overwrite a post that changed in another tab', async () => {
    const first = await save(mine, post())
    await save(mine, post({ title: 'From tab one' }), first.id, first.updated_at)
    await expect(save(mine, post({ title: 'From tab two' }), first.id, first.updated_at)).rejects.toMatchObject({ code: 'PT409' })
    expect((await mine.from('posts').select('title').eq('id', first.id).single()).data).toEqual({ title: 'From tab one' })
  })

  it('protects media that a post or an unpublished edit uses', async () => {
    const inBody = await upload(mine)
    const inEdit = await upload(mine)
    const live = await save(mine, post({ body: `![](media:${inBody.id})` }))
    await mine.from('post_drafts').insert({ post_id: live.id, content: { body: `![](media:${inEdit.id})` } })
    for (const { id, path } of [inBody, inEdit]) {
      expect((await mine.from('media').delete().eq('id', id)).error?.code).toBe('23503')
      // Nor can the file be pulled out from under its library entry
      await mine.storage.from('blog-image').remove([path])
      expect((await mine.storage.from('blog-image').download(path)).error).toBeNull()
    }
    await mine.from('posts').delete().eq('id', live.id)
    for (const { id, path } of [inBody, inEdit]) {
      expect((await mine.from('media').delete().eq('id', id)).error).toBeNull()
      expect((await mine.storage.from('blog-image').remove([path])).data).toHaveLength(1)
    }
  })

  it('takes type and size from the stored file, and needs one to exist', async () => {
    const item = await upload(mine, { mime: 'video/mp4', size: 1 })
    expect(item).toMatchObject({ mime: 'image/png', size: png.length })
    expect((await mine.from('media').insert({ kind: 'image', path: 'nothing.png', filename: 'x' })).error?.code).toBe('23514')
  })

  it('refuses files of the wrong type or over the size limit', async () => {
    const image = mine.storage.from('blog-image')
    expect((await image.upload('a.png', png, { contentType: 'image/svg+xml' })).error).toBeTruthy()
    expect((await image.upload('a.png', png, { contentType: 'text/html' })).error).toBeTruthy()
    expect((await image.upload('a.png', Buffer.alloc(10485761), { contentType: 'image/png' })).error).toBeTruthy()
    expect((await mine.storage.from('blog-audio').upload('a.png', png, { contentType: 'image/png' })).error).toBeTruthy()
  })

  it('keeps one post in each pin place, without counting a pin as a change to the post', async () => {
    const [first, second] = [await save(mine, post()), await save(mine, post())]
    const pin = async (place: string, id?: string) => (await mine.rpc('pin_post', { place, post: id })).error?.code
    const pins = async () => Object.fromEntries((await mine.from('post_pins').select()).data!.map((row) => [row.place, row.post_id]))
    await pin('main', first.id)
    await pin('secondary', second.id)
    expect(await pins()).toEqual({ main: first.id, secondary: second.id })
    // Moving a post leaves its old place empty
    await pin('main', second.id)
    expect(await pins()).toEqual({ main: second.id })
    expect(await pin('third', first.id)).toBe('23514')
    await save(mine, post(), second.id, second.updated_at)
    await pin('secondary', first.id)
    await mine.from('posts').delete().eq('id', second.id)
    expect(await pins()).toEqual({ secondary: first.id })
    await pin('secondary')
    expect(await pins()).toEqual({})
  })

  it('removes a deleted category from its posts and keeps the posts', async () => {
    const { data } = await mine.from('categories').insert({ name: 'Notes', slug: 'notes' }).select('id').single()
    const saved = await save(mine, post({ category_ids: [data!.id] }))
    expect((await mine.from('categories').delete().eq('id', data!.id)).error).toBeNull()
    expect((await mine.from('posts').select('id, post_categories(category_id)').eq('id', saved.id).single()).data).toEqual({ id: saved.id, post_categories: [] })
  })

  it('gives no table to the public API that these tests do not know about', async () => {
    const tables = await sql(`select relname as name from pg_class c join pg_namespace n on n.oid = relnamespace where nspname = 'public' and relkind in ('r', 'v', 'm', 'p') order by 1`)
    expect(tables.map((t) => t.name)).toEqual(['categories', 'media', 'post_categories', 'post_drafts', 'post_media', 'post_pins', 'post_sections', 'post_tags', 'posts', 'sections', 'tags', 'trial_records', 'trial_scores'])
  })
})
