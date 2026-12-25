/* global process, Buffer */
// Gets a backup out of Cloudflare, and puts one back into a Supabase project. See "Backups" in README.md.
//   node scripts/backup.mjs get <day> <folder>
//   node scripts/backup.mjs restore <folder>
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import pg from 'pg'

const PART = 20 * 1024 * 1024 // As in workers/backup/worker.js

/** Reads from the storage that workers/backup/wrangler.jsonc names, signed in through `npx wrangler login`. */
const kv = (...args) =>
  execFileSync('npx', ['wrangler', 'kv', 'key', ...args, '-c', 'workers/backup/wrangler.jsonc', '--binding', 'BACKUPS', process.env.BACKUP_LOCAL ? '--local' : '--remote'], { maxBuffer: 2 * PART })

export const download = (day, folder, read = (key) => kv('get', key)) => {
  const data = read(`data/${day}`)
  mkdirSync(folder, { recursive: true })
  for (const { bucket, path, size } of JSON.parse(data).files) {
    const parts = Array.from({ length: Math.max(1, Math.ceil(size / PART)) }, (_, part) => read(`files/${bucket}/${path}/${part}`))
    const file = Buffer.concat(parts)
    if (file.length !== size) throw new Error(`${bucket}/${path} has ${file.length} bytes instead of ${size}`)
    mkdirSync(dirname(join(folder, bucket, path)), { recursive: true })
    writeFileSync(join(folder, bucket, path), file)
  }
  writeFileSync(join(folder, 'data.json'), data)
}

/** Adds back what is missing, all of it or, after an error, none of the rows. Never changes or deletes what is there. */
export const restore = async (folder, { url, secret, db }) => {
  const client = new pg.Client({ connectionString: db })
  await client.connect()
  try {
    let text = readFileSync(join(folder, 'data.json'), 'utf8')
    const before = JSON.parse(text)
    // A new project's owner has a new id
    const owner = (await client.query('select user_id from private.blog_owners')).rows[0]?.user_id
    if (!owner) throw new Error('Add the blog owner first: see "Connecting a real project" in README.md')
    for (const { user_id } of before.tables['private.blog_owners']) text = text.replaceAll(user_id, owner)
    const { files, tables } = JSON.parse(text)

    // First the files, because the media library only takes rows whose file is stored
    const { storage } = createClient(url, secret, { auth: { persistSession: false } })
    for (const { bucket, path, mime } of files) {
      const { error } = await storage.from(bucket).upload(path, readFileSync(join(folder, bucket, path)), { contentType: mime })
      if (error && error.statusCode !== '409') throw new Error(`${bucket}/${path}: ${error.message}`)
    }

    // Then each table after the ones it points to
    const { rows: links } = await client.query(
      `select conrelid::regclass::text as from, confrelid::regclass::text as to from pg_constraint where contype = 'f' and conrelid <> confrelid`,
    )
    // regclass leaves out "public."
    const full = (name) => (name.includes('.') ? name : `public.${name}`)
    const order = new Set()
    const visit = (table) => {
      if (order.has(table)) return
      for (const link of links) if (full(link.from) === table && full(link.to) in tables) visit(full(link.to))
      order.add(table)
    }
    Object.keys(tables).forEach(visit)

    const added = {}
    await client.query('begin')
    for (const table of order) {
      const { rows } = await client.query(
        `select string_agg(quote_ident(attname), ', ' order by attnum) as columns from pg_attribute where attrelid = $1::regclass and attnum > 0 and not attisdropped and attgenerated = ''`,
        [table],
      )
      const { rowCount } = await client.query(
        `insert into ${table} (${rows[0].columns}) overriding system value select ${rows[0].columns} from json_populate_recordset(null::${table}, $1::json -> 'tables' -> $2) on conflict do nothing`,
        [text, table],
      )
      added[table] = rowCount
    }
    await client.query('commit')
    return added
  } finally {
    await client.end()
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [action, ...rest] = process.argv.slice(2)
  if (action === 'get' && rest.length === 2) download(...rest)
  else if (action === 'restore' && rest.length === 1) {
    const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret, SUPABASE_DB_URL: db } = process.env
    if (!url || !secret || !db) throw new Error('Set SUPABASE_URL, SUPABASE_SECRET_KEY and SUPABASE_DB_URL')
    console.log('Rows added:', await restore(rest[0], { url, secret, db }))
  } else throw new Error('Use: get <day> <folder>, or restore <folder>')
}
