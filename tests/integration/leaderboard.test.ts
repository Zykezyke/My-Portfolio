import { beforeEach, describe, expect, it } from 'vitest'
import { playTape } from '../support/bot'
import { configured, sql, visitor } from '../support/local'

if (!configured) throw new Error('Start the local Supabase stack first: npm run db:start')

const address = `${process.env.VITE_SUPABASE_URL}/functions/v1/trial-scores`
const post = (body: unknown, method = 'POST') => fetch(address, { method, headers: { 'Content-Type': 'application/json' }, ...(method === 'POST' && { body: typeof body === 'string' ? body : JSON.stringify(body) }) })
const outcome = async (response: Response) => [response.status, await response.json()] as const

const good = playTape('enten', 11)
const better = playTape('kuregumo', 5, 0.95)

describe('the leaderboard', () => {
  beforeEach(() => sql('truncate public.trial_scores, private.trial_posts'))

  it('works out the score itself, and ranks it', async () => {
    const results = [await outcome(await post({ name: 'Quiet Heron', tape: good.tape, score: 1e9 })), await outcome(await post({ name: 'Late Fox', tape: better.tape }))]
    const order = [good, better].sort((a, b) => b.run.score - a.run.score)
    expect(results[0]).toEqual([200, { rank: 1, level: good.run.level, score: good.run.score }])
    expect(results[1]).toEqual([200, { rank: order.indexOf(better) + 1, level: better.run.level, score: better.run.score }])
    const { data } = await visitor().from('trial_scores').select('name, blade, level, score').order('score', { ascending: false })
    expect(data?.map(({ score }) => score)).toEqual(order.map(({ run }) => run.score))
  })

  it('counts a run once, however often it is posted', async () => {
    await post({ name: 'Quiet Heron', tape: good.tape })
    expect(await outcome(await post({ name: 'Late Fox', tape: good.tape }))).toEqual([200, { rank: 1, level: good.run.level, score: good.run.score }])
    expect(await sql('select name from public.trial_scores')).toEqual([{ name: 'Quiet Heron' }])
  })

  it('refuses anything that isn’t a real run', async () => {
    const forged = structuredClone(good.tape)
    forged.levels[0]!.keys.splice(0, 40)
    expect(await outcome(await post({ name: 'Quiet Heron', tape: forged }))).toEqual([422, { error: 'mismatch' }])
    expect(await outcome(await post({ name: 'Quiet Heron', tape: { ...good.tape, rules: 999 } }))).toEqual([409, { error: 'old-rules' }])
    expect(await outcome(await post({ name: 'someone@example.com', tape: good.tape }))).toEqual([400, { error: 'invalid' }])
    expect(await outcome(await post({ name: 'Quiet Heron', tape: null }))).toEqual([400, { error: 'invalid' }])
    expect(await outcome(await post('{'))).toEqual([400, { error: 'invalid' }])
    expect(await outcome(await post('x'.repeat(1_600_000)))).toEqual([413, { error: 'too-long' }])
    expect((await post(null, 'GET')).status).toBe(405)
    expect(await sql('select 1 from public.trial_scores')).toEqual([])
  })

  it('stops after ten posts an hour, and keeps no address', async () => {
    const statuses: number[] = []
    for (let i = 0; i < 11; i++) statuses.push((await post({ name: 'Quiet Heron', tape: good.tape })).status)
    expect(statuses).toEqual([...Array<number>(10).fill(200), 429])
    const kept = await sql('select who from private.trial_posts')
    expect(new Set(kept.map(({ who }) => who)).size).toBe(1)
    expect(kept[0].who).toMatch(/^[0-9a-f]{64}$/)
    // Rows from yesterday go away with the next post
    await sql(`update private.trial_posts set created_at = now() - interval '25 hours'`)
    expect((await post({ name: 'Quiet Heron', tape: good.tape })).status).toBe(200)
    expect(await sql('select 1 from private.trial_posts')).toHaveLength(1)
  })

  it('lets visitors read the board and nothing else', async () => {
    await post({ name: 'Quiet Heron', tape: good.tape })
    const anyone = visitor()
    expect((await anyone.from('trial_scores').select('id, name, blade, level, score, created_at')).data).toHaveLength(1)
    expect((await anyone.from('trial_scores').select('seed')).error).not.toBeNull()
    expect((await anyone.from('trial_scores').insert({ name: 'Late Fox', blade: 'enten', level: 99, score: 1e9, seed: 1, rules: 1 })).error).not.toBeNull()
    expect((await anyone.from('trial_scores').update({ score: 1e9 }).eq('name', 'Quiet Heron')).error).not.toBeNull()
    expect((await anyone.from('trial_scores').delete().eq('name', 'Quiet Heron')).error).not.toBeNull()
    expect((await anyone.rpc('trial_post', { name: 'Late Fox', blade: 'enten', level: 99, score: 1e9, seed: 1, rules: 1 })).error).not.toBeNull()
    expect((await anyone.rpc('trial_admit', { who: 'x' })).error).not.toBeNull()
    expect(await sql('select name, score::int from public.trial_scores')).toEqual([{ name: 'Quiet Heron', score: good.run.score }])
  })
})
