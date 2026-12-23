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

const options = { auth: { persistSession: false, autoRefreshToken: false } }
export const visitor = () => createClient<Database>(url, publishable, options)
export const admin = () => createClient<Database>(url, secret, options)

export const signIn = async (account: { email: string; password: string }) => {
  const client = visitor()
  const { error } = await client.auth.signInWithPassword(account)
  if (error) throw error
  return client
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

/** Empties the blog and makes sure the two test accounts exist, one of them the owner. */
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
}

/** A 2 by 1 pixel PNG. */
export const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGM4aaDz+vl9AAvLA9flOUn6AAAAAElFTkSuQmCC', 'base64')
