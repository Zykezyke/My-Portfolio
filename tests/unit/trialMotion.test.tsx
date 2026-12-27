import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Passage } from '../../src/features/game/Passage'
import { bosses, type BossId } from '../../src/features/game/rules/foes'
import { arrival } from '../../src/features/game/view/arrivals'
import { bossAct, bossGuard, bossIdle, bossRise, bossWalk } from '../../src/features/game/view/bossMoves'
import { createBody } from '../../src/features/game/view/body'
import { edgeOf, skeleton, type Pose } from '../../src/features/game/view/figure'
import { stand } from '../../src/features/game/view/poses'
import { bladeNames, type Blade } from '../../src/content/sections'
import { ROOM } from '../../src/features/game/Opening'
import { foeLooks, playerLook } from '../../src/features/game/view/looks'
import { bearing, eyeing } from '../../src/features/game/view/aiming'
import { rending } from '../../src/features/game/view/ascended'
import { flourish, steepness, thrusting } from '../../src/features/game/view/moves'
import { gathering, housedAt, letGo, stabbing } from '../../src/features/game/view/charge'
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

it.each(Object.keys(bladeNames) as Blade[])('%s fits whole into the picture of the opening', (blade) => {
  const { tip } = edgeOf(playerLook(blade), flourish(0))
  expect(Math.abs(tip[0])).toBeLessThan(ROOM.w / 2 - 2)
  expect(-tip[1]).toBeLessThan(ROOM.foot - 2)
  expect(tip[1]).toBeLessThan(ROOM.h - ROOM.foot)
})

it.each(['draw', 'flash', 'flurry'] as const)('a charged attack (%s) has a whole pose from the first moment to the last', (style) => {
  for (let k = 0; k <= 1; k += 0.05) expect(sound(gathering(style, k, k * 3))).toBe(true)
  for (let t = 0; t < 60; t++) for (const after of [-1, 0, t]) expect(sound(letGo(style, t, after)), `tick ${t}`).toBe(true)
  // It rises back up into standing on guard
  expect(Math.abs(letGo(style, 60, 60).lean - stand.lean)).toBeLessThan(15)
})

it('Palebloom draws the blade back level with the enemy to charge, and every thrust reaches much further', () => {
  const look = playerLook('koyoi')
  const [held, ...hits] = [gathering('flurry', 1, 0), ...[0, 1, 2, 3, 4].map(stabbing)].map((pose) => edgeOf(look, pose))
  expect(Math.abs(held!.tip[1] - held!.hand[1])).toBeLessThan(12)
  expect(held!.tip[0]).toBeGreaterThan(held!.hand[0])
  for (const { hand, tip } of hits) {
    expect(hand[0]).toBeGreaterThan(held!.hand[0] + 30)
    expect(Math.abs(tip[1] - hand[1])).toBeLessThan((tip[0] - hand[0]) * 0.35)
  }
})

it('a charged attack points the blade where it goes, with a body of its own for every way instead of a tilted one', () => {
  const look = playerLook('koyoi')
  const pointing = (pose: Pose) => {
    const { hand, tip } = edgeOf(look, pose)
    return (Math.atan2(hand[1] - tip[1], tip[0] - hand[0]) * 180) / Math.PI
  }
  for (const up of [90, 45, -45, -90]) {
    for (let n = 0; n < 5; n++) {
      const pose = thrusting(n, up, true)
      expect(apart(pointing(pose), up), `thrust ${n} at ${up}`).toBeLessThan(25)
      expect([pose.turn, pose.flip]).toEqual([0, 0])
    }
    // Thornswarm's final form is an arrow, all of it in one line
    expect(apart(pointing(rending(4, -1, up)), up), `arrow at ${up}`).toBeLessThan(15)
  }
  for (let up = -90; up <= 90; up += 5) {
    for (const pose of [bearing(stand, up), eyeing(stand, up, 1), thrusting(2, up, true), rending(2, -1, up), rending(9, 4, up)]) expect(sound(pose), `at ${up}`).toBe(true)
  }
  expect([steepness(0, 1), steepness(-1, 0), steepness(-1, -1)].map(Math.round)).toEqual([90, 0, -45])
})

it('the sword is home in the scabbard before the charge is full, and Koyoi never puts it away', () => {
  for (const style of ['draw', 'flash'] as const) {
    expect(housedAt[style]).toBeLessThan(1)
    expect(gathering(style, housedAt[style] - 0.05, 0).sheath).toBeLessThan(1)
    expect(gathering(style, housedAt[style], 0).sheath).toBe(1)
  }
  expect(housedAt.flurry).toBeGreaterThan(1)
  expect(gathering('flurry', 1, 0).sheath ?? 0).toBe(0)
})

it.each(Object.keys(bladeNames) as Blade[])('%s: the scabbard stays on the belt, and the blade slides into it', (blade) => {
  const look = playerLook(blade)
  const at = (k: number) => skeleton(look, gathering('draw', k, 0))
  const far = [0, 0.25, 0.5, 0.75, 1].map((k) => {
    const { saya, hip, sword } = at(k)
    expect(Math.hypot(saya!.mouth[0] - hip[0], saya!.mouth[1] - hip[1])).toBeLessThan(16)
    return Math.hypot(sword.hand[0] - saya!.mouth[0], sword.hand[1] - saya!.mouth[1])
  })
  // The hand only ever comes closer, until the guard is at the mouth
  for (let i = 1; i < far.length; i++) expect(far[i]).toBeLessThan(far[i - 1]! + 0.5)
  expect(far[0]).toBeGreaterThan(24)
  expect(far.at(-1)).toBeLessThan(12)
})

describe('one move into the next', () => {
  const raised: Pose = { ...stand, lean: 30, blade: stand.blade + 150, arm: [stand.arm[0] - 90, stand.arm[1] - 60] }
  const body = () => createBody(foeLooks.blade.look)
  const frame = 1 / 60

  it('starts from where the body was, without a jump, and gets there', () => {
    const one = body()
    for (let i = 0; i < 30; i++) one.follow(stand, 'stand', 0.1, frame)
    let before = stand.lean
    let last: Pose = stand
    for (let i = 0; i < 40; i++) {
      last = one.follow(raised, 'raised', 0.1, frame)
      expect(Math.abs(last.lean - before)).toBeLessThan(10)
      before = last.lean
    }
    expect(last).toEqual(raised)
  })

  it('looks the same at any frame rate', () => {
    const after = (fps: number) => {
      const one = body()
      for (let i = 0; i < fps; i++) one.follow(stand, 'stand', 0.2, 1 / fps)
      let pose = stand
      for (let i = 0; i <= fps * 0.1; i++) pose = one.follow(raised, 'raised', 0.2, 1 / fps)
      return pose.blade
    }
    expect(Math.abs(after(60) - after(120))).toBeLessThan(6)
  })

  it('never breaks when moves change on every frame, as with fast slashes on the run', () => {
    const one = body()
    for (let i = 0; i < 300; i++) {
      const pose = one.follow(i % 2 ? raised : stand, `move ${i}`, 0.08, i % 7 ? frame : 0)
      expect(sound(pose)).toBe(true)
      expect(Math.abs(pose.lean)).toBeLessThan(90)
    }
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
