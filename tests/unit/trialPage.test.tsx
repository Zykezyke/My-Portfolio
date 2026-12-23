import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { saveForgeResult, traits, type Traits } from '../../src/features/forge/result'
import { CardChoice } from '../../src/features/game/Panels'
import { saveRun } from '../../src/features/game/saves'
import { startRun } from '../../src/features/game/sim/world'
import TrialPage from '../../src/features/game/TrialPage'

afterEach(() => {
  localStorage.clear()
  history.replaceState(null, '', '/')
})

describe('the start page', () => {
  it('works without a Forge result', () => {
    render(<TrialPage />)
    expect(screen.getAllByRole('radio')).toHaveLength(6)
    expect(screen.getByRole('radio', { name: /Enten/ })).toBeChecked()
    expect(screen.queryByText('Forged by you')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Continue/ })).not.toBeInTheDocument()
  })

  it('starts on the blade from The Forge, and still lets you pick any other', async () => {
    saveForgeResult({ v: 1, blade: 'magatsumi', technique: 'kumo', traits: Object.fromEntries(traits.map((t) => [t, 50])) as Traits })
    render(<TrialPage />)
    expect(screen.getByRole('radio', { name: /Magatsumi/ })).toBeChecked()
    expect(screen.getByText('Forged by you')).toBeInTheDocument()
    expect(screen.getByText(/2 Mend cards, 1 Edge card and Red Thread/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: /Kumeyuri/ }))
    expect(screen.getByRole('button', { name: 'Start with Kumeyuri' })).toBeInTheDocument()
    expect(screen.queryByText(/You forged this blade/)).not.toBeInTheDocument()
    expect(screen.getByText('Original to this game')).toBeInTheDocument()
  })

  it('takes the blade in the address first, and ignores an unknown one', () => {
    history.replaceState(null, '', '/trial?blade=koyoi')
    const { unmount } = render(<TrialPage />)
    expect(screen.getByRole('radio', { name: /Koyoi/ })).toBeChecked()
    unmount()
    history.replaceState(null, '', '/trial?blade=toString')
    render(<TrialPage />)
    expect(screen.getByRole('radio', { name: /Enten/ })).toBeChecked()
  })

  it('offers to continue a saved run', () => {
    saveRun({ ...startRun('tobimune', 1), level: 8 })
    render(<TrialPage />)
    expect(screen.getByRole('button', { name: 'Continue: level 8, Tobimune' })).toBeInTheDocument()
  })
})

it('shows what a stat card changes, in numbers', async () => {
  const take = vi.fn()
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
  }
  render(<CardChoice run={startRun('enten', 1)} cards={[{ type: 'stat', id: 'vigor' }, { type: 'technique', id: 'echo' }]} onTake={take} />)
  expect(screen.getByText('100 to 118 health')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /Echo/ }))
  expect(take).toHaveBeenCalledWith({ type: 'technique', id: 'echo' })
})
