import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isName } from '../../src/lib/playerName'

const check = vi.fn<() => Promise<string>>()

/** The module as it is on a site with a Supabase project, whose server gives `answers` in turn. */
const withServer = async (...answers: (string | Error)[]) => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://project.example')
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'public')
  const asked = vi.fn<(url: string, request: RequestInit) => Promise<Response>>(() => {
    const answer = answers.shift()
    return answer instanceof Error || answer === undefined ? Promise.reject(answer ?? new Error('Not expected')) : Promise.resolve(Response.json(answer))
  })
  vi.stubGlobal('fetch', asked)
  vi.resetModules()
  vi.doMock('../../src/lib/botCheck', () => ({ passBotCheck: check }))
  return { ...(await import('../../src/lib/player')), asked }
}

describe('usernames', () => {
  beforeEach(() => {
    localStorage.clear()
    check.mockReset().mockResolvedValue('passed')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.stubGlobal('fetch', undefined)
  })

  it.each(['Zyke', 'abc', 'Quiet_Heron', 'grape99', 'a234567890123456'])('allows %s', (name) => expect(isName(name)).toBe(true))
  it.each(['ab', '9lives', 'two words', 'me@example.com', 'a2345678901234567', 'Sh1t_head', 'adm1n', '', null])('refuses %s', (name) => expect(isName(name)).toBe(false))

  it('keeps a claimed name for good', async () => {
    const { claimName, loadPlayer, asked } = await withServer('ok')
    expect(await claimName('Zyke')).toBe('ok')
    const player = loadPlayer()
    expect(player).toMatchObject({ v: 1, name: 'Zyke', claimed: true })
    expect(JSON.parse(asked.mock.calls[0]![1].body as string)).toEqual({ name: 'Zyke', key: player!.key, token: 'passed' })
    expect(await claimName('Other')).toBe('ok')
    expect(loadPlayer()).toEqual(player)
    expect(asked).toHaveBeenCalledOnce()
  })

  it('keeps nothing when the name is taken', async () => {
    const { claimName, loadPlayer } = await withServer('taken')
    expect(await claimName('Zyke')).toBe('taken')
    expect(loadPlayer()).toBeNull()
  })

  it('claims a name later when the server can’t be reached, and lets go of it if it was taken by then', async () => {
    const { claimName, loadPlayer } = await withServer(new Error('Offline'), new Error('Offline'), 'taken', 'ok')
    expect(await claimName('Zyke')).toBe('ok')
    expect(loadPlayer()).toMatchObject({ name: 'Zyke', claimed: false })
    expect(await claimName('Zyke')).toBe('ok')
    expect(await claimName('Zyke')).toBe('taken')
    expect(loadPlayer()).toBeNull()
    expect(await claimName('Zyke2')).toBe('ok')
    expect(loadPlayer()).toMatchObject({ name: 'Zyke2', claimed: true })
  })

  it('claims a name later when the bot check isn’t passed', async () => {
    const { claimName, loadPlayer, asked } = await withServer('ok')
    check.mockRejectedValueOnce(new Error('Not passed'))
    expect(await claimName('Zyke')).toBe('ok')
    expect(loadPlayer()).toMatchObject({ name: 'Zyke', claimed: false })
    expect(asked).not.toHaveBeenCalled()
    expect(await claimName('Zyke')).toBe('ok')
    expect(loadPlayer()).toMatchObject({ name: 'Zyke', claimed: true })
  })

  it('ignores a stored name that was tampered with', async () => {
    const { parsePlayer } = await withServer()
    const good = { v: 1, name: 'Zyke', key: 'a'.repeat(32), claimed: true }
    expect(parsePlayer(JSON.stringify(good))).toEqual(good)
    for (const bad of [{ ...good, v: 2 }, { ...good, name: '<b>' }, { ...good, key: 'x' }, { ...good, claimed: 'yes' }]) expect(parsePlayer(JSON.stringify(bad))).toBeNull()
    expect(parsePlayer('{')).toBeNull()
  })
})
