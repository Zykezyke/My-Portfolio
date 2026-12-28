import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import Playtest from '../../src/features/game/Playtest'
import { HIS, stages, tested, testRun, type Setup } from '../../src/features/game/playtest'
import { MAX_TECHNIQUES } from '../../src/features/game/rules/cards'
import { EVOLVES } from '../../src/features/game/rules/pool'
import { copiesOf, createWorld, step } from '../../src/features/game/sim/world'
import type { Run } from '../../src/features/game/sim/types'

it('starts each stage with the life it takes, and at full health', () => {
  for (const [stage, { evo }] of stages.entries()) {
    const run = testRun({ blade: 'magatsumi', level: stages[stage]!.level, difficulty: 'steady', stage, phase: 0, realms: ['magatsumi-1-b'], cards: true }, 5)
    expect(run.cards).toBe(0)
    if (evo > 0) expect(run.techniques.length).toBeGreaterThan(1)
    expect(run).toMatchObject({ evo, realms: ['magatsumi-1-b'], open: evo === 3 })
    if (evo > 0) expect(run.pool).toBeGreaterThanOrEqual(EVOLVES[(evo - 1) as 0 | 1 | 2])
    if (evo < 3) expect(run.pool).toBeLessThan(EVOLVES[evo as 0 | 1 | 2])
    expect(run.hp).toBe(createWorld(structuredClone(run)).stats.maxHp)
  }
})

it('holds as many copies of Echo as were picked, whatever else was dealt', () => {
  for (const cards of [true, false])
    for (const echo of [1, 4]) {
      const run = testRun({ blade: 'koyoi', level: 23, difficulty: 'steady', stage: 0, phase: 0, realms: ['koyoi-0'], cards, echo }, 5)
      expect(copiesOf(run, 'echo')).toBe(echo)
      expect(run.techniques.length).toBeLessThanOrEqual(MAX_TECHNIQUES)
      expect(run.cards).toBe(0)
    }
})

it('starts The Peerless One in the phase that was picked, at its full health, and with his cut at the start of the last', () => {
  for (const phase of [0, 1, 2]) {
    const w = createWorld(testRun({ blade: 'enten', level: HIS, difficulty: 'steady', stage: 0, phase, realms: [], cards: true }, 5))
    for (let t = 0; t < 900 && (w.phase === 'intro' || w.foes[0]!.state === 'rise'); t++) step(w, 0)
    const foe = w.foes[0]!
    expect(foe).toMatchObject({ id: 'shadow', phase })
    expect(foe.hp).toBe(foe.maxHp)
    expect(foe.state === 'windup' && foe.opening).toBe(phase === 2)
  }
  // Only on his level
  expect(testRun({ blade: 'enten', level: 20, difficulty: 'steady', stage: 0, phase: 2, realms: [], cards: true }, 5).meets).toBeUndefined()
})

it('hands over the fight that was picked, with one awakening for each technique', async () => {
  const started = vi.fn<(make: () => Run) => void>()
  const user = userEvent.setup()
  const Page = () => {
    const [setup, setSetup] = useState<Setup | null>(null)
    return <Playtest setup={setup} onSetup={setSetup} onStart={started} />
  }
  render(<Page />)
  expect(screen.queryByRole('radio', { name: 'Third' })).toBeNull()
  // Every blade fights in the air now
  expect(tested).toHaveLength(6)
  await user.click(screen.getByRole('radio', { name: 'Thornswarm' }))
  await user.click(screen.getByRole('radio', { name: '100,000 life' }))
  await user.click(screen.getByRole('radio', { name: 'Iron Coil' }))
  await user.click(screen.getByRole('radio', { name: 'Endless Coil' }))
  await user.click(screen.getByRole('radio', { name: 'Crimson Wings' }))
  await user.click(screen.getByRole('button', { name: 'Start the fight' }))
  const run = started.mock.calls[0]![0]()
  await user.click(screen.getByRole('radio', { name: '25, The Peerless One' }))
  await user.click(screen.getByRole('radio', { name: 'Third' }))
  await user.click(screen.getByRole('button', { name: 'Start the fight' }))
  expect(started.mock.calls[1]![0]()).toMatchObject({ level: 25, meets: 2 })
  expect(run).toMatchObject({ blade: 'magatsumi', evo: 2, level: 15 })
  expect([...run.realms].sort()).toEqual(['magatsumi-0-b', 'magatsumi-1-b'])
})
