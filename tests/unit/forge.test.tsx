import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bladeNames, type Blade } from '../../src/content/sections'
import { techniques } from '../../src/content/techniques'
import ForgeApp from '../../src/features/forge/ForgeApp'
import { questions } from '../../src/features/forge/questions'
import { loadForgeResult, parseForgeResult, saveForgeResult, traits, type Traits } from '../../src/features/forge/result'
import { techniqueNotes } from '../../src/features/forge/results'
import { bladeTraits, forgedTechniques, rank, score } from '../../src/features/forge/scoring'

const blades = Object.keys(bladeNames) as Blade[]
/** Every technique the Forge can give for a blade. */
const given = (blade: Blade) => {
  const { picks, even } = forgedTechniques[blade]
  return new Set([...picks.flatMap((pick) => (typeof pick === 'string' ? pick : [pick.yes, pick.no])), ...(even ? [even] : [])])
}
const scores = (some: Partial<Traits>) => ({ ...Object.fromEntries(traits.map((trait) => [trait, 0])), ...some }) as Traits

describe('scoring', () => {
  it('ties every blade to three different traits, and every trait to at least two blades', () => {
    for (const own of Object.values(bladeTraits)) expect(new Set(own).size).toBe(3)
    for (const trait of traits) expect(Object.values(bladeTraits).filter((own) => own.includes(trait)).length).toBeGreaterThan(1)
  })

  it('gives every blade and technique a fair chance over all possible answers', () => {
    const count = new Map<string, number>()
    const total = 4 ** questions.length
    for (let n = 0; n < total; n++) {
      const { blade, technique } = score(questions.map((_, i) => (n >> (2 * i)) & 3))
      for (const key of [blade, technique]) count.set(key, (count.get(key) ?? 0) + 1)
    }
    for (const blade of blades) {
      expect(count.get(blade)! / total, blade).toBeGreaterThan(0.11)
      expect(count.get(blade)! / total, blade).toBeLessThan(0.21)
      for (const id of given(blade)) expect(count.get(id)! / total, id).toBeGreaterThan(0.01)
    }
  })

  it('gives known answers a known result, every time', () => {
    // Careful, exact answers: precision leads and adaptability follows
    const answers = [1, 1, 1, 0, 1, 2, 1, 0]
    expect(score(answers)).toEqual(score(answers))
    expect(score(answers)).toMatchObject({ v: 1, blade: 'enten', technique: 'kuro' })
  })

  it('scores every trait from 0 to 100', () => {
    for (const trait of traits) {
      const best = questions.map(({ answers }) => {
        const points = answers.map(({ leans }) => (leans.includes(trait) ? 3 - leans.indexOf(trait) : 0))
        return points.indexOf(Math.max(...points))
      })
      expect(score(best).traits[trait]).toBe(100)
    }
  })

  it('settles ties by the higher single trait, then by the fixed order', () => {
    // Enten and Koyoi both add up to 60
    expect(rank(scores({ precision: 30, adaptability: 30, resilience: 60 })).map(({ blade }) => blade).indexOf('koyoi')).toBeLessThan(
      rank(scores({ precision: 30, adaptability: 30, resilience: 60 })).map(({ blade }) => blade).indexOf('enten'),
    )
    // Enten and Magatsumi share precision and are equal in every way
    expect(rank(scores({ precision: 50 })).slice(0, 2).map(({ blade }) => blade)).toEqual(['enten', 'magatsumi'])
    expect(rank(scores({})).map(({ blade }) => blade)).toEqual(Object.keys(bladeTraits))
  })

  it('rejects missing or unknown answers', () => {
    expect(() => score([0, 1])).toThrow('Expected 8 answers')
    expect(() => score([0, 1, 2, 3, 4, 0, 0, 0])).toThrow('Question 5 has no answer 4')
  })
})

it('can give every technique of every blade, each with a description', () => {
  for (const blade of blades) {
    expect([...given(blade)].sort()).toEqual(techniques[blade].map(({ id }) => id).sort())
    for (const id of given(blade)) expect(techniqueNotes[id]).toBeTruthy()
  }
})

describe('the saved result', () => {
  beforeEach(() => localStorage.clear())
  const good = score([0, 0, 0, 0, 0, 0, 0, 0])

  it('comes back as it was saved', () => {
    expect(loadForgeResult()).toBeNull()
    saveForgeResult(good)
    expect(loadForgeResult()).toEqual(good)
  })

  it.each([
    ['nothing', null],
    ['broken text', '{'],
    ['another version', JSON.stringify({ ...good, v: 2 })],
    ['an unknown blade', JSON.stringify({ ...good, blade: 'toString' })],
    ['another blade’s technique', JSON.stringify({ ...good, blade: 'enten', technique: 'suzaku' })],
    ['a missing trait', JSON.stringify({ ...good, traits: {} })],
    ['a score out of range', JSON.stringify({ ...good, traits: { ...good.traits, control: 900 } })],
  ])('is ignored when it holds %s', (_, text) => expect(parseForgeResult(text)).toBeNull())
})

describe('the page', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })

  it('asks every question, gives a blade, and can be taken again', async () => {
    const user = userEvent.setup()
    render(<ForgeApp />)
    expect(screen.queryByRole('button', { name: 'See my last blade' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Start forging' }))
    for (const [i, question] of questions.entries()) {
      const heading = screen.getByRole('heading', { level: 1 })
      expect(heading).toHaveTextContent(`Question ${i + 1} of 8`)
      expect(heading).toHaveFocus()
      await user.click(screen.getByRole('button', { name: question.answers[0].text }))
    }
    const { blade } = score(questions.map(() => 0))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(`Your blade is${bladeNames[blade]}`)
    expect(loadForgeResult()?.blade).toBe(blade)
    await user.click(screen.getByRole('button', { name: 'Forge another' }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Question 1 of 8')
    expect(screen.queryByRole('button', { pressed: true })).toBeNull()
  })

  it('goes back with the earlier answer still marked, and lets it be changed', async () => {
    const user = userEvent.setup()
    render(<ForgeApp />)
    await user.click(screen.getByRole('button', { name: 'Start forging' }))
    await user.click(screen.getByRole('button', { name: questions[0]!.answers[2].text }))
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('button', { pressed: true })).toHaveTextContent(questions[0]!.answers[2].text)
    await user.click(screen.getByRole('button', { name: questions[0]!.answers[1].text }))
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('button', { pressed: true })).toHaveTextContent(questions[0]!.answers[1].text)
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('The Forge')
  })

  it('offers the last result to returning visitors, and carries the disclaimer', async () => {
    const user = userEvent.setup()
    saveForgeResult(score(questions.map(() => 0)))
    render(<ForgeApp />)
    await user.click(screen.getByRole('button', { name: 'See my last blade' }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Your blade is')
    expect(within(screen.getByRole('contentinfo')).getByText(/not affiliated with/)).toBeInTheDocument()
  })
})
