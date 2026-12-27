import { describe, expect, it } from 'vitest'
import { chargeOf } from '../../src/features/game/rules/charge'
import { slashLevel } from '../../src/features/game/rules/growth'
import { crowdSize, GOAL, lessons } from '../../src/features/game/rules/lessons'
import { gateOpen } from '../../src/features/game/sim/combat'
import { createCoach, tutorialRun, type Guide, type Part } from '../../src/features/game/sim/coach'
import { landsSoon } from '../support/learner'
import { botInput } from '../support/bot'
import { DASH, DOWN, JUMP, LEFT, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, UP, type World } from '../../src/features/game/sim/types'

/** What someone does who follows the prompts. */
const follow = (w: World, { title }: Guide, t: number) => {
  const p = w.player
  const near = w.foes.filter(({ state }) => state !== 'dead' && state !== 'arrive').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]
  const way = near && near.x < p.x ? LEFT : RIGHT
  const close = near && Math.abs(near.x - p.x) < 85
  const tap = t % 20 < 4
  switch (title) {
    case 'Walk':
      return t % 400 < 200 ? RIGHT : LEFT
    case 'Sprint':
      return t % 40 < 4 || (t % 40 > 8 && t % 40 < 25) ? (t % 80 < 40 ? RIGHT : LEFT) : 0
    case 'Jump':
      return p.y === 0 && tap ? JUMP : 0
    case 'Double jump':
      return p.y === 0 || (p.vy < 2 && p.airJumps === 0) ? (tap ? JUMP : 0) : 0
    case 'Slash':
      return close ? way | (tap ? SLASH : 0) : way
    case 'Rising slash':
      return UP | (tap ? SLASH : 0)
    case 'Slam':
      return p.y === 0 ? (tap ? JUMP : 0) : p.y > 60 ? DOWN : JUMP
    case 'Charged attack':
      return p.state === 'charge' && p.charge >= chargeOf(w.run.blade, slashLevel(w.run.grade), w.run.evo).ticks ? 0 : p.state === 'draw' ? 0 : SLASH
    case 'Dash':
      return near && landsSoon(w, near, 9) ? DASH : 0
    case 'Block':
      return near && landsSoon(w, near, 26) ? PARRY | way : near?.state === 'strike' ? PARRY : 0
    case 'Parry':
      return near && landsSoon(w, near, 9) ? PARRY | way : 0
    case 'Inkstream':
      return way | (tap ? PRIMARY : 0)
    case 'Scarlet Maw':
      return near && landsSoon(w, near, 12) ? SECONDARY : 0
    default:
      return p.gauge === 100 ? SPECIAL : close ? way | (tap ? SLASH : 0) : way
  }
}

/** Plays the tutorial from here to the end of its part. */
const play = (part: Part, skill = 0.6, seed = 1) => {
  const guides: Guide[] = []
  const coach = createCoach(part, (guide) => guides.push(guide))
  const w = coach.open(tutorialRun(seed))
  let ticks = 0
  let asked = 0
  while (w.phase !== 'won' && w.phase !== 'over' && ticks < 60 * 60 * 15) {
    const now = guides.at(-1)!
    asked = now.stage === 'ask' ? asked + 1 : 0
    const held = now.stage === 'ask' ? (asked > 25 ? now.press & (now.press === (LEFT | RIGHT) ? RIGHT : ~0) : 0) : now.part === 'lessons' ? follow(w, now, ticks) : gateOpen(w) ? RIGHT : botInput(w, skill)
    coach.step(w, held)
    ticks++
    if (now.part === 'lessons') expect(w.run.hp).toBe(w.stats.maxHp)
  }
  return { w, guides }
}

describe('the tutorial', () => {
  it('teaches every lesson in order, each after a scene and a prompt, five times', () => {
    const { guides } = play('lessons')
    for (const [i, { title }] of lessons.entries()) {
      const own = guides.filter(({ part, lesson }) => part === 'lessons' && lesson === i)
      expect([...new Set(own.map(({ stage }) => stage))], title).toEqual(['scene', 'ask', 'practice', 'done'])
      expect(Math.max(...own.map(({ count }) => count)), title).toBe(GOAL)
    }
    expect(guides.some(({ part }) => part === 'crowd')).toBe(true)
  })

  it('stands still at a prompt, and only goes on at the right button, pressed afresh', () => {
    let now: Guide | undefined
    const coach = createCoach('lessons', (guide) => (now = guide))
    const w = coach.open(tutorialRun(1))
    // Held since before the prompt came up
    while (now!.stage !== 'ask') coach.step(w, RIGHT)
    const { tick } = w
    for (let i = 0; i < 60; i++) coach.step(w, RIGHT)
    for (let i = 0; i < 60; i++) coach.step(w, i % 2 ? JUMP : 0)
    expect([now!.stage, w.tick]).toEqual(['ask', tick])
    coach.step(w, 0)
    coach.step(w, RIGHT)
    expect([now!.stage, w.tick]).toEqual(['practice', tick + 1])
  })

  it('ignores buttons that haven’t been taught yet', () => {
    let now: Guide | undefined
    const coach = createCoach('lessons', (guide) => (now = guide))
    const w = coach.open(tutorialRun(1))
    for (let i = 0; i < 100; i++) coach.step(w, now!.stage === 'ask' && i % 2 ? LEFT : 0)
    expect(now!.stage).toBe('practice')
    for (let i = 0; i < 60; i++) coach.step(w, i % 2 ? JUMP | SLASH | DASH : 0)
    expect([w.player.y, w.player.state]).toEqual([0, 'free'])
  })

  it('ends with a crowd and a boss that can be beaten, and that can beat the player', () => {
    const crowd = play('crowd')
    expect(crowd.w.phase).toBe('won')
    expect(crowd.w.run.beaten).toBe(crowdSize)
    // Told to leave through the gate, like on every level
    expect(crowd.guides.at(-1)).toMatchObject({ title: 'The gate is open', press: RIGHT, count: crowdSize })
    // No levels and no cards, which nobody would deal
    expect([crowd.w.run.grade, crowd.w.run.cards]).toEqual([1, 0])
    const boss = play('boss')
    expect(boss.w.phase).toBe('won')
    expect(boss.w.run.bosses).toBe(1)
    for (const part of ['crowd', 'boss'] as const) {
      let now: Guide | undefined
      const coach = createCoach(part, (guide) => (now = guide))
      const w = coach.open(tutorialRun(5))
      for (let t = 0; t < 60 * 240 && w.phase !== 'over'; t++) coach.step(w, now!.stage === 'ask' && t % 2 ? SLASH : 0)
      expect(w.phase, part).toBe('over')
      // And again from the same place
      coach.turnTo(part)
      expect(coach.open(tutorialRun(6)).run.hp).toBeGreaterThan(100)
      expect(now!.part).toBe(part)
    }
  })

  it('has the usual cooldowns only at the end', () => {
    const longest = { lessons: 0, crowd: 0 }
    for (const part of ['lessons', 'crowd'] as const) {
      let now: Guide | undefined
      const coach = createCoach(part, (guide) => (now = guide))
      const w = coach.open(tutorialRun(2))
      for (let t = 0; t < 60 * 200 && w.phase !== 'won' && now!.part === part; t++) {
        coach.step(w, now!.stage === 'ask' ? (t % 40 < 20 ? now!.press & ~LEFT : 0) : part === 'lessons' ? follow(w, now!, t) : botInput(w, 0.6))
        if (now!.part === part) longest[part] = Math.max(longest[part], ...w.player.cooldowns)
      }
    }
    expect(longest.lessons).toBeLessThanOrEqual(24)
    expect(longest.lessons).toBeGreaterThan(0)
    expect(longest.crowd).toBeGreaterThan(140)
  })
})
