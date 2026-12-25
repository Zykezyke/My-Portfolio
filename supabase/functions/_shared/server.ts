/* What the Edge Functions share: answers, calls to the database, and telling people from bots. */

const url = Deno.env.get('SUPABASE_URL')!
const secret: string = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, content-type',
  'Access-Control-Allow-Methods': 'POST',
}
export const answer = (status: number, body: unknown) => Response.json(body, { status, headers: cors })
export const log = (event: string, detail: Record<string, unknown> = {}) => console.log(JSON.stringify({ event, ...detail }))

export const rpc = async (name: string, args: Record<string, unknown>) => {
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
export const readBody = async (request: Request, maxBytes: number) => {
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of request.body ?? []) {
    size += chunk.length
    if (size > maxBytes) return null
    chunks.push(chunk)
  }
  return new Blob(chunks as BlobPart[]).text()
}

/** Tells visitors apart for a day without keeping their address: a keyed hash of it, the date and what it is for. */
export const visitor = async (request: Request, purpose: string) => {
  const ip = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  const bytes = (text: string) => new TextEncoder().encode(text)
  const key = await crypto.subtle.importKey('raw', bytes(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const hash = await crypto.subtle.sign('HMAC', key, bytes(`${purpose} ${new Date().toISOString().slice(0, 10)} ${ip}`))
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/**
 * Whether the bot check in the visitor's browser (src/lib/botCheck.ts) was passed. Each token works once, for five
 * minutes. Without the secret, nobody passes. Throws when Cloudflare can't be asked.
 */
export const passedCheck = async (token: unknown) => {
  if (typeof token !== 'string' || token.length === 0 || token.length > 2048) return false
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: Deno.env.get('TURNSTILE_SECRET_KEY') ?? '', response: token }),
    signal: AbortSignal.timeout(8000),
  })
  const result = (await response.json()) as { success: boolean; 'error-codes'?: string[] }
  if (!result.success) log('check-refused', { codes: result['error-codes'] })
  return result.success === true
}
