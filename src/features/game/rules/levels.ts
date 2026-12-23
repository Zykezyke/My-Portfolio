import { bosses, type BossId, type FoeId, type Trait } from './foes.ts'
import { between, draw, pick, roll, type Rng } from './rng.ts'
import { power } from './steady.ts'

/** Width of the stretch a fight is locked to. The view never shows more than this. */
export const STAGE = 1120

export type LevelKind = 'normal' | 'mini' | 'major' | 'hundred'

/** Every 100th level is the special boss. A major boss outranks a mini-boss. */
export const levelKind = (level: number): LevelKind =>
  level % 100 === 0 ? 'hundred' : level % 15 === 0 ? 'major' : level % 5 === 0 ? 'mini' : 'normal'

const of = (tier: string) => (Object.keys(bosses) as BossId[]).filter((id) => bosses[id].tier === tier)
const minis = of('mini')
const majors = of('major')

/** Bosses take turns, so nobody meets the same one twice in a row. */
export const bossFor = (level: number): BossId | null => {
  const kind = levelKind(level)
  if (kind === 'normal') return null
  if (kind === 'hundred') return 'shadow'
  if (kind === 'major') return majors[(level / 15 - 1) % majors.length]!
  // The mini-bosses met before this one
  let met = 0
  for (let l = 5; l < level; l += 5) if (levelKind(l) === 'mini') met++
  return minis[met % minis.length]!
}

export interface Spawn {
  id: FoeId
  traits: Trait[]
}
export interface Ledge {
  x: number
  y: number
  w: number
}
export interface Stretch {
  waves: Spawn[][]
  ledges: Ledge[]
}
export interface LevelPlan {
  level: number
  kind: LevelKind
  boss: BossId | null
  /** Which backdrop. It changes every five levels. */
  scene: number
  stretches: Stretch[]
}

const costs: Record<FoeId, number> = { blade: 1, bow: 1.5, spear: 1.7, brute: 4 }
const firstMet: Record<FoeId, number> = { blade: 1, bow: 2, spear: 3, brute: 6 }
const traitFrom: Record<Trait, number> = { swift: 8, warded: 12, cinder: 18 }

/** How much a level spends on enemies. Rises quickly at first, then slowly forever. */
export const budget = (level: number) => 4 + 9 * (1 - power(0.913, level)) + level * 0.04

/**
 * Enemies get tougher slowly. Most of the difficulty is in who comes, how many, and their traits.
 * From level 40 on their attacks grow by a share each level, since the cards' help has its caps:
 * otherwise a strong enough run would never end.
 */
export const toughness = (level: number) => ({
  hp: 1 + 0.05 * (level - 1),
  damage: (1 + 0.028 * (level - 1)) * power(1.014, Math.max(0, level - 40)),
})

/** How many enemies may be attacking at once. */
export const attackers = (level: number) => Math.min(4, 1 + Math.floor(level / 6))

const spawn = (rng: Rng, level: number, id: FoeId): Spawn => {
  const allowed = (Object.keys(traitFrom) as Trait[]).filter((trait) => level >= traitFrom[trait])
  const chance = Math.min(0.55, (level - 6) * 0.025)
  const count = allowed.length && roll(rng) < chance ? (level > 40 && roll(rng) < 0.35 ? 2 : 1) : 0
  return { id, traits: draw(rng, allowed, count) }
}

const makeWave = (rng: Rng, level: number, spend: number): Spawn[] => {
  const known = (Object.keys(costs) as FoeId[]).filter((id) => level >= firstMet[id])
  const wave: Spawn[] = []
  let bows = 0
  let brutes = 0
  while (spend >= 1 && wave.length < 7) {
    // Heavies are rare, and never more than one in a wave
    const heavy = known.includes('brute') && brutes === 0 && spend >= costs.brute && roll(rng) < 0.16
    const id = heavy ? 'brute' : pick(rng, known.filter((k) => k !== 'brute' && costs[k] <= spend + 0.7 && (k !== 'bow' || bows < 2)))
    if (id === 'bow') bows++
    if (id === 'brute') brutes++
    wave.push(spawn(rng, level, id))
    spend -= costs[id]
  }
  return wave
}

const makeLedges = (rng: Rng): Ledge[] => {
  const count = roll(rng) < 0.35 ? 0 : roll(rng) < 0.6 ? 1 : 2
  return Array.from({ length: count }, (_, i) => ({
    x: STAGE * (count === 1 ? between(rng, 0.35, 0.65) : 0.26 + i * 0.48),
    y: Math.round(between(rng, 92, 112)),
    w: Math.round(between(rng, 180, 260)),
  }))
}

export const planLevel = (rng: Rng, level: number): LevelPlan => {
  const kind = levelKind(level)
  const boss = bossFor(level)
  const scene = Math.floor((level - 1) / 5) % 4
  if (boss) return { level, kind, boss, scene, stretches: [{ waves: [[]], ledges: [] }] }
  const count = level < 3 ? 1 : level < 20 ? 2 : 3
  const waves = level < 2 ? 2 : count === 1 ? 2 : level < 12 ? 1 : 2
  const spend = Math.max(2, (budget(level) * 1.25) / (count * waves) + 0.6)
  return {
    level,
    kind,
    boss,
    scene,
    stretches: Array.from({ length: count }, () => ({
      waves: Array.from({ length: waves }, () => makeWave(rng, level, spend * between(rng, 0.85, 1.15))),
      ledges: makeLedges(rng),
    })),
  }
}
