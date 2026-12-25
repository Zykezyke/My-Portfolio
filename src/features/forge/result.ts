import { bladeNames, type Blade } from '../../content/sections'
import { techniques, type TechniqueId } from '../../content/techniques'

/* The Forge's answer, and how other parts of the site read it. Keep this file free of React:
   the game imports it too. */

export const traits = ['precision', 'adaptability', 'aggression', 'control', 'resilience', 'versatility', 'instinct'] as const
export type Trait = (typeof traits)[number]
/** Whole numbers from 0 to 100. */
export type Traits = Record<Trait, number>

export interface ForgeResult {
  v: 1
  blade: Blade
  technique: TechniqueId
  traits: Traits
}

const KEY = 'forge-result'

/** Checks a stored value, which visitors and browser extensions can change. */
export const parseForgeResult = (text: string | null): ForgeResult | null => {
  try {
    const { v, blade, technique, traits: scores } = JSON.parse(text ?? 'null') as ForgeResult
    if (v !== 1 || !Object.hasOwn(bladeNames, blade)) return null
    if (!techniques[blade].some(({ id }) => id === technique)) return null
    if (!traits.every((trait) => Number.isInteger(scores[trait]) && scores[trait] >= 0 && scores[trait] <= 100)) return null
    return { v, blade, technique, traits: Object.fromEntries(traits.map((trait) => [trait, scores[trait]])) as Traits }
  } catch {
    return null
  }
}

/** The visitor's last result, or null when there is none or the browser blocks storage. */
export const loadForgeResult = (): ForgeResult | null => {
  try {
    return parseForgeResult(localStorage.getItem(KEY))
  } catch {
    return null
  }
}

export const saveForgeResult = (result: ForgeResult) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(result))
  } catch {
    // The result still shows; the game just won't know it
  }
}
