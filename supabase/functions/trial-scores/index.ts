/* Takes a finished run of The Endless Trial, plays it again, and puts what comes out on the
   leaderboard's lists. The browser sends which buttons were held, never a result. */
import { MAX_TICKS, parseTape, replay, RULES, ticksIn } from '../../../src/features/game/sim/tape.ts'
import { resultsOf } from '../../../src/features/game/sim/results.ts'
import { isName } from '../../../src/lib/playerName.ts'
import { answer, cors, log, passedCheck, readBody, rpc, visitor } from '../_shared/server.ts'

const MAX_BYTES = 1_500_000

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (request.method !== 'POST') return answer(405, { error: 'method' })
  try {
    const text = await readBody(request, MAX_BYTES)
    if (text === null) return answer(413, { error: 'too-long' })
    let body: { name?: unknown; key?: unknown; tape?: unknown; token?: unknown } | null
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

    if (!(await passedCheck(body?.token))) return answer(403, { error: 'check' })
    // Counted before the replay, which is the costly part
    if (!(await rpc('trial_admit', { who: await visitor(request, 'trial') }))) {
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
