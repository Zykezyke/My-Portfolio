import type { Blade } from '../../content/sections'
import type { Difficulty } from './rules/difficulty'
import { CARD_EVERY, skillsAt } from './rules/growth'
import { EVOLVES, POOL_CAP, POOL_START, type Evo } from './rules/pool'
import type { RealmId } from './rules/realms'
import type { Run } from './sim/types'
import { createWorld, needsRoom, offer, startRun, takeCard } from './sim/world'

/** The blades that are being changed right now, which are the only ones on the playtest page. */
export const tested: readonly Blade[] = ['enten', 'kuregumo', 'tobimune', 'koyoi', 'kumeyuri', 'magatsumi']

/** A fight to try out: where the run stands as it starts. */
export interface Setup {
  blade: Blade
  level: number
  difficulty: Difficulty
  /** Which of Magatsumi's `stages`. */
  stage: number
  /** The Peerless One's phase to start with, from 0, on his level. */
  phase: number
  realms: RealmId[]
  /** Whether the run holds as many other cards as players have by then. */
  cards: boolean
  /** Copies of Echo it holds for certain. */
  echo?: number
}

/** The level on which The Peerless One waits. */
export const HIS = 25
/** Not 24, where nobody waits. */
export const levels = [1, 5, 10, 15, 20, 23, HIS] as const
/** Magatsumi's stages: the life each starts with, which leaves room to use it, and a level at which players usually reach it. The last two are how far the fully grown pool can go on, on the highest level here. */
export const stages: readonly { name: string; evo: Evo; pool: number; level: (typeof levels)[number] }[] = [
  { name: 'Start', evo: 0, pool: POOL_START, level: 5 },
  { name: `${EVOLVES[0].toLocaleString('en')} life`, evo: 1, pool: 70_000, level: 10 },
  { name: `${EVOLVES[1].toLocaleString('en')} life`, evo: 2, pool: 140_000, level: 15 },
  { name: `${EVOLVES[2].toLocaleString('en')} life`, evo: 3, pool: EVOLVES[2], level: 23 },
  { name: '500,000 life', evo: 3, pool: 500_000, level: HIS },
  { name: `${POOL_CAP.toLocaleString('en')} life`, evo: 3, pool: POOL_CAP, level: HIS },
]

/** The player's own level by the time they get to a level of the trial, from runs of the balance bot. */
const gradeAt = (level: number) => (level === 1 ? 1 : Math.round(level * 1.1 + 1))

export const testRun = ({ blade, level, difficulty, stage, phase, realms, cards, echo = 0 }: Setup, seed: number): Run => {
  const grade = gradeAt(level)
  const run: Run = { ...startRun(blade, seed, false, difficulty), level, grade, skills: skillsAt(grade), realms: [...realms], gauge: 100 }
  if (level === HIS && phase > 0) run.meets = phase
  if (blade === 'magatsumi') {
    const { evo, pool } = stages[stage]!
    Object.assign(run, { evo, pool, open: evo === 3 })
  }
  if (cards) {
    // Dealt as in a run, and one the run doesn't hold yet if there is any. No awakenings, since those are picked by hand
    run.cards = Math.floor(grade / CARD_EVERY)
    while (run.cards > 0) {
      const hand = offer(run).filter(({ type }) => type !== 'realm')
      const card = hand.find((one) => one.type === 'technique' && !run.techniques.includes(one.id)) ?? hand[0] ?? null
      takeCard(run, card, card && needsRoom(run, card) ? 0 : undefined)
    }
  }
  if (echo > 0) {
    const echoed = { type: 'technique', id: 'echo' } as const
    delete run.stacks.echo
    if (!run.techniques.includes('echo')) takeCard(run, echoed, needsRoom(run, echoed) ? 0 : undefined)
    if (echo > 1) run.stacks.echo = echo
  }
  // Full health at that level, which the copy works out
  run.hp = createWorld(structuredClone(run)).stats.maxHp
  return run
}
