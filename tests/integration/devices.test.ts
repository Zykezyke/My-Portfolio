import { randomBytes } from 'node:crypto'
import { beforeEach, describe, expect, it } from 'vitest'
import { appCode, configured, owner, ownerDevice, resetBlog, sql, stranger, visitor } from '../support/local'

if (!configured) throw new Error('Start the local Supabase stack first: npm run db:start')

type Client = ReturnType<typeof visitor>
const newKey = () => randomBytes(32).toString('hex')
/** Signed in with the password and nothing else. */
const passwordOnly = async (account = owner) => {
  const client = visitor()
  const { error } = await client.auth.signInWithPassword(account)
  if (error) throw error
  return client
}
const access = async (client: Client) => (await client.rpc('blog_access')).data
const setUp = async (client: Client) => {
  const { data, error } = await client.auth.mfa.enroll({ factorType: 'totp' })
  if (error) throw error
  const answer = await client.auth.mfa.challengeAndVerify({ factorId: data.id, code: appCode(data.totp.secret) })
  if (answer.error) throw answer.error
  return data
}

describe('the owner’s second step', () => {
  beforeEach(resetBlog)

  it('shuts the owner’s password out of everything by itself', async () => {
    await sql(`insert into public.posts (owner_id, title) select user_id, 'A secret draft' from private.blog_owners`)
    const client = await passwordOnly()
    expect(await access(client)).toBe('code')
    expect((await client.from('posts').select('id')).data).toEqual([])
    expect((await client.from('categories').insert({ name: 'New', slug: 'new' } as never)).error).toBeTruthy()
    expect((await client.storage.from('blog-image').upload('x.png', new Blob(['x']), { contentType: 'image/png' })).error).toBeTruthy()
    expect((await client.rpc('trust_device', { key: newKey(), name: 'Mine' })).error).toBeTruthy()
    expect((await client.rpc('trusted_devices')).data).toEqual([])
    expect((await client.rpc('use_trusted_device', { key: newKey() })).data).toBe(false)
    const [{ id }] = await sql('select id from private.trusted_devices')
    expect((await client.rpc('forget_device', { device: id })).error).toBeTruthy()
    expect(await access(client)).toBe('code')
  })

  it('asks for a code once per device', async () => {
    const first = await passwordOnly()
    await setUp(first)
    expect(await access(first)).toBe('owner')
    const key = newKey()
    expect((await first.rpc('trust_device', { key, name: 'Laptop' })).error).toBeNull()
    await first.auth.signOut({ scope: 'local' })

    const again = await passwordOnly()
    expect(await access(again)).toBe('code')
    expect((await again.rpc('use_trusted_device', { key })).data).toBe(true)
    expect(await access(again)).toBe('owner')
    // A remembered device can't vouch for another, nor swap the authenticator app
    expect((await again.rpc('trust_device', { key: newKey(), name: 'Phone' })).error).toBeTruthy()
    expect((await again.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Second' })).error).toBeTruthy()
    // Only the key's hash is kept
    expect(await sql(`select 1 from private.trusted_devices where key_hash = sha256(convert_to($1, 'UTF8'))`, [key])).toHaveLength(1)
  })

  it('signs a removed device out at once', async () => {
    const lost = await passwordOnly()
    await lost.rpc('use_trusted_device', { key: ownerDevice })
    expect(await access(lost)).toBe('owner')
    const mine = await passwordOnly()
    await setUp(mine)
    await lost.auth.signInWithPassword(owner)
    await lost.rpc('use_trusted_device', { key: ownerDevice })
    const { data } = await mine.rpc('trusted_devices')
    expect(data).toMatchObject([{ name: 'Test device', here: false }])
    expect((await mine.rpc('forget_device', { device: data![0]!.id })).error).toBeNull()
    expect(await access(lost)).toBe('code')
    expect((await lost.rpc('use_trusted_device', { key: ownerDevice })).data).toBe(false)
    expect((await lost.auth.getUser()).error).toBeTruthy()
    expect(await access(mine)).toBe('owner')
  })

  it('gives nobody else anything', async () => {
    const theirs = await passwordOnly(stranger)
    await setUp(theirs)
    expect(await access(theirs)).toBe('none')
    expect((await theirs.rpc('use_trusted_device', { key: ownerDevice })).data).toBe(false)
    expect((await theirs.rpc('trust_device', { key: newKey(), name: 'Mine' })).error).toBeTruthy()
    expect((await visitor().rpc('use_trusted_device', { key: ownerDevice })).error).toBeTruthy()
    expect((await visitor().rpc('trusted_devices')).error).toBeTruthy()
  })
})
