import { supabase } from '../../lib/supabase/client'

/* The admin asks for a code from an authenticator app once per device. A remembered device keeps a random
   key, and the database keeps the key's hash. The rules are in supabase/migrations/20261225130000_trusted_devices.sql. */

const KEY = 'blog-device'

const stored = () => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    // Storage is blocked, so the device can't be remembered
    return null
  }
}

export type Access = 'owner' | 'code' | 'none'

/** What this session may do. Lets a remembered device in on the way. */
export const loadAccess = async (): Promise<Access> => {
  const ask = async () => {
    const { data, error } = await supabase.rpc('blog_access')
    if (error) throw error
    return data as Access
  }
  const access = await ask()
  const key = stored()
  if (access !== 'code' || !key) return access
  const { data: known, error } = await supabase.rpc('use_trusted_device', { key })
  if (error) throw error
  return known ? ask() : access
}

/** Such as "Chrome on Android", to tell devices apart in the list. */
export const deviceName = (agent = navigator.userAgent) => {
  const first = (names: [RegExp, string][], other: string) => names.find(([pattern]) => pattern.test(agent))?.[1] ?? other
  const browser = first([[/Edg/, 'Edge'], [/OPR|Opera/, 'Opera'], [/Firefox|FxiOS/, 'Firefox'], [/SamsungBrowser/, 'Samsung Internet'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']], 'A browser')
  const system = first([[/Android/, 'Android'], [/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Windows/, 'Windows'], [/Mac OS/, 'Mac'], [/Linux/, 'Linux']], 'an unknown system')
  return `${browser} on ${system}`
}

/** Call right after a code was accepted. */
export const rememberDevice = async () => {
  const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('')
  // First here, so that a browser that can't keep it isn't put on the list
  localStorage.setItem(KEY, key)
  const { error } = await supabase.rpc('trust_device', { key, name: deviceName() })
  if (error) throw error
}

export const enterCode = async (code: string) => {
  const { data, error } = await supabase.auth.mfa.listFactors()
  if (error) throw error
  const factor = data.totp[0]
  if (!factor) throw new Error('No authenticator app is set up')
  return supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.replace(/\s/g, '') })
}

export const wrongCode = (error: Error) => ('status' in error && error.status === 429 ? 'Too many tries. Wait a minute, then try again.' : 'That code didn’t work. Enter the newest one from the app.')
