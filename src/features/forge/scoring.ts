import type { Blade } from '../../content/sections'
import type { TechniqueId } from '../../content/techniques'
import { questions, type Question } from './questions'
import { traits, type ForgeResult, type Trait, type Traits } from './result'

/**
 * The two traits that decide each blade. Which traits suit which blade is this site's own idea,
 * not something the series says. Also the order in which full ties are settled.
 */
export const bladeTraits: Record<Blade, readonly [Trait, Trait]> = {
  enten: ['precision', 'adaptability'],
  kuregumo: ['aggression', 'versatility'],
  tobimune: ['resilience', 'adaptability'],
  magatsumi: ['control', 'precision'],
  koyoi: ['instinct', 'aggression'],
  kumeyuri: ['control', 'instinct'],
}

/**
 * The technique for each lead: the blade's first trait, its second, or neither by much. Left out
 * are techniques whose effect isn't documented well enough to describe without inventing something,
 * so Magatsumi and Kumeyuri have two here and Koyoi has one.
 */
export const forgedTechniques: Record<Blade, { first: TechniqueId; second: TechniqueId; even?: TechniqueId }> = {
  enten: { first: 'kuro', second: 'aka', even: 'nishiki' },
  kuregumo: { first: 'mei', second: 'yui', even: 'kou' },
  tobimune: { first: 'suzaku', second: 'karasu', even: 'fukuro' },
  magatsumi: { first: 'kumo', second: 'mukade' },
  koyoi: { first: 'yuri', second: 'yuri' },
  kumeyuri: { first: 'yu', second: 'en' },
}
/** Traits this close together count as even. */
const EVEN = 8

const pickTechnique = (blade: Blade, scores: Traits) => {
  const lead = scores[bladeTraits[blade][0]] - scores[bladeTraits[blade][1]]
  const { first, second, even } = forgedTechniques[blade]
  if (even && Math.abs(lead) <= EVEN) return even
  return lead >= 0 ? first : second
}

const points = (trait: Trait, { main, also }: Question['answers'][number]) => (main === trait ? 2 : also === trait ? 1 : 0)

/** The most points each trait can get, so that every trait is scored on the same scale. */
const most = Object.fromEntries(
  traits.map((trait) => [trait, questions.reduce((sum, { answers }) => sum + Math.max(...answers.map((a) => points(trait, a))), 0)]),
) as Traits

/** `answers` holds the index of the chosen answer to each question. The same answers always give the same result. */
export const score = (answers: readonly number[]): ForgeResult => {
  if (answers.length !== questions.length) throw new Error(`Expected ${questions.length} answers, got ${answers.length}`)
  const chosen = questions.map(({ answers: options }, i) => {
    const option = options[answers[i]!]
    if (!option) throw new Error(`Question ${i + 1} has no answer ${answers[i]}`)
    return option
  })
  const scores = Object.fromEntries(
    traits.map((trait) => [trait, Math.round((100 * chosen.reduce((sum, a) => sum + points(trait, a), 0)) / most[trait])]),
  ) as Traits
  const { blade } = rank(scores)[0]!
  return { v: 1, blade, technique: pickTechnique(blade, scores), traits: scores }
}

/**
 * Blades from best to worst fit. The sum of a blade's two traits decides. On a tie, the blade
 * with the higher single trait wins, then the one listed first in `bladeTraits`.
 */
export const rank = (scores: Traits) =>
  (Object.keys(bladeTraits) as Blade[])
    .map((blade) => {
      const [a, b] = bladeTraits[blade].map((trait) => scores[trait]) as [number, number]
      return { blade, fit: a + b, peak: Math.max(a, b) }
    })
    .sort((x, y) => y.fit - x.fit || y.peak - x.peak)
