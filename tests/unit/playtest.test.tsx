import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import Playtest from '../../src/features/game/Playtest'
import { stages, tested, testRun, type Setup } from '../../src/features/game/playtest'
import { EVOLVES } from '../../src/features/game/rules/pool'
import { createWorld } from '../../src/features/game/sim/world'
import type { Run } from '../../src/features/game/sim/types'

it('starts each stage with the life it takes, and at full health', () => {
  for (const evo of [0, 1, 2, 3] as const) {
    const run = testRun({ blade: 'magatsumi', level: stages[evo]!.level, difficulty: 'steady', evo, realms: ['magatsumi-1-b'], cards: true }, 5)
    expect(run.cards).toBe(0)
    if (evo > 0) expect(run.techniques.length).toBeGreaterThan(1)
    expect(run).toMatchObject({ evo, realms: ['magatsumi-1-b'], open: evo === 3 })
    if (evo > 0) expect(run.pool).toBeGreaterThanOrEqual(EVOLVES[(evo - 1) as 0 | 1 | 2])
    if (evo < 3) expect(run.pool).toBeLessThan(EVOLVES[evo as 0 | 1 | 2])
    expect(run.hp).toBe(createWorld(structuredClone(run)).stats.maxHp)
  }
})

it('hands over the fight that was picked, with one awakening for each technique', async () => {
  const started = vi.fn<(make: () => Run) => void>()
  const user = userEvent.setup()
  const Page = () => {
    const [setup, setSetup] = useState<Setup | null>(null)
    return <Playtest setup={setup} onSetup={setSetup} onStart={started} />
  }
  render(<Page />)
  // Every blade fights in the air now
  expect(tested).toHaveLength(6)
  await user.click(screen.getByRole('radio', { name: 'Thornswarm' }))
  await user.click(screen.getByRole('radio', { name: '100,000 life' }))
  await user.click(screen.getByRole('radio', { name: 'Iron Coil' }))
  await user.click(screen.getByRole('radio', { name: 'Endless Coil' }))
  await user.click(screen.getByRole('radio', { name: 'Crimson Wings' }))
  await user.click(screen.getByRole('button', { name: 'Start the fight' }))
  const run = started.mock.calls[0]![0]()
  expect(run).toMatchObject({ blade: 'magatsumi', evo: 2, level: 15 })
  expect([...run.realms].sort()).toEqual(['magatsumi-0-b', 'magatsumi-1-b'])
})
