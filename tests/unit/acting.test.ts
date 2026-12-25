import { expect, it } from 'vitest'
import { lessonPlan } from '../../src/features/game/rules/lessons'
import type { CommonId } from '../../src/features/game/rules/foes'
import { addFoe } from '../../src/features/game/sim/foes'
import { createWorld, startRun, step } from '../../src/features/game/sim/world'
import { steady, type Stance } from '../../src/features/game/view/acting'

/** How often a list of positions turns around. */
const turns = (at: number[]) => {
  const ways = at.slice(1).map((x, i) => Math.sign(x - at[i]!)).filter(Boolean)
  return ways.filter((way, i) => i > 0 && way !== ways[i - 1]).length
}

it.each<[string, CommonId[]]>([
  ['three around the player', ['blade', 'blade', 'blade']],
  ['a mixed group', ['blade', 'blade', 'blade', 'blade', 'shield', 'spear']],
  ['archers', ['bow', 'bow', 'bow']],
])('draws a tight group without a tremble: %s', (_, ids) => {
  const w = createWorld(startRun('enten', 3, false, 'calm'), structuredClone(lessonPlan))
  w.player.x = 780
  w.foes = []
  ids.forEach((id, i) => addFoe(w, id, 880 + i * 60))
  const seen = w.foes.map((foe) => ({ foe, stance: { x: foe.x, speed: 0, walks: false } as Stance, real: [] as number[], drawn: [] as number[], legs: [] as number[] }))
  for (let t = 0; t < 900; t++) {
    w.phaseT = 0
    // They stand around, and nobody attacks
    for (const foe of w.foes) foe.rest = 50
    step(w, 0)
    for (const { foe, stance, real, drawn, legs } of seen) {
      steady(stance, foe.x, foe.state === 'walk', 1 / 60)
      expect(Math.abs(stance.x - foe.x)).toBeLessThanOrEqual(5.01)
      if (t < 400) continue
      real.push(foe.x)
      drawn.push(stance.x)
      legs.push(stance.walks ? 1 : 0)
    }
  }
  // The fight itself does shuffle, which is what has to stay out of sight
  expect(Math.max(...seen.map(({ real }) => turns(real)))).toBeGreaterThan(100)
  for (const { drawn, legs } of seen) {
    expect(turns(drawn)).toBeLessThanOrEqual(4)
    expect(legs.filter((on, i) => i > 0 && on !== legs[i - 1]).length).toBeLessThanOrEqual(4)
  }
})

it('is drawn exactly in place once an enemy attacks, and walks when it really walks', () => {
  const stance: Stance = { x: 0, speed: 0, walks: false }
  let x = 0
  for (let t = 0; t < 30; t++) steady(stance, (x += 2), true, 1 / 60)
  expect(stance.walks).toBe(true)
  for (let t = 0; t < 20; t++) steady(stance, x, false, 1 / 60)
  expect(stance.x).toBeCloseTo(x, 1)
  expect(stance.walks).toBe(false)
  steady(stance, x + 400, true, 1 / 60)
  expect(stance.x).toBe(x + 400)
})
