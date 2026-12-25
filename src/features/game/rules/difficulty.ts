/* How hard a run is, chosen on the menu. It is part of the run and of its tape, so the leaderboard
   replays it the way it was played. */

export type Difficulty = 'calm' | 'steady' | 'fierce' | 'peerless'

interface Rules {
  name: string
  does: string
  /** What enemies' health, bosses' health and everyone's damage are multiplied by. */
  hp: number
  boss: number
  damage: number
  /** How long attacks are announced, and how long enemies rest between them. Less is harder. */
  windup: number
  rest: number
  /** How many more may attack at once. */
  attackers: number
  exp: number
  score: number
}

export const difficulties: Record<Difficulty, Rules> = {
  calm: { name: 'Calm', does: 'Slower attacks that hurt less. For learning the blades.', hp: 0.85, boss: 1.1, damage: 0.6, windup: 1.2, rest: 1.35, attackers: 0, exp: 1.1, score: 0.7 },
  steady: { name: 'Steady', does: 'The trial as it was meant to be.', hp: 1.05, boss: 1.45, damage: 0.88, windup: 1, rest: 1, attackers: 0, exp: 1, score: 1 },
  fierce: { name: 'Fierce', does: 'Tougher enemies who attack sooner and more at a time.', hp: 1.25, boss: 1.85, damage: 1.15, windup: 0.88, rest: 0.8, attackers: 1, exp: 1, score: 1.5 },
  peerless: { name: 'Peerless', does: 'Almost no room for a mistake.', hp: 1.4, boss: 2.2, damage: 1.45, windup: 0.78, rest: 0.6, attackers: 2, exp: 1, score: 2.2 },
}
export const difficultyIds = Object.keys(difficulties) as Difficulty[]
export const isDifficulty = (v: unknown): v is Difficulty => typeof v === 'string' && Object.hasOwn(difficulties, v)
