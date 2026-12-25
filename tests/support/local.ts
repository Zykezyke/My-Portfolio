import { createHash, createHmac } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import pg from 'pg'
import type { Database } from '../../src/lib/supabase/database.types'

/* Helpers for tests that use the local Supabase stack. They wipe the blog, so they refuse
   to touch anything that isn't running on this machine. */

try {
  process.loadEnvFile('.env.local')
} catch {
  // Not set up. `configured` below says so.
}

const { VITE_SUPABASE_URL: url = '', VITE_SUPABASE_PUBLISHABLE_KEY: publishable = '', LOCAL_SUPABASE_SECRET_KEY: secret = '', LOCAL_SUPABASE_DB_URL: db = '' } = process.env

export const configured = Boolean(url && publishable && secret && db)
for (const address of [url, db]) {
  if (address && !['127.0.0.1', 'localhost'].includes(new URL(address).hostname)) throw new Error(`These tests only run on a local Supabase stack, not ${new URL(address).hostname}`)
}

export const owner = { email: 'owner@example.com', password: 'correct-horse-battery-owner' }
export const stranger = { email: 'stranger@example.com', password: 'correct-horse-battery-stranger' }

/** The key of a device the owner has remembered. */
export const ownerDevice = 'd'.repeat(64)

const options = { auth: { persistSession: false, autoRefreshToken: false } }
export const visitor = () => createClient<Database>(url, publishable, options)
export const admin = () => createClient<Database>(url, secret, options)

export const signIn = async (account: { email: string; password: string }) => {
  const client = visitor()
  const { error } = await client.auth.signInWithPassword(account)
  if (error) throw error
  // The owner's account does nothing without its second step, see resetBlog. A stranger's stays shut out.
  await client.rpc('use_trusted_device', { key: ownerDevice })
  return client
}

/** What an authenticator app shows for a key, `steps` half minutes from now. */
export const appCode = (key: string, steps = 0) => {
  const bits = [...key.replace(/=+$/, '')].map((letter) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(letter).toString(2).padStart(5, '0')).join('')
  const count = Buffer.alloc(8)
  count.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + steps))
  const hash = createHmac('sha1', Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)))).update(count).digest()
  return String((hash.readUInt32BE(hash.at(-1)! & 15) & 0x7fffffff) % 1e6).padStart(6, '0')
}

export const sql = async (query: string, values: unknown[] = []) => {
  const client = new pg.Client({ connectionString: db })
  await client.connect()
  try {
    return (await client.query(query, values)).rows
  } finally {
    await client.end()
  }
}

/** Empties the blog and makes sure the two test accounts exist, one of them the owner, with one remembered device and no authenticator app. */
export const resetBlog = async () => {
  await sql('truncate public.posts, public.media, public.categories, public.tags, public.sections cascade')
  const service = admin()
  for (const bucket of ['blog-image', 'blog-audio', 'blog-video']) await service.storage.emptyBucket(bucket)
  const { data } = await service.auth.admin.listUsers()
  for (const account of [owner, stranger]) {
    if (data.users.some((user) => user.email === account.email)) continue
    const { error } = await service.auth.admin.createUser({ ...account, email_confirm: true })
    if (error) throw error
  }
  await sql('insert into private.blog_owners (user_id) select id from auth.users where email = $1 on conflict do nothing', [owner.email])
  await sql('delete from auth.mfa_factors')
  await sql('truncate private.trusted_devices cascade')
  await sql(`insert into private.trusted_devices (user_id, key_hash, name) select user_id, $1, 'Test device' from private.blog_owners`, [createHash('sha256').update(ownerDevice).digest()])
}

/** A 2 by 1 pixel PNG. */
export const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGM4aaDz+vl9AAvLA9flOUn6AAAAAElFTkSuQmCC', 'base64')

/** Posts to an Edge Function as the site does. The token is the one Cloudflare's test secret accepts. */
export const callFunction = (name: string, body: unknown, method = 'POST') =>
  fetch(`${url}/functions/v1/${name}`, { method, headers: { 'Content-Type': 'application/json' }, ...(method === 'POST' && { body: typeof body === 'string' ? body : JSON.stringify(body) }) })
export const passed = { token: 'XXXX.DUMMY.TOKEN.XXXX' }
