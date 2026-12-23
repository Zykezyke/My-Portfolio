import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bladeNames, type Blade } from '../../src/content/sections'
import { techniques } from '../../src/content/techniques'
import ForgeApp from '../../src/features/forge/ForgeApp'
import { draw, gains, pool, ROUND, type Question } from '../../src/features/forge/questions'
import { loadForgeResult, parseForgeResult, saveForgeResult, traits, type Traits } from '../../src/features/forge/result'
import { techniqueNotes, traitNames } from '../../src/features/forge/results'
import { bladeTraits, forgedTechniques, rank, score, tally } from '../../src/features/forge/scoring'

/** Repeatable stand-in for Math.random. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}
const ten = pool.slice(0, ROUND)
const zeros = ten.map(() => 0)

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

  it('gives every blade and technique a fair chance', () => {
    const count = new Map<string, number>()
    const total = 40_000
    const random = seeded(7)
    for (let n = 0; n < total; n++) {
      const questions = draw([], random)
      const { blade, technique } = score(questions, questions.map(() => Math.floor(random() * 4)))
      for (const key of [blade, technique]) count.set(key, (count.get(key) ?? 0) + 1)
    }
    for (const blade of blades) {
      expect(count.get(blade)! / total, blade).toBeGreaterThan(0.11)
      expect(count.get(blade)! / total, blade).toBeLessThan(0.21)
      for (const id of given(blade)) expect(count.get(id)! / total, id).toBeGreaterThan(0.01)
    }
    // Nearly one Magatsumi in three ends in its ultimate
    expect(count.get('kodoku')! / count.get('magatsumi')!).toBeGreaterThan(0.27)
    // It takes a second alone, but more beside the browser tests
  }, 20_000)

  it('gives known answers a known result, every time', () => {
    const lean = (question: Question) => {
      const worth = question.answers.map((answer) =>
        gains(answer).reduce<number>((sum, [trait, points]) => sum + (bladeTraits.enten.includes(trait) ? points : 0), 0),
      )
      return worth.indexOf(Math.max(...worth))
    }
    const answers = ten.map(lean)
    expect(score(ten, answers)).toEqual(score(ten, answers))
    expect(score(ten, answers)).toMatchObject({ v: 1, blade: 'enten' })
  })

  it('scores every trait from 0 to 100', () => {
    for (const trait of traits) {
      const best = ten.map(({ answers }) => {
        const points: number[] = answers.map((answer) => gains(answer).find(([gained]) => gained === trait)?.[1] ?? 0)
        return points.indexOf(Math.max(...points))
      })
      expect(score(ten, best).traits[trait]).toBe(100)
    }
    expect(tally(ten, [])).toEqual(scores({}))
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
    expect(() => score(ten, [0, 1])).toThrow('Expected 10 answers')
    expect(() => score(ten, [0, 1, 2, 3, 4, 0, 0, 0, 0, 0])).toThrow('Question 5 has no answer 4')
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
  const good = score(ten, zeros)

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

describe('the questions', () => {
  it('has fifty, each with four answers that raise different sets of traits by 6 points', () => {
    expect(pool).toHaveLength(50)
    expect(new Set(pool.map(({ text }) => text)).size).toBe(50)
    for (const { text, answers } of pool) {
      expect(new Set(answers.map(({ leans }) => [...leans].sort().join())).size, text).toBe(4)
      for (const answer of answers) {
        expect(new Set(answer.leans).size, answer.text).toBe(answer.leans.length)
        expect(gains(answer).reduce((sum, [, points]) => sum + points, 0)).toBe(6)
      }
    }
  })

  it('draws ten different ones, none of them from the round before', () => {
    const random = seeded(3)
    const first = draw([], random)
    const second = draw(first, random)
    expect(new Set([...first, ...second]).size).toBe(20)
  })
})

/** The question being asked. */
const onScreen = () => pool.find(({ text }) => screen.getByRole('heading', { level: 1 }).textContent!.endsWith(text))!

describe('the page', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('player', JSON.stringify({ v: 1, name: 'Tester', key: '0'.repeat(32), claimed: true }))
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })

  it('asks every question, gives a blade, and can be taken again', async () => {
    const user = userEvent.setup()
    render(<ForgeApp />)
    expect(screen.queryByRole('button', { name: 'See my last blade' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Start forging' }))
    const asked: Question[] = []
    for (let i = 0; i < ROUND; i++) {
      const question = onScreen()
      asked.push(question)
      const heading = screen.getByRole('heading', { level: 1 })
      expect(heading).toHaveTextContent(`Question ${i + 1} of 10`)
      expect(heading).toHaveFocus()
      await user.click(screen.getByRole('button', { name: question.answers[0].text }))
    }
    const { blade } = score(asked, zeros)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(`Your blade is${bladeNames[blade]}`)
    expect(loadForgeResult()?.blade).toBe(blade)
    await user.click(screen.getByRole('button', { name: 'Forge another' }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Question 1 of 10')
    expect(screen.queryByRole('button', { pressed: true })).toBeNull()
    expect(asked).not.toContain(onScreen())
  })

  it('asks new visitors for a username first, and never again', async () => {
    localStorage.removeItem('player')
    const user = userEvent.setup()
    const { unmount } = render(<ForgeApp />)
    await user.type(screen.getByRole('textbox', { name: 'Pick a username' }), 'no spaces!{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Use 3 to 16 letters')
    expect(screen.getByRole('textbox')).toHaveFocus()
    await user.clear(screen.getByRole('textbox'))
    await user.type(screen.getByRole('textbox'), 'Quiet_Heron{Enter}')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Question 1 of 10')
    unmount()
    render(<ForgeApp />)
    expect(screen.getByText('Quiet_Heron')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('goes back with the earlier answer still marked, and lets it be changed', async () => {
    const user = userEvent.setup()
    render(<ForgeApp />)
    await user.click(screen.getByRole('button', { name: 'Start forging' }))
    const first = onScreen()
    await user.click(screen.getByRole('button', { name: first.answers[2].text }))
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('button', { pressed: true })).toHaveTextContent(first.answers[2].text)
    await user.click(screen.getByRole('button', { name: first.answers[1].text }))
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('button', { pressed: true })).toHaveTextContent(first.answers[1].text)
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('The Forge')
  })

  it('shows what answers add and the traits so far, only when asked, and remembers it', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<ForgeApp />)
    await user.click(screen.getByRole('button', { name: 'Start forging' }))
    const [answer] = onScreen().answers
    const [trait, points] = gains(answer)[0]!
    const button = () => screen.getByRole('button', { name: new RegExp(`^${answer.text.replace(/[.?]/g, '\\$&')}`) })
    expect(button()).not.toHaveTextContent('+')
    expect(screen.queryByRole('region', { name: 'Your traits so far' })).toBeNull()

    await user.click(screen.getByRole('switch', { name: 'Show what each answer adds' }))
    await user.click(screen.getByRole('switch', { name: 'Show my traits live' }))
    expect(button()).toHaveTextContent(`${traitNames[trait]} +${points}`)
    const tracker = screen.getByRole('region', { name: 'Your traits so far' })
    expect(tracker).toHaveTextContent('Answer a question')
    await user.click(button())
    expect(tracker).toHaveTextContent('Right now:')

    unmount()
    render(<ForgeApp />)
    await user.click(screen.getByRole('button', { name: 'Start forging' }))
    for (const option of screen.getAllByRole('switch')) expect(option).toBeChecked()
  })

  it('offers the last result to returning visitors, and carries the disclaimer', async () => {
    const user = userEvent.setup()
    saveForgeResult(score(ten, zeros))
    render(<ForgeApp />)
    await user.click(screen.getByRole('button', { name: 'See my last blade' }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Your blade is')
    expect(within(screen.getByRole('contentinfo')).getByText(/not affiliated with/)).toBeInTheDocument()
  })
})
