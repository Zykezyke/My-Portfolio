import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Passage } from '../../src/features/game/Passage'
import { bosses, type BossId } from '../../src/features/game/rules/foes'
import { arrival } from '../../src/features/game/view/arrivals'
import { bossAct, bossGuard, bossIdle, bossRise, bossWalk } from '../../src/features/game/view/bossMoves'
import type { Pose } from '../../src/features/game/view/figure'
import { foeLooks } from '../../src/features/game/view/looks'
import { along } from '../../src/features/game/view/tracks'
import { INTRO, SHADOW_INTRO } from '../../src/features/game/sim/world'

const ids = Object.keys(bosses) as BossId[]
const sound = (pose: Pose) => Object.values(pose).flat().every(Number.isFinite)
/** The angle between two directions, however many turns apart. */
const apart = (a: number, b: number) => Math.abs(((((a - b) % 360) + 540) % 360) - 180)

describe('bosses', () => {
  it.each(ids)('%s has a whole pose at every moment of its introduction, and ends it on guard', (id) => {
    const lasts = id === 'shadow' ? SHADOW_INTRO : INTRO
    for (let t = 0; t <= lasts; t += 0.5) expect(sound(arrival(id, t)), `tick ${t}`).toBe(true)
    const [last, guard] = [arrival(id, lasts), bossGuard(id, foeLooks[id].manner)]
    expect(apart(last.spin, guard.spin) + apart(last.flip, guard.flip)).toBeLessThan(1)
    expect(Math.abs(last.lean - guard.lean)).toBeLessThan(12)
  })

  it.each(ids)('%s has a whole pose for all it does', (id) => {
    const { manner } = foeLooks[id]
    for (let k = 0; k <= 1; k += 0.05) for (const pose of [bossIdle(id, manner, k), bossWalk(id, manner, k, false), along(bossRise(id, manner), k)]) expect(sound(pose)).toBe(true)
    for (const { moves } of bosses[id].phases)
      moves.forEach((_, move) => {
        for (const turn of [0, 1, 2]) {
          const { wind, hit, rest } = bossAct(id, manner, moves, move, turn)
          for (const track of [wind, hit, rest]) {
            expect([track[0]![0], track.at(-1)![0]]).toEqual([0, 1])
            expect(track.every(([, pose]) => sound(pose))).toBe(true)
          }
        }
      })
  })
})

describe('the way to the next level', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] }))
  afterEach(() => void vi.useRealTimers())

  it('names the level, and only starts it once the field is covered', () => {
    const calls: string[] = []
    render(<Passage level={25} blade="enten" motion="full" onCovered={() => calls.push('covered')} onOpening={() => calls.push('opening')} onDone={() => calls.push('done')} />)
    expect(screen.getByRole('status')).toHaveTextContent('Level 25A boss is waiting')
    act(() => void vi.advanceTimersByTime(300))
    expect(calls).toEqual([])
    act(() => void vi.advanceTimersByTime(3000))
    expect(calls).toEqual(['covered', 'opening', 'done'])
  })
})
