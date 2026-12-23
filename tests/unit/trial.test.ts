import { describe, expect, it } from 'vitest'
import { bladeNames, type Blade } from '../../src/content/sections'
import { deriveStats, MAX_TECHNIQUES, noStats, offerCards, statIds, techniqueCardIds } from '../../src/features/game/rules/cards'
import { bosses } from '../../src/features/game/rules/foes'
import { bossFor, levelKind, planLevel } from '../../src/features/game/rules/levels'
import { parseRun } from '../../src/features/game/saves'
import { addFoe } from '../../src/features/game/sim/foes'
import { DASH, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, type World } from '../../src/features/game/sim/types'
import { createWorld, nextLevel, offer, startRun, step } from '../../src/features/game/sim/world'
import { botInput } from '../support/bot'

const blades = Object.keys(bladeNames) as Blade[]
const wait = (w: World, ticks: number, held = 0) => {
  for (let i = 0; i < ticks; i++) step(w, held)
}
/** A fight against one enemy standing just ahead, ready to be hit. */
const duel = (blade: Blade, change: (run: ReturnType<typeof startRun>) => void = () => {}) => {
  const run = startRun(blade, 7)
  change(run)
  const w = createWorld(run)
  wait(w, 1)
  w.wave = 0
  addFoe(w, 'brute', w.player.x + 90)
  const foe = w.foes[0]!
  Object.assign(foe, { state: 'walk', rest: 9999 })
  return { run, w, foe }
}

describe('levels', () => {
  it('puts a mini-boss every 5, a major boss every 15 and the special one every 100', () => {
    expect([4, 5, 10, 15, 30, 45, 99, 100, 200, 300].map(levelKind)).toEqual([
      'normal', 'mini', 'mini', 'major', 'major', 'major', 'normal', 'hundred', 'hundred', 'hundred',
    ])
    expect(bossFor(100)).toBe('shadow')
    expect(bossFor(300)).toBe('shadow')
  })

  it('rotates bosses, each from its own tier', () => {
    const met = [5, 10, 20, 25, 35].map((level) => bossFor(level)!)
    expect(new Set(met.slice(0, 4)).size).toBe(4)
    expect(met[4]).toBe(met[0])
    expect(met.every((id) => bosses[id].tier === 'mini')).toBe(true)
    expect(new Set([15, 30, 45].map(bossFor)).size).toBe(3)
  })

  it('sends enemies in every wave of a normal level', () => {
    for (let level = 1; level < 130; level++) {
      const plan = planLevel({ state: level * 31 }, level)
      if (plan.boss) continue
      for (const wave of plan.stretches.flatMap(({ waves }) => waves)) expect(wave.length, `level ${level}`).toBeGreaterThan(0)
    }
  })
})

describe('cards', () => {
  it('gives less for each copy of a stat, and never passes its cap', () => {
    const at = (edge: number) => deriveStats({ ...noStats(), edge }).damage
    expect(at(1) - at(0)).toBeGreaterThan(at(2) - at(1))
    expect(at(1000)).toBeLessThanOrEqual(2.8)
    expect(deriveStats({ ...noStats(), guard: 1000, focus: 1000 })).toMatchObject({ taken: expect.closeTo(0.4), cooldown: expect.closeTo(0.5) })
  })

  it('offers three different cards, never a technique already held', () => {
    const owned = techniqueCardIds.slice(0, 5)
    for (let seed = 0; seed < 200; seed++) {
      const cards = offerCards({ state: seed }, owned, seed % 2 === 0)
      expect(new Set(cards.map(({ id }) => id)).size).toBe(3)
      expect(cards.some((card) => card.type === 'technique' && owned.includes(card.id))).toBe(false)
    }
  })

  it('holds five techniques, then replaces or declines', () => {
    const run = startRun('enten', 1)
    run.techniques = techniqueCardIds.slice(0, MAX_TECHNIQUES)
    const card = { type: 'technique', id: techniqueCardIds[9]! } as const
    nextLevel(run, card, 2)
    expect(run.techniques).toHaveLength(MAX_TECHNIQUES)
    expect(run.techniques[2]).toBe(card.id)
    const before = [...run.techniques]
    nextLevel(run, null)
    expect(run.techniques).toEqual(before)
    expect(run.level).toBe(3)
  })
})

describe('the fight', () => {
  it('plays out the same way every time for the same seed and buttons', () => {
    const play = () => {
      const run = startRun('tobimune', 99)
      const w = createWorld(run)
      for (let i = 0; i < 2500; i++) step(w, botInput(w, 0.6))
      return JSON.stringify([run, w.player, w.foes, w.shots])
    }
    expect(play()).toBe(play())
  })

  it('lands a three-slash combo', () => {
    const { w, foe } = duel('enten')
    const before = foe.hp
    for (let i = 0; i < 60; i++) step(w, i % 6 < 3 ? SLASH : 0)
    expect(w.combo).toBeGreaterThanOrEqual(3)
    expect(foe.hp).toBeLessThan(before - 35)
    expect(w.player.gauge).toBeGreaterThan(0)
  })

  it('lets nothing hit a dashing player', () => {
    const { run, w } = duel('enten')
    step(w, DASH)
    w.shots.push({ key: 999, kind: 'arrow', mine: false, x: w.player.x + 60, y: 45, vx: -8, vy: 0, w: 12, h: 8, gravity: 0, damage: 20, life: 50, wait: 0, pierce: false, struck: [] })
    wait(w, 8)
    expect(run.hp).toBe(100)
  })

  it.each(blades)('%s: all three techniques do something', (blade) => {
    for (const button of [PRIMARY, SECONDARY, SPECIAL]) {
      const { run, w, foe } = duel(blade, (r) => {
        r.gauge = 100
        r.hp = 50
      })
      const look = () => JSON.stringify([foe.hp, foe.status, run.hp > 50, w.player.cloak > 0, w.player.guard > 0])
      const before = look()
      let changed = false
      for (let i = 0; i < 90 && !changed; i++) {
        step(w, i < 3 ? button : 0)
        changed = look() !== before
      }
      expect(changed, `button ${button}`).toBe(true)
      expect(button === SPECIAL ? w.player.gauge < 100 : w.player.cooldowns[button === PRIMARY ? 0 : 1] > 0).toBe(true)
    }
  })

  it('gives back what Aka swallowed', () => {
    const { run, w, foe } = duel('enten')
    foe.x = w.player.x + 300
    for (let i = 0; i < 20; i++) step(w, i < 3 ? SECONDARY : 0)
    w.shots.push({ key: 999, kind: 'arrow', mine: false, x: w.player.x + 40, y: 45, vx: -8, vy: 0, w: 12, h: 8, gravity: 0, damage: 20, life: 50, wait: 0, pierce: false, struck: [] })
    wait(w, 80)
    expect(run.hp).toBe(100)
    expect(foe.hp).toBeLessThan(foe.maxHp - 50)
  })

  it.each(blades)('%s: a plain player can clear the first levels, and no level ever gets stuck', (blade) => {
    const run = startRun(blade, 4242)
    for (;;) {
      const w = createWorld(run)
      let ticks = 0
      while (w.phase !== 'won' && w.phase !== 'over' && ticks++ < 60 * 180) step(w, botInput(w, 0.8))
      expect(['won', 'over'], `level ${run.level}`).toContain(w.phase)
      if (w.phase === 'over' || run.level >= 16) break
      nextLevel(run, offer(run)[0]!, 0)
    }
    expect(run.level).toBeGreaterThanOrEqual(5)
  })

  it('moves to the next stretch once the first is clear', () => {
    const run = startRun('enten', 3)
    run.level = 6
    const w = createWorld(run)
    w.wave = 9
    wait(w, 40)
    expect(w.phase).toBe('open')
    wait(w, 400, RIGHT)
    expect(w.stretch).toBe(1)
    expect(w.phase).toBe('fight')
    expect(w.foes.length).toBeGreaterThan(0)
  })
})

describe('a saved run', () => {
  it('survives being stored', () => {
    const run = startRun('koyoi', 12)
    expect(parseRun(JSON.parse(JSON.stringify(run)))).toEqual(run)
  })

  it('is refused when it is broken', () => {
    const run = startRun('koyoi', 12)
    for (const bad of [null, 5, {}, { ...run, v: 2 }, { ...run, blade: 'spoon' }, { ...run, hp: 0 }, { ...run, level: 0 }, { ...run, techniques: ['cheat'] }, { ...run, stats: { edge: 1 } }, { ...run, rng: null }])
      expect(parseRun(bad)).toBeNull()
    expect(statIds).toHaveLength(6)
  })
})
