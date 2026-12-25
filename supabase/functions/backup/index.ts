/* Hands the daily backup (workers/backup/) a copy of the database, and links to the blog's files. It can only read,
   and answers nobody without the backup's key. The key exists only as a secret of the Worker: here is just its hash. */
import postgres from 'npm:postgres@3.4.7'
import { log } from '../_shared/server.ts'

const KEY_HASH = Deno.env.get('BACKUP_KEY_HASH') ?? '26e1b23222956c2305f06809c68e3f339ed2116e116882cbb034c10244b530ee'
const LINK_SECONDS = 900

// Short-lived records, which would be out of date by the time of a restore: rate limits and signed-in devices
const LEFT_OUT = ['name_salts', 'name_claims', 'trial_posts', 'trusted_devices', 'trusted_sessions']

const url = Deno.env.get('SUPABASE_URL')!
const secret: string = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

const allowed = async (request: Request) => {
  const key = request.headers.get('x-backup-key') ?? ''
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('') === KEY_HASH
}

type File = { bucket: string; path: string; size: number; mime: string }
const listFiles = (sql: postgres.Sql | postgres.TransactionSql) =>
  sql<File[]>`
    select bucket_id as bucket, name as path, (metadata ->> 'size')::int as size, metadata ->> 'mimetype' as mime
    from storage.objects where metadata is not null order by created_at`

/** Every table as JSON, all from the same moment. Postgres writes the rows itself, so no number or date changes on the way. */
const readData = (sql: postgres.Sql) =>
  sql.begin('isolation level repeatable read read only', async (sql) => {
    const tables = await sql<{ schema: string; name: string }[]>`
      select schemaname as schema, tablename as name from pg_tables
      where schemaname in ('public', 'private') and not (schemaname = 'private' and tablename in ${sql(LEFT_OUT)}) order by 1, 2`
    const parts: string[] = []
    for (const { schema, name } of tables) {
      const [row] = await sql<{ rows: string }[]>`select coalesce(json_agg(t), '[]')::text as rows from ${sql(`${schema}.${name}`)} t`
      parts.push(`${JSON.stringify(`${schema}.${name}`)}:${row!.rows}`)
    }
    return `{"v":1,"at":${JSON.stringify(new Date())},"files":${JSON.stringify(await listFiles(sql))},"tables":{${parts.join(',')}}}`
  })

const linkFiles = async (sql: postgres.Sql) => {
  const files = await listFiles(sql)
  const links = new Map<string, string>()
  for (const bucket of new Set(files.map((file) => file.bucket))) {
    const paths = files.filter((file) => file.bucket === bucket).map((file) => file.path)
    const response = await fetch(`${url}/storage/v1/object/sign/${bucket}`, {
      method: 'POST',
      headers: { apikey: secret, Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: LINK_SECONDS, paths }),
    })
    if (!response.ok) throw new Error(`Storage answered ${response.status}: ${await response.text()}`)
    for (const { path, signedURL } of (await response.json()) as { path: string; signedURL: string | null }[]) if (signedURL) links.set(`${bucket}/${path}`, `/storage/v1${signedURL}`)
  }
  return files.map(({ bucket, path, size }) => {
    const link = links.get(`${bucket}/${path}`)
    if (!link) throw new Error(`No link for ${bucket}/${path}`)
    return { bucket, path, size, link }
  })
}

Deno.serve(async (request) => {
  if (!(await allowed(request))) return Response.json({ error: 'key' }, { status: 401 })
  const what = new URL(request.url).searchParams.get('what')
  if (request.method !== 'GET' || (what !== 'data' && what !== 'files')) return Response.json({ error: 'request' }, { status: 400 })
  const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 1, prepare: false })
  try {
    if (what === 'files') return Response.json(await linkFiles(sql))
    return new Response(await readData(sql), { headers: { 'Content-Type': 'application/json' } })
  } catch (error) {
    log('failed', { message: String(error) })
    return Response.json({ error: 'server' }, { status: 500 })
  } finally {
    await sql.end()
  }
})
