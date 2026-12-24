import type { Blade } from '../../content/sections'
import { blogEnabled, supabaseKey, supabaseUrl } from '../../lib/supabase/config'
import type { Player } from '../../lib/player'
import { MAX_TICKS, ticksIn, type Tape } from './sim/tape'

/* The leaderboard. The game works without it. Plain requests, so the game doesn't carry the Supabase client. */

/** False until the site is given a Supabase project, like the blog. */
export const boardEnabled = blogEnabled

export interface Entry {
  id: string
  name: string
  blade: Blade
  level: number
  score: number
}

const headers = { apikey: supabaseKey }

export const loadBoard = async (): Promise<Entry[]> => {
  const response = await fetch(`${supabaseUrl}/rest/v1/trial_scores?select=id,name,blade,level,score&order=score.desc,created_at.asc&limit=10`, { headers, signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`The leaderboard answered ${response.status}`)
  return response.json() as Promise<Entry[]>
}

export const unreachable = { problem: 'The leaderboard can’t be reached right now. If this is your best run, it stays in this browser and you can post it later from the start page.', again: true }
const problems: Record<string, string> = {
  'old-rules': 'The game has changed since this run, so it can’t be posted anymore.',
  'too-long': 'This run is too long for the leaderboard to check.',
  'too-many': 'That’s a lot of posts. Try again in an hour.',
  'not-yours': 'That username belongs to someone else, so the run wasn’t posted.',
  mismatch: 'The leaderboard couldn’t replay this run, so it wasn’t posted.',
}

export const tooLong = (tape: Tape) => ticksIn(tape) > MAX_TICKS

/** Sends the run to be checked. Returns its place, or why it wasn't posted. */
export const postRun = async ({ name, key }: Player, tape: Tape): Promise<{ rank: number } | { problem: string; again: boolean }> => {
  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/trial-scores`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, key, tape }),
      signal: AbortSignal.timeout(30_000),
    })
    const body = (await response.json()) as { rank?: number; error?: string }
    if (response.ok && typeof body.rank === 'number') return { rank: body.rank }
    const problem = problems[body.error ?? '']
    if (problem) return { problem, again: body.error === 'too-many' }
  } catch {
    // Offline, blocked or down. All of them read the same to the player
  }
  return unreachable
}
