import { randomBytes } from 'node:crypto'
import { beforeEach, describe, expect, it } from 'vitest'
import { callFunction, configured, passed, sql, visitor } from '../support/local'

if (!configured) throw new Error('Start the local Supabase stack first: npm run db:start')

const newKey = () => randomBytes(16).toString('hex')
const claim = async (name: string, key: string) => {
  const response = await callFunction('claim-name', { ...passed, name, key })
  if (!response.ok) throw new Error(`claim-name answered ${response.status}`)
  return (await response.json()) as string
}

describe('usernames', () => {
  beforeEach(() => sql('truncate public.trial_scores, public.trial_records, private.players, private.name_claims'))

  it('gives each name to one visitor, whatever its capitals, and keeps it as typed', async () => {
    const [mine, theirs] = [newKey(), newKey()]
    expect(await claim('Quiet_Heron', mine)).toBe('ok')
    expect(await claim('quiet_heron', mine)).toBe('ok')
    expect(await claim('QUIET_HERON', theirs)).toBe('taken')
    // A name can't be changed
    expect(await claim('Late_Fox', mine)).toBe('taken')
    expect(await claim('Late_Fox', theirs)).toBe('ok')
    expect(await sql('select name from private.players order by created_at')).toEqual([{ name: 'Quiet_Heron' }, { name: 'Late_Fox' }])
    expect(await sql('select private.holds_name($1, $2) as mine, private.holds_name($1, $3) as theirs', ['quiet_heron', mine, theirs])).toEqual([{ mine: true, theirs: false }])
  })

  it('gives a name to only one of several visitors who ask at once', async () => {
    const answers = await Promise.all(Array.from({ length: 6 }, () => claim('Quiet_Heron', newKey())))
    expect(answers.sort()).toEqual(['ok', ...Array<string>(5).fill('taken')])
  })

  it('refuses names and keys that break the rules', async () => {
    for (const name of ['ab', '9lives', 'two words', 'me@example.com', 'Sh1t_head', 'a'.repeat(17)]) expect(await claim(name, newKey()), name).toBe('invalid')
    expect(await claim('Quiet_Heron', 'short')).toBe('invalid')
    expect(await sql('select 1 from private.players')).toEqual([])
  })

  it('stops after twenty tries an hour, and keeps no address', async () => {
    const answers: string[] = []
    for (let i = 0; i < 21; i++) answers.push(await claim(`Heron_x${i}`, newKey()))
    expect(answers).toEqual([...Array<string>(20).fill('ok'), 'too-many'])
    const kept = await sql(`select distinct encode(who, 'hex') as who from private.name_claims`)
    expect(kept).toEqual([{ who: expect.stringMatching(/^[0-9a-f]{64}$/) }])
  })

  it('refuses a visitor who hasn’t passed the bot check, and any way around it', async () => {
    const player = { name: 'Quiet_Heron', key: newKey() }
    for (const extra of [{}, { token: '' }, { token: 7 }, { token: 'x'.repeat(3000) }]) {
      const response = await callFunction('claim-name', { ...player, ...extra })
      expect([response.status, await response.json()]).toEqual([403, { error: 'check' }])
    }
    expect((await visitor().rpc('claim_name_for', { ...player, who: '00' })).error).toBeTruthy()
    expect((await visitor().rpc('claim_name' as 'claim_name_for', player as never)).error).toBeTruthy()
    expect((await callFunction('claim-name', '{')).status).toBe(400)
    expect((await callFunction('claim-name', 'x'.repeat(6000))).status).toBe(413)
    expect((await callFunction('claim-name', null, 'GET')).status).toBe(405)
    expect(await sql('select 1 from private.players')).toEqual([])
  })

  it('hides everyone’s names and keys from visitors', async () => {
    const anyone = visitor().schema('private' as 'public')
    expect((await anyone.from('players' as 'posts').select('*')).error).toBeTruthy()
    expect((await anyone.rpc('holds_name' as 'claim_name_for', { name: 'Quiet_Heron', key: newKey() } as never)).error).toBeTruthy()
  })
})
