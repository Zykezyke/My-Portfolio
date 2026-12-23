import type { Blade } from '../../content/sections'
import type { TechniqueId } from '../../content/techniques'
import { gains, type Answer, type Question } from './questions'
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
const EVEN = 18

const pickTechnique = (blade: Blade, scores: Traits): TechniqueId => {
  const order = [...bladeTraits[blade]].sort((a, b) => scores[b] - scores[a]) as [Trait, Trait, Trait]
  const { picks, even } = forgedTechniques[blade]
  if (even && scores[order[0]] - scores[order[2]] <= EVEN) return even
  const pick = picks[bladeTraits[blade].indexOf(order[0])]!
  return typeof pick === 'string' ? pick : order[1] === pick.over ? pick.yes : pick.no
}

const points = (trait: Trait, answer: Answer) => gains(answer).find(([gained]) => gained === trait)?.[1] ?? 0

/**
 * Each trait from 0 to 100, where 100 is the most these questions could have given it. `answers`
 * holds the index of the chosen answer to each question so far.
 */
export const tally = (questions: readonly Question[], answers: readonly number[]) =>
  Object.fromEntries(
    traits.map((trait) => {
      let sum = 0
      let most = 0
      for (const [i, { answers: options }] of questions.entries()) {
        const chosen = options[answers[i] ?? -1]
        if (chosen) sum += points(trait, chosen)
        most += Math.max(...options.map((option) => points(trait, option)))
      }
      return [trait, most ? Math.round((100 * sum) / most) : 0]
    }),
  ) as Traits

/** The blade and technique for a set of trait scores. */
export const forge = (scores: Traits): ForgeResult => {
  const { blade } = rank(scores)[0]!
  return { v: 1, blade, technique: pickTechnique(blade, scores), traits: scores }
}

/** The same answers to the same questions always give the same result. */
export const score = (questions: readonly Question[], answers: readonly number[]): ForgeResult => {
  if (answers.length !== questions.length) throw new Error(`Expected ${questions.length} answers, got ${answers.length}`)
  for (const [i, answer] of answers.entries())
    if (!questions[i]!.answers[answer]) throw new Error(`Question ${i + 1} has no answer ${answer}`)
  return forge(tally(questions, answers))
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
