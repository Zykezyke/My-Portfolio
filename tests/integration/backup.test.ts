import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { download, restore } from '../../scripts/backup.mjs'
import { backUp, isOld } from '../../workers/backup/worker.js'
import { admin, configured, owner, png, resetBlog, signIn, sql, visitor } from '../support/local'

if (!configured) throw new Error('Start the local Supabase stack first: npm run db:start')

const { VITE_SUPABASE_URL: url = '', LOCAL_SUPABASE_SECRET_KEY: secret = '', LOCAL_SUPABASE_DB_URL: db = '' } = process.env
const key = 'backup-key-for-tests'
const day = 86_400_000
const now = new Date('2026-12-26T19:10:00Z')

/** Cloudflare's key-value storage, as far as the backup uses it. */
const fakeStore = () => {
  const kept = new Map<string, { value: Buffer<ArrayBuffer>; expiration?: number }>()
  return {
    kept,
    put: async (name: string, value: ReadableStream | ArrayBuffer | string, options?: { expirationTtl: number }) => {
      const bytes = Buffer.from(await new Response(value).arrayBuffer())
      kept.set(name, { value: bytes, ...(options && { expiration: options.expirationTtl }) })
    },
    get: async (name: string) => kept.get(name)?.value,
    delete: async (name: string) => void kept.delete(name),
    // One at a time, so the backup has to follow the pages
    list: async ({ prefix, cursor = '0' }: { prefix: string; cursor?: string }) => {
      const names = [...kept.keys()].filter((name) => name.startsWith(prefix))
      const at = Number(cursor)
      return { keys: names.slice(at, at + 1).map((name) => ({ name, expiration: kept.get(name)?.expiration })), list_complete: at + 1 >= names.length, cursor: String(at + 1) }
    },
  }
}

const tables = ['private.blog_owners', 'private.players', 'public.categories', 'public.media', 'public.post_categories', 'public.post_drafts', 'public.post_media', 'public.post_pins', 'public.post_sections', 'public.post_tags', 'public.posts', 'public.sections', 'public.tags', 'public.trial_records', 'public.trial_scores']
const everything = async () => Object.fromEntries(await Promise.all(tables.map(async (table) => [table, (await sql(`select t::text as row from ${table} t order by 1`)).map(({ row }) => row)] as const)))

describe('the backup', () => {
  let store: ReturnType<typeof fakeStore>
  const env = () => ({ SUPABASE_URL: url, BACKUP_KEY: key, BACKUPS: store })
  const post = crypto.randomUUID()
  const picture = `${crypto.randomUUID()}.png`

  beforeEach(async () => {
    store = fakeStore()
    await resetBlog()
    await sql('truncate public.trial_records, private.players, private.name_claims cascade')
    const client = await signIn(owner)
    await client.storage.from('blog-image').upload(picture, png, { contentType: 'image/png' })
    const { data: cover } = await client.from('media').insert({ kind: 'image', path: picture, filename: 'cover.png' }).select('id').single()
    const { data: tag } = await client.from('tags').insert({ name: 'Ünïcode “tag”', slug: 'tag' }).select('id').single()
    const { error } = await client.rpc('save_post', { post, content: { title: 'A draft', body: `It's $1 \\ "quoted"\n\n![x](media:${cover!.id})`, cover_id: cover!.id, tag_ids: [tag!.id] } })
    expect(error).toBeNull()
    expect((await client.rpc('pin_post', { place: 'main', post })).error).toBeNull()
    expect((await admin().rpc('claim_name_for', { name: 'Quiet_Heron', key: '1'.repeat(32), who: '00' })).data).toBe('ok')
    await sql(`insert into public.trial_records (player, category, value, name, blade, seed, rules) select id, 'score', 9007199254740993, name, 'enten', 7, 1 from private.players`)
  })

  it('answers nobody without its key', async () => {
    const attempts: Record<string, string>[] = [{}, { 'x-backup-key': 'wrong' }, { apikey: secret, Authorization: `Bearer ${secret}` }]
    for (const headers of attempts) {
      for (const what of ['data', 'files']) expect((await fetch(`${url}/functions/v1/backup?what=${what}`, { headers })).status).toBe(401)
    }
  })

  it('brings back everything that was lost, and leaves the rest alone', async () => {
    const before = await everything()
    await backUp(env(), now)
    expect(Object.keys(JSON.parse(store.kept.get('data/2026-12-26')!.value.toString()).tables).sort()).toEqual(tables)
    expect(store.kept.get('latest')!.value.toString()).toBe(now.toISOString())

    const folder = mkdtempSync(join(tmpdir(), 'backup-'))
    try {
      download('2026-12-26', folder, (name: string) => store.kept.get(name)!.value)
      await sql('truncate public.posts, public.media, public.tags, public.trial_records, private.players cascade')
      await admin().storage.emptyBucket('blog-image')
      await restore(folder, { url, secret, db })
      expect(await everything()).toEqual(before)
      const { data } = await admin().storage.from('blog-image').download(picture)
      expect(Buffer.from(await data!.arrayBuffer())).toEqual(png)
      expect((await visitor().from('posts').select('id')).data).toEqual([])

      await sql(`update public.posts set title = 'Newer'`)
      expect(Object.values(await restore(folder, { url, secret, db })).every((added) => added === 0)).toBe(true)
      expect(await sql('select title from public.posts')).toEqual([{ title: 'Newer' }])
    } finally {
      rmSync(folder, { recursive: true })
    }
  })

  it('works for a new project, whose owner has another id', async () => {
    await backUp(env(), now)
    const folder = mkdtempSync(join(tmpdir(), 'backup-'))
    try {
      download('2026-12-26', folder, (name: string) => store.kept.get(name)!.value)
      await sql('truncate public.posts, public.media, public.tags cascade')
      await sql(`update private.blog_owners set user_id = (select id from auth.users where email = 'stranger@example.com')`)
      await restore(folder, { url, secret, db })
      expect(await sql('select (p.owner_id = o.user_id) as mine from public.posts p, private.blog_owners o')).toEqual([{ mine: true }])
    } finally {
      await sql('truncate public.posts, public.media, private.blog_owners cascade')
      rmSync(folder, { recursive: true })
    }
  })

  it('copies a file once, and keeps it for a year after it is deleted', async () => {
    await backUp(env(), now)
    const name = `files/blog-image/${picture}/0`
    const copy = store.kept.get(name)
    expect(copy).toEqual({ value: png })
    await backUp(env(), new Date(+now + day))
    expect(store.kept.get(name)).toBe(copy)

    await sql('truncate public.posts, public.media cascade')
    await admin().storage.emptyBucket('blog-image')
    await backUp(env(), new Date(+now + 2 * day))
    expect(store.kept.get(name)).toEqual({ value: png, expiration: 366 * 86_400 })
  })

  it('puts a file together again that is too big for one value', async () => {
    const song = Buffer.alloc(21 * 1024 * 1024, 'a long song ')
    const path = `${crypto.randomUUID()}.mp3`
    const { error } = await admin().storage.from('blog-audio').upload(path, song, { contentType: 'audio/mpeg' })
    expect(error).toBeNull()
    await backUp(env(), now)
    expect([0, 1].map((part) => store.kept.get(`files/blog-audio/${path}/${part}`)?.value.length)).toEqual([20 * 1024 * 1024, 1024 * 1024])
    const folder = mkdtempSync(join(tmpdir(), 'backup-'))
    try {
      download('2026-12-26', folder, (name: string) => store.kept.get(name)!.value)
      expect(readFileSync(join(folder, 'blog-audio', path)).equals(song)).toBe(true)
    } finally {
      rmSync(folder, { recursive: true })
    }
  })

  it('drops old days only after a new copy was made', async () => {
    await store.put('data/2026-11-02', 'old')
    await store.put('data/2026-11-01', 'first of the month')
    await expect(backUp({ ...env(), BACKUP_KEY: 'wrong' }, now)).rejects.toThrow('401')
    expect([...store.kept.keys()]).toEqual(['data/2026-11-02', 'data/2026-11-01'])
    await backUp(env(), now)
    expect([...store.kept.keys()].filter((name) => name.startsWith('data/'))).toEqual(['data/2026-11-01', 'data/2026-12-26'])
    expect([isOld('2025-12-01', '2026-12-26'), isOld('2026-11-26', '2026-12-26')]).toEqual([true, false])
  })
})
