/* Takes a finished run of The Endless Trial, plays it again, and puts what comes out on the
   leaderboard's lists. The browser sends which buttons were held, never a result. */
import { MAX_TICKS, parseTape, replay, RULES, ticksIn } from '../../../src/features/game/sim/tape.ts'
import { resultsOf } from '../../../src/features/game/sim/results.ts'
import { isName } from '../../../src/lib/playerName.ts'

const MAX_BYTES = 1_500_000

const url = Deno.env.get('SUPABASE_URL')!
const secret: string = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, content-type',
  'Access-Control-Allow-Methods': 'POST',
}
const answer = (status: number, body: unknown) => Response.json(body, { status, headers: cors })
const log = (event: string, detail: Record<string, unknown> = {}) => console.log(JSON.stringify({ event, ...detail }))

const rpc = async (name: string, args: Record<string, unknown>) => {
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: secret, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error(`${name} answered ${response.status}: ${await response.text()}`)
  return response.json()
}

/** Reads the body, but stops as soon as it is too big. */
const readBody = async (request: Request) => {
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of request.body ?? []) {
    size += chunk.length
    if (size > MAX_BYTES) return null
    chunks.push(chunk)
  }
  return new Blob(chunks as BlobPart[]).text()
}

/** Tells visitors apart for a day without keeping their address: a keyed hash of it and the date. */
const visitor = async (request: Request) => {
  const ip = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  const bytes = (text: string) => new TextEncoder().encode(text)
  const key = await crypto.subtle.importKey('raw', bytes(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const hash = await crypto.subtle.sign('HMAC', key, bytes(`trial ${new Date().toISOString().slice(0, 10)} ${ip}`))
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (request.method !== 'POST') return answer(405, { error: 'method' })
  try {
    const text = await readBody(request)
    if (text === null) return answer(413, { error: 'too-long' })
    let body: { name?: unknown; key?: unknown; tape?: unknown } | null
    try {
      body = JSON.parse(text)
    } catch {
      return answer(400, { error: 'invalid' })
    }
    const tape = parseTape(body?.tape)
    const { name, key } = body ?? {}
    if (!tape || !isName(name) || typeof key !== 'string' || !/^[0-9a-f]{32}$/.test(key)) return answer(400, { error: 'invalid' })
    if (tape.rules !== RULES) return answer(409, { error: 'old-rules' })
    if (ticksIn(tape) > MAX_TICKS) return answer(413, { error: 'too-long' })

    // Counted before the replay, which is the costly part
    if (!(await rpc('trial_admit', { who: await visitor(request) }))) {
      log('limited')
      return answer(429, { error: 'too-many' })
    }
    const started = performance.now()
    const run = replay(tape)
    const ms = Math.round(performance.now() - started)
    if (!run) {
      log('refused', { ms, levels: tape.levels.length })
      return answer(422, { error: 'mismatch' })
    }
    const results = resultsOf(run)
    const places = await rpc('trial_record', { name, key, blade: run.blade, seed: run.seed, rules: tape.rules, results })
    if (places === null) {
      log('not-yours')
      return answer(403, { error: 'not-yours' })
    }
    log('posted', { ms, ...results })
    return answer(200, { places, results })
  } catch (error) {
    // The details stay in the log
    console.error(JSON.stringify({ event: 'failed', message: String(error) }))
    return answer(500, { error: 'server' })
  }
})
