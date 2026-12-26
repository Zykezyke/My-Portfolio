import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { saveForgeResult, traits, type Traits } from '../../src/features/forge/result'
import { defaultKeys } from '../../src/features/game/controls'
import { CardChoice } from '../../src/features/game/Panels'
import { drawings } from '../../src/features/game/icons'
import { kits } from '../../src/features/game/rules/blades'
import { statIds, techniqueCardIds } from '../../src/features/game/rules/cards'
import { saveRun } from '../../src/features/game/saves'
import { startRun } from '../../src/features/game/sim/world'
import { looksOf, techniqueSign } from '../../src/features/game/Signs'
import TrialPage from '../../src/features/game/TrialPage'

afterEach(() => {
  localStorage.clear()
  history.replaceState(null, '', '/')
})

const named = () => localStorage.setItem('player', JSON.stringify({ v: 1, name: 'Chihiro', key: 'a'.repeat(32), claimed: false }))

describe('the start page', () => {
  it('asks for a username only when the visitor has none', () => {
    const { unmount } = render(<TrialPage />)
    expect(screen.getByRole('textbox', { name: /username/i })).toBeVisible()
    unmount()
    named()
    render(<TrialPage />)
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getByText('Chihiro')).toBeVisible()
    expect(screen.getByRole('button', { name: /Start with/ })).toBeVisible()
  })
  it('shows the leaderboard, and says when it isn’t open yet', () => {
    render(<TrialPage />)
    expect(screen.getByRole('region', { name: 'Leaderboard' })).toHaveTextContent('isn’t open yet')
  })
  it('lets players change keys, but never to one that is in use', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<TrialPage />)
    await user.click(screen.getByRole('button', { name: 'Parry: F. Change' }))
    await user.keyboard('{Shift}')
    expect(screen.getByText(/Shift is already Dash/)).toBeVisible()
    await user.keyboard('q')
    expect(screen.getByRole('button', { name: 'Parry: Q. Change' })).toBeVisible()
    unmount()
    render(<TrialPage />)
    expect(screen.getByRole('button', { name: 'Parry: Q. Change' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Reset the keys' }))
    expect(screen.getByRole('button', { name: 'Parry: F. Change' })).toBeVisible()
  })
  it('ignores stored keys where one key does two things', () => {
    localStorage.setItem('trial-keys', JSON.stringify({ ...defaultKeys, dash: defaultKeys.parry }))
    render(<TrialPage />)
    expect(screen.getByRole('button', { name: 'Dash: Shift. Change' })).toBeVisible()
  })
  it('works without a Forge result', () => {
    render(<TrialPage />)
    expect(screen.getAllByRole('radio', { name: /Inkwater|Stormcoil|Emberwing|Thornswarm|Palebloom|Nightrevel/ })).toHaveLength(6)
    expect(screen.getByRole('radio', { name: /Inkwater/ })).toBeChecked()
    expect(screen.queryByText('Forged by you: boosted')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Continue/ })).not.toBeInTheDocument()
  })

  it('suggests The Forge to those without a forged blade, who can start all the same', () => {
    named()
    render(<TrialPage />)
    expect(screen.getByText(/No forged blade yet/)).toBeVisible()
    expect(screen.getByRole('link', { name: 'Forge one first' })).toHaveAttribute('href', '/forge')
    expect(screen.getByRole('button', { name: 'Start with Inkwater' })).toBeEnabled()
  })

  it('starts on the blade from The Forge, and still lets you pick any other', async () => {
    saveForgeResult({ v: 1, blade: 'magatsumi', technique: 'kumo', traits: Object.fromEntries(traits.map((t) => [t, 50])) as Traits })
    render(<TrialPage />)
    expect(screen.getByRole('radio', { name: /Thornswarm/ })).toBeChecked()
    expect(screen.getByText('Forged by you: boosted')).toBeInTheDocument()
    expect(screen.queryByText(/No forged blade yet/)).not.toBeInTheDocument()
    expect(screen.getByText(/2 Mend cards, 1 Edge card and Red Thread/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: /Nightrevel/ }))
    expect(screen.getByRole('button', { name: 'Start with Nightrevel' })).toBeInTheDocument()
    expect(screen.queryByText(/You forged this blade/)).not.toBeInTheDocument()
    expect(screen.getByText('Last Call')).toBeInTheDocument()
    expect(screen.queryByText(/original to this game/i)).not.toBeInTheDocument()
    expect(screen.getByText(/One More Cup/)).toBeInTheDocument()
  })

  it('takes the blade in the address first, and ignores an unknown one', () => {
    // Links from before the blades were renamed still work
    for (const address of ['/trial?blade=palebloom', '/trial?blade=koyoi']) {
      history.replaceState(null, '', address)
      const { unmount } = render(<TrialPage />)
      expect(screen.getByRole('radio', { name: /Palebloom/ })).toBeChecked()
      unmount()
    }
    history.replaceState(null, '', '/trial?blade=toString')
    render(<TrialPage />)
    expect(screen.getByRole('radio', { name: /Inkwater/ })).toBeChecked()
  })

  it('offers to continue a saved run', () => {
    saveRun({ ...startRun('tobimune', 1), level: 8 })
    render(<TrialPage />)
    expect(screen.getByRole('button', { name: 'Continue: level 8, Emberwing, Steady' })).toBeInTheDocument()
  })
})

it('keeps the difficulty that was picked', async () => {
  named()
  const { unmount } = render(<TrialPage />)
  expect(screen.getByRole('radio', { name: 'Steady' })).toBeChecked()
  await userEvent.click(screen.getByRole('radio', { name: 'Fierce' }))
  expect(screen.getByText(/Tougher enemies/)).toHaveTextContent('Score ×1.5')
  unmount()
  render(<TrialPage />)
  expect(screen.getByRole('radio', { name: 'Fierce' })).toBeChecked()
})

it('shows what a card changes, in numbers, and deals a place again', async () => {
  const [take, again] = [vi.fn(), vi.fn()]
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
  }
  const run = { ...startRun('enten', 1), techniques: ['echo' as const], stacks: { echo: 2 }, rerolls: [2, 1] }
  render(<CardChoice run={run} cards={[{ type: 'stat', id: 'vigor' }, { type: 'technique', id: 'echo' }]} onTake={take} onReroll={again} />)
  expect(screen.getByText(/^185 to \d+ health$/)).toBeInTheDocument()
  expect(screen.getByText('Copy 3 of 5')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Deal Vigor again, 0 left' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: 'Deal Echo again, 1 left' }))
  expect(again).toHaveBeenCalledWith(1)
  await userEvent.click(screen.getByRole('button', { name: /^Copy 3 of 5/ }))
  expect(take).toHaveBeenCalledWith({ type: 'technique', id: 'echo' })
})

it('gives every card and every technique an icon of its own', () => {
  const blades = Object.keys(kits) as (keyof typeof kits)[]
  const signs = [
    ...techniqueCardIds.map((id) => looksOf({ type: 'technique', id }).sign),
    ...statIds.map((id) => looksOf({ type: 'stat', id }).sign),
    ...blades.flatMap((blade) => ([0, 1, 2] as const).map((slot) => techniqueSign(blade, slot))),
  ]
  const drawn = signs.map((sign) => JSON.stringify(drawings[sign]))
  expect(drawn).not.toContain(undefined)
  expect(new Set(drawn).size).toBe(signs.length)
  // An Awakened technique keeps the icon of the one it changes
  expect(looksOf({ type: 'realm', id: 'koyoi-2-b' }).sign).toBe(techniqueSign('koyoi', 2))
})

it('says which technique an Awakened card changes, how many are done, and which ability cards go with it', () => {
  const run = { ...startRun('enten', 3), realms: ['enten-0' as const], techniques: ['echo' as const] }
  render(<CardChoice run={run} cards={[{ type: 'realm', id: 'enten-2' }, { type: 'technique', id: 'crescendo' }]} onTake={vi.fn()} onReroll={vi.fn()} />)
  expect(screen.getByText('1 of 3 Awakened', { exact: false })).toBeVisible()
  expect(screen.getByRole('button', { name: /Awakens your special/i })).toHaveTextContent('Red Thread')
  expect(screen.getAllByRole('button', { name: /Crescendo/ })[0]).toHaveTextContent(/Made for your .*ready 10% sooner/)
})
