/* How hard a run is, chosen on the menu. It is part of the run and of its tape, so the leaderboard
   replays it the way it was played. */

import type { Blade } from '../../../content/sections.ts'

export type Difficulty = 'calm' | 'steady' | 'fierce' | 'peerless'

interface Rules {
  name: string
  does: string
  /** What enemies' health, bosses' health, enemies' damage and bosses' damage are multiplied by. */
  hp: number
  boss: number
  damage: number
  bossDamage: number
  /** How long attacks are announced, and how long enemies rest between them. Less is harder. */
  windup: number
  rest: number
  /** What both are multiplied by for a boss, at the start of the fight. That wears off as it goes through its phases. */
  calm: number
  /** The share of what a slash does to someone's footing that counts while they attack. With none, only the frozen and the stunned can be stopped. */
  footing: number
  /** How many more may attack at once. */
  attackers: number
  exp: number
  score: number
}

export const difficulties: Record<Difficulty, Rules> = {
  calm: { name: 'Calm', does: 'Slower attacks that hurt less. For learning the blades.', hp: 0.85, boss: 1.1, damage: 0.58, bossDamage: 0.6, windup: 1.2, rest: 1.35, calm: 1, footing: 0.6, attackers: 0, exp: 1.1, score: 0.7 },
  steady: { name: 'Steady', does: 'The trial as it was meant to be.', hp: 1.05, boss: 1.92, damage: 0.97, bossDamage: 1.04, windup: 1, rest: 1, calm: 1, footing: 0.4, attackers: 0, exp: 1, score: 1 },
  fierce: { name: 'Fierce', does: 'Tougher enemies who attack sooner and more at a time. Once they start, only a parry, ice or a stun stops them.', hp: 1.45, boss: 2.1, damage: 1.1, bossDamage: 1.15, windup: 0.88, rest: 0.8, calm: 1.3, footing: 0, attackers: 1, exp: 1, score: 1.5 },
  peerless: { name: 'Peerless', does: 'Almost no room for a mistake. Nothing but a parry, ice or a stun stops an attack.', hp: 2.05, boss: 2.6, damage: 1.32, bossDamage: 1.3, windup: 0.78, rest: 0.6, calm: 1.3, footing: 0, attackers: 2, exp: 1, score: 2.2 },
}

/** How much more health The Peerless One has for each blade, and how much harder he hits, so that all of them get past him
    about as often. The practiced hands of Peerless get other things out of a blade than those of Fierce. */
export const RIVALRY: Partial<Record<Difficulty, Record<Blade, number>>> = {
  fierce: { enten: 1, kuregumo: 0.98, tobimune: 1.02, koyoi: 1.07, kumeyuri: 1.07, magatsumi: 0.96 },
  peerless: { enten: 1.12, kuregumo: 0.94, tobimune: 1.06, koyoi: 1.14, kumeyuri: 1.13, magatsumi: 1.08 },
}

export const difficultyIds = Object.keys(difficulties) as Difficulty[]
export const isDifficulty = (v: unknown): v is Difficulty => typeof v === 'string' && Object.hasOwn(difficulties, v)
