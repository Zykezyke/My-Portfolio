import { passBotCheck } from './botCheck'
import { isName } from './playerName'
import { supabaseKey, supabaseUrl } from './supabase/config'

/* The visitor's username, shared by The Forge and the game. It stays in this browser until the
   site's data is cleared, and there is no account. The key is random and proves that a claimed name
   is theirs. */

export { isName }

export interface Player {
  v: 1
  name: string
  key: string
  /** Whether the server has set the name aside for them. False while there is no server to ask. */
  claimed: boolean
}

const KEY = 'player'

export const parsePlayer = (text: string | null): Player | null => {
  try {
    const player = JSON.parse(text ?? 'null') as Player | null
    if (player?.v !== 1 || !isName(player.name) || !/^[0-9a-f]{32}$/.test(player.key) || typeof player.claimed !== 'boolean') return null
    const { v, name, key, claimed } = player
    return { v, name, key, claimed }
  } catch {
    return null
  }
}

/** Kept here too, for browsers that block storage. */
let current: Player | null = null

export const loadPlayer = (): Player | null => {
  try {
    current = parsePlayer(localStorage.getItem(KEY))
  } catch {
    // Storage is blocked, so the name lasts as long as the page
  }
  return current
}

const save = (player: Player | null) => {
  current = player
  try {
    if (player) localStorage.setItem(KEY, JSON.stringify(player))
    else localStorage.removeItem(KEY)
  } catch {
    // See above
  }
}

const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')

const ask = async (name: string, key: string): Promise<unknown> => {
  const token = await passBotCheck()
  const response = await fetch(`${supabaseUrl}/functions/v1/claim-name`, {
    method: 'POST',
    headers: { apikey: supabaseKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, key, token }),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error(`claim-name answered ${response.status}`)
  return response.json()
}

export type Claim = 'ok' | 'taken' | 'invalid' | 'too-many'

/**
 * Sets a name aside for this visitor and keeps it. When the server can't be asked or the bot check doesn't pass, the name is kept
 * unclaimed, to be claimed another time. A claimed name can't be changed.
 */
export const claimName = async (name: string): Promise<Claim> => {
  const player = loadPlayer()
  if (player?.claimed) return 'ok'
  if (!isName(name)) return 'invalid'
  const key = player?.key ?? newKey()
  let answer: unknown = 'later'
  if (supabaseUrl && supabaseKey) answer = await ask(name, key).catch(() => 'later')
  if (answer === 'taken' || answer === 'invalid' || answer === 'too-many') {
    // Someone else got it first
    if (answer !== 'too-many' && player?.name === name) save(null)
    return answer
  }
  save({ v: 1, name, key, claimed: answer === 'ok' })
  return 'ok'
}
