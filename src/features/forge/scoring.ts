import type { Blade } from '../../content/sections'
import type { TechniqueId } from '../../content/techniques'
import { questions, type Question } from './questions'
import { traits, type ForgeResult, type Trait, type Traits } from './result'

/**
 * The three traits that decide each blade. Which traits suit which blade is this site's own idea,
 * not something the series says. Also the order in which full ties are settled.
 */
export const bladeTraits: Record<Blade, readonly [Trait, Trait, Trait]> = {
  enten: ['precision', 'adaptability', 'versatility'],
  kuregumo: ['aggression', 'versatility', 'control'],
  tobimune: ['resilience', 'adaptability', 'instinct'],
  magatsumi: ['control', 'precision', 'aggression'],
  koyoi: ['aggression', 'instinct', 'resilience'],
  kumeyuri: ['control', 'instinct', 'versatility'],
}

/** A technique, or two between which the second strongest trait decides: the first if it is `over`. */
type Pick = TechniqueId | { over: Trait; yes: TechniqueId; no: TechniqueId }

/**
 * The technique for each of a blade's traits, when that trait is its strongest. `even` is for
 * all three being about as strong.
 */
export const forgedTechniques: Record<Blade, { picks: readonly [Pick, Pick, Pick]; even?: TechniqueId }> = {
  enten: { picks: ['kuro', 'aka', 'nishiki'] },
  kuregumo: { picks: ['mei', 'kou', 'yui'] },
  tobimune: { picks: ['suzaku', 'karasu', 'fukuro'] },
  magatsumi: { picks: ['kumo', { over: 'aggression', yes: 'chou', no: 'tonbo' }, 'mukade'], even: 'kodoku' },
  // The Type 0 techniques cost the wielder's body, so they go to the resilient
  koyoi: {
    picks: [
      { over: 'resilience', yes: 'yuri-type-0', no: 'yuri' },
      { over: 'resilience', yes: 'mimosa-type-0', no: 'mimosa' },
      { over: 'aggression', yes: 'yuri-type-0', no: 'mimosa-type-0' },
    ],
  },
  kumeyuri: { picks: ['yu', 'en', 'yu'] },
}
/** Traits this close together count as even. */
const EVEN = 12

const pickTechnique = (blade: Blade, scores: Traits): TechniqueId => {
  const order = [...bladeTraits[blade]].sort((a, b) => scores[b] - scores[a]) as [Trait, Trait, Trait]
  const { picks, even } = forgedTechniques[blade]
  if (even && scores[order[0]] - scores[order[2]] <= EVEN) return even
  const pick = picks[bladeTraits[blade].indexOf(order[0])]!
  return typeof pick === 'string' ? pick : order[1] === pick.over ? pick.yes : pick.no
}

const points = (trait: Trait, { leans }: Question['answers'][number]) => {
  const at = leans.indexOf(trait)
  return at < 0 ? 0 : 3 - at
}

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
 * Blades from best to worst fit. The sum of a blade's three traits decides. On a tie, the blade
 * with the higher single trait wins, then the one listed first in `bladeTraits`.
 */
export const rank = (scores: Traits) =>
  (Object.keys(bladeTraits) as Blade[])
    .map((blade) => {
      const own = bladeTraits[blade].map((trait) => scores[trait])
      return { blade, fit: own.reduce((a, b) => a + b), peak: Math.max(...own) }
    })
    .sort((x, y) => y.fit - x.fit || y.peak - x.peak)
