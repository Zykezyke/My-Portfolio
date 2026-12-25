/* The site's daily backup. Copies the database and the blog's files out of Supabase into this Cloudflare account's
   private key-value storage. See "Backups" in README.md.

   data/<day>                     the database that day, as JSON
   files/<bucket>/<path>/<part>   an uploaded file, in parts, because one value can hold 25 MiB
   latest                         when the last complete backup was made */

const DAY = 86_400
const PART = 20 * 1024 * 1024
// The free plan allows 50 requests a run. If more files are new than that, the next days fetch the rest.
const MAX_FETCHES = 45

const listAll = async (store, prefix) => {
  const keys = []
  let page
  do {
    page = await store.list({ prefix, cursor: page?.cursor })
    keys.push(...page.keys)
  } while (!page.list_complete)
  return keys
}

const get = async (address, headers) => {
  const response = await fetch(address, { headers, signal: AbortSignal.timeout(60_000) })
  if (!response.ok) throw new Error(`${new URL(address).pathname} answered ${response.status}`)
  return response
}

/** Whether a day's copy has had its time: a month, or a year for the first of a month. */
export const isOld = (day, today) => {
  const age = (Date.parse(today) - Date.parse(day)) / 1000 / DAY
  return age > (day.endsWith('-01') ? 366 : 30)
}

export const backUp = async (env, now) => {
  const store = env.BACKUPS
  const ask = (what) => get(`${env.SUPABASE_URL}/functions/v1/backup?what=${what}`, { 'x-backup-key': env.BACKUP_KEY })
  const today = now.toISOString().slice(0, 10)

  await store.put(`data/${today}`, (await ask('data')).body)

  // Files never change under the same name, so each is copied once
  const files = await (await ask('files')).json()
  const kept = new Map((await listAll(store, 'files/')).map((key) => [key.name, key]))
  const wanted = files.flatMap(({ bucket, path, size, link }) =>
    Array.from({ length: Math.max(1, Math.ceil(size / PART)) }, (_, part) => ({ name: `files/${bucket}/${path}/${part}`, link, from: part * PART, size })),
  )
  const missing = wanted.filter(({ name }) => !kept.has(name) || kept.get(name).expiration)
  for (const { name, link, from, size } of missing.slice(0, MAX_FETCHES)) {
    const range = size > PART ? { Range: `bytes=${from}-${Math.min(from + PART, size) - 1}` } : {}
    await store.put(name, (await get(env.SUPABASE_URL + link, range)).body)
  }

  // A file deleted from the blog stays for a year, as long as the oldest copy of the database that may name it
  const names = new Set(wanted.map(({ name }) => name))
  for (const { name, expiration } of kept.values()) {
    if (!expiration && !names.has(name)) await store.put(name, await store.get(name, 'arrayBuffer'), { expirationTtl: 366 * DAY })
  }

  // Only now that there is a new copy. If backups ever stop, the old ones stay.
  for (const { name } of await listAll(store, 'data/')) if (isOld(name.slice(5), today)) await store.delete(name)

  if (missing.length > MAX_FETCHES) throw new Error(`${missing.length - MAX_FETCHES} files are left for the next run`)
  await store.put('latest', now.toISOString())
  console.log(`Backed up, with ${missing.length} new file parts`)
}

export default {
  scheduled: (controller, env) => backUp(env, new Date(controller.scheduledTime)),
  /** Says only when the last complete backup was made. .github/workflows/backup-check.yml asks. */
  fetch: async (_request, env) => Response.json({ latest: await env.BACKUPS.get('latest') }),
}
