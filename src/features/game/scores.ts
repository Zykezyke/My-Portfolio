import type { Blade } from '../../content/sections'
import { blogEnabled, supabaseKey, supabaseUrl } from '../../lib/supabase/config'
import { passBotCheck } from '../../lib/botCheck'
import type { Player } from '../../lib/player'
import type { Category } from './sim/results'
import { MAX_TICKS, ticksIn, type Tape } from './sim/tape'

/* The leaderboard. The game works without it. Plain requests, so the game doesn't carry the Supabase client. */

/** False until the site is given a Supabase project, like the blog. */
export const boardEnabled = blogEnabled

export interface Entry {
  id: string
  name: string
  blade: Blade
  value: number
}

const headers = { apikey: supabaseKey }

export const loadBoard = async (category: Category): Promise<Entry[]> => {
  const response = await fetch(`${supabaseUrl}/rest/v1/trial_records?select=id,name,blade,value&category=eq.${category}&order=value.desc,created_at.asc&limit=10`, { headers, signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`The leaderboard answered ${response.status}`)
  return response.json() as Promise<Entry[]>
}

export const unreachable = { problem: 'The leaderboard can’t be reached right now. If this is your best run, it stays in this browser and you can post it later from the start page.', again: true }
const problems: Record<string, string> = {
  'old-rules': 'The game has changed since this run, so it can’t be posted anymore.',
  'too-long': 'This run is too long for the leaderboard to check.',
  'too-many': 'That’s a lot of posts. Try again in an hour.',
  'not-yours': 'That username belongs to someone else, so the run wasn’t posted.',
  check: 'The check that you’re not a bot didn’t go through, so the run wasn’t posted. If you block scripts, allow challenges.cloudflare.com for this site.',
  mismatch: 'The leaderboard couldn’t replay this run, so it wasn’t posted.',
}

export const tooLong = (tape: Tape) => ticksIn(tape) > MAX_TICKS

/** The player's place on every list they are on. */
export type Places = Partial<Record<Category, number>>

/** Sends the run to be checked. Returns the player's places, or why it wasn't posted. */
export const postRun = async ({ name, key }: Player, tape: Tape): Promise<{ places: Places } | { problem: string; again: boolean }> => {
  const token = await passBotCheck().catch(() => null)
  if (!token) return { problem: problems.check!, again: true }
  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/trial-scores`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, key, tape, token }),
      signal: AbortSignal.timeout(30_000),
    })
    const body = (await response.json()) as { places?: Places; error?: string }
    if (response.ok && body.places) return { places: body.places }
    const problem = problems[body.error ?? '']
    if (problem) return { problem, again: body.error === 'too-many' || body.error === 'check' }
  } catch {
    // Offline, blocked or down. All of them read the same to the player
  }
  return unreachable
}
