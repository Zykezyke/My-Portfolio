/* Sets a username aside for a visitor who passed the bot check. Answers what `claim_name_for` in
   supabase/migrations does: 'ok', 'taken', 'invalid' or 'too-many'. */
import { isName } from '../../../src/lib/playerName.ts'
import { answer, cors, passedCheck, readBody, rpc, visitor } from '../_shared/server.ts'

const MAX_BYTES = 5000

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (request.method !== 'POST') return answer(405, { error: 'method' })
  try {
    const text = await readBody(request, MAX_BYTES)
    if (text === null) return answer(413, { error: 'too-long' })
    let body: { name?: unknown; key?: unknown; token?: unknown } | null
    try {
      body = JSON.parse(text)
    } catch {
      return answer(400, { error: 'invalid' })
    }
    const { name, key, token } = body ?? {}
    if (!isName(name) || typeof key !== 'string' || !/^[0-9a-f]{32}$/.test(key)) return answer(200, 'invalid')
    if (!(await passedCheck(token))) return answer(403, { error: 'check' })
    return answer(200, await rpc('claim_name_for', { name, key, who: await visitor(request, 'name') }))
  } catch (error) {
    // The details stay in the log
    console.error(JSON.stringify({ event: 'failed', message: String(error) }))
    return answer(500, { error: 'server' })
  }
})
