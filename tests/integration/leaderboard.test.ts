import { beforeEach, describe, expect, it } from 'vitest'
import { categories, resultsOf, type Category } from '../../src/features/game/sim/results'
import { RULES, type Tape } from '../../src/features/game/sim/tape'
import { past } from '../../supabase/functions/trial-scores/past'
import { playTape } from '../support/bot'
import { admin, callFunction, configured, passed, sql, visitor } from '../support/local'

if (!configured) throw new Error('Start the local Supabase stack first: npm run db:start')

const post = (body: unknown, method?: string) => callFunction('trial-scores', body && typeof body === 'object' ? { ...passed, ...body } : body, method)
const outcome = async (response: Response) => [response.status, await response.json()] as const

// Seeds whose runs end well before the longest the function accepts
const good = playTape('enten', 12)
const better = playTape('kuregumo', 6)
const [goodResults, betterResults] = [good, better].map(({ run }) => resultsOf(run)) as [ReturnType<typeof resultsOf>, ReturnType<typeof resultsOf>]
/** The lists a run gets onto, since a zero isn't kept. */
const listsOf = (results: typeof goodResults) => categories.filter((id) => results[id] > 0)
const board = async () => (await sql('select name, category, value::int from public.trial_records order by category')) as { name: string; category: Category; value: number }[]

const heron = { name: 'Quiet_Heron', key: '1'.repeat(32) }
const fox = { name: 'Late_Fox', key: '2'.repeat(32) }

/**
 * A run in which the player only stands there. A tape has to stop on the tick the run ends. Trying every length plays the
 * run again for each, which takes too long once a player lasts, so this plays one that is too long and sees how far it got.
 */
const idleTape = (rules: (typeof past)[number]): Tape => {
  const lasting = (keys: number[]): Tape => ({ rules: rules.RULES, blade: 'enten', seed: 1, forged: false, difficulty: 'steady', levels: [{ keys }] })
  let read = 0
  const ticks = Array.from({ length: 6000 }, () => [0, 1]).flat()
  rules.replay(lasting(new Proxy(ticks, { get: (keys, at) => ((read = typeof at === 'string' && /^\d+$/.test(at) ? Number(at) : read), Reflect.get(keys, at) as unknown) })))
  // The last pair it read is the one that came after the end
  const tape = lasting([0, Math.floor(read / 2)])
  if (!rules.replay(tape)) throw new Error('Nobody hit the player')
  return tape
}

describe('the leaderboard', () => {
  beforeEach(async () => {
    await sql('truncate public.trial_records, private.trial_posts, private.players, private.name_claims cascade')
    for (const player of [heron, fox]) expect((await admin().rpc('claim_name_for', { ...player, who: '00' })).data).toBe('ok')
  })

  it('keeps each player once on every list, with their best at it', async () => {
    for (const { tape } of [good, better, good]) expect((await post({ ...heron, name: 'quiet_heron', tape })).status).toBe(200)
    const rows = await board()
    expect(rows.map(({ category }) => category).sort()).toEqual([...new Set([...listsOf(goodResults), ...listsOf(betterResults)])].sort())
    for (const { name, category, value } of rows) expect([name, value], category).toEqual([heron.name, Math.max(goodResults[category], betterResults[category])])
  })

  it('only takes a name from whoever claimed it', async () => {
    for (const player of [{ ...heron, key: fox.key }, { name: 'Nobody_Yet', key: heron.key }]) expect(await outcome(await post({ ...player, tape: good.tape }))).toEqual([403, { error: 'not-yours' }])
    expect(await outcome(await post({ name: heron.name, tape: good.tape }))).toEqual([400, { error: 'invalid' }])
    expect(await board()).toEqual([])
  })

  it('works out the results itself, and ranks each list by itself', async () => {
    expect(await outcome(await post({ ...heron, tape: good.tape, results: { score: 1e9 } }))).toEqual([200, { results: goodResults, places: Object.fromEntries(listsOf(goodResults).map((id) => [id, 1])) }])
    const [status, answer] = await outcome(await post({ ...fox, tape: better.tape }))
    expect(status).toBe(200)
    expect(answer).toEqual({ results: betterResults, places: Object.fromEntries(listsOf(betterResults).map((id) => [id, goodResults[id] > betterResults[id] ? 2 : 1])) })
    const { data } = await visitor().from('trial_records').select('name, blade, value').eq('category', 'score').order('value', { ascending: false })
    expect(data?.map(({ value }) => value)).toEqual([goodResults.score, betterResults.score].sort((a, b) => b - a))
  })

  it('counts a run once, however often it is posted', async () => {
    await post({ ...heron, tape: good.tape })
    expect(await outcome(await post({ ...fox, tape: good.tape }))).toEqual([200, { results: goodResults, places: {} }])
    expect(new Set((await board()).map(({ name }) => name))).toEqual(new Set([heron.name]))
  })

  it('refuses anything that isn’t a real run', async () => {
    const forged = structuredClone(good.tape)
    forged.levels[0]!.keys.splice(0, 40)
    expect(await outcome(await post({ ...heron, tape: forged }))).toEqual([422, { error: 'mismatch' }])
    expect(await outcome(await post({ ...heron, tape: { ...good.tape, rules: 999 } }))).toEqual([409, { error: 'old-rules' }])
    expect(await outcome(await post({ ...heron, name: 'someone@example.com', tape: good.tape }))).toEqual([400, { error: 'invalid' }])
    expect(await outcome(await post({ ...heron, tape: null }))).toEqual([400, { error: 'invalid' }])
    expect(await outcome(await post('{'))).toEqual([400, { error: 'invalid' }])
    expect(await outcome(await post('x'.repeat(1_600_000)))).toEqual([413, { error: 'too-long' }])
    expect((await post(null, 'PUT')).status).toBe(405)
    expect(await board()).toEqual([])
  })

  it('says which rules it accepts', async () => {
    const response = await callFunction('trial-scores', undefined, 'GET')
    expect(await outcome(response)).toEqual([200, { rules: [RULES, ...past.map((rules) => rules.RULES)] }])
  })

  // Empty until `npm run functions:past` has run, as it has before these tests on GitHub
  it.skipIf(past.length === 0)('still takes runs played under the rules before', async () => {
    for (const rules of past) {
      const tape = idleTape(rules)
      expect(await outcome(await post({ ...heron, tape })), `rules ${rules.RULES}`).toMatchObject([200, { results: rules.resultsOf(rules.replay(tape)!) }])
      expect(rules.replay({ ...tape, rules: RULES })).toBeNull()
    }
  })

  it('refuses a visitor who hasn’t passed the bot check', async () => {
    expect(await outcome(await callFunction('trial-scores', { ...heron, tape: good.tape }))).toEqual([403, { error: 'check' }])
    expect(await board()).toEqual([])
    expect(await sql('select 1 from private.trial_posts')).toEqual([])
  })

  it('stops after ten posts an hour, and keeps no address', async () => {
    const statuses: number[] = []
    for (let i = 0; i < 11; i++) statuses.push((await post({ ...heron, tape: good.tape })).status)
    expect(statuses).toEqual([...Array<number>(10).fill(200), 429])
    const kept = await sql('select who from private.trial_posts')
    expect(new Set(kept.map(({ who }) => who)).size).toBe(1)
    expect(kept[0].who).toMatch(/^[0-9a-f]{64}$/)
    // Rows from yesterday go away with the next post
    await sql(`update private.trial_posts set created_at = now() - interval '25 hours'`)
    expect((await post({ ...heron, tape: good.tape })).status).toBe(200)
    expect(await sql('select 1 from private.trial_posts')).toHaveLength(1)
  })

  it('lets visitors read the board and nothing else', async () => {
    await post({ ...heron, tape: good.tape })
    const before = await board()
    const anyone = visitor()
    expect((await anyone.from('trial_records').select('id, category, value, name, blade, created_at')).data).toHaveLength(listsOf(goodResults).length)
    expect((await anyone.from('trial_records').select('seed')).error).not.toBeNull()
    expect((await anyone.from('trial_records').select('player')).error).not.toBeNull()
    expect((await anyone.from('trial_records').insert({ name: fox.name, player: crypto.randomUUID(), blade: 'enten', category: 'score', value: 1e9, seed: 1, rules: 1 })).error).not.toBeNull()
    expect((await anyone.from('trial_records').update({ value: 1e9 }).eq('name', heron.name)).error).not.toBeNull()
    expect((await anyone.from('trial_records').delete().eq('name', heron.name)).error).not.toBeNull()
    expect((await anyone.rpc('trial_record', { ...fox, blade: 'enten', seed: 1, rules: 1, results: { score: 1e9 } })).error).not.toBeNull()
    expect((await anyone.rpc('trial_admit', { who: 'x' })).error).not.toBeNull()
    expect(await board()).toEqual(before)
  })
})
