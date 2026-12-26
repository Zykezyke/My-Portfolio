import { describe, expect, it } from 'vitest'
import type { Blade } from '../../src/content/sections'
import { chargeOf } from '../../src/features/game/rules/charge'
import type { Difficulty } from '../../src/features/game/rules/difficulty'
import type { BossId, FoeId } from '../../src/features/game/rules/foes'
import { exposed, PAST } from '../../src/features/game/rules/juggle'
import { addShot, hurtFoe, wide } from '../../src/features/game/sim/combat'
import { addFoe } from '../../src/features/game/sim/foes'
import { JUMP, SLASH, UP, type Foe, type Status, type World } from '../../src/features/game/sim/types'
import { createWorld, startRun, step } from '../../src/features/game/sim/world'

const wait = (w: World, ticks: number, held = 0) => {
  for (let i = 0; i < ticks; i++) step(w, held)
}
/** One enemy right in front of the player, with more health than anyone can take. */
const against = (id: FoeId | BossId = 'brute', { blade = 'enten', difficulty = 'steady' }: { blade?: Blade; difficulty?: Difficulty } = {}) => {
  const run = startRun(blade, 7, false, difficulty)
  const w = createWorld(run)
  wait(w, 1)
  Object.assign(w, { wave: 0, foes: [], phase: 'fight' })
  const foe = addFoe(w, id, w.player.x + 70)
  Object.assign(foe, { state: 'walk', rest: 1e6, hp: 1e6, maxHp: 1e6 })
  return { run, w, foe }
}
/** One slash upwards. */
const throwUp = (w: World) => {
  step(w, UP | SLASH)
  wait(w, 9, UP)
}
/** Taps slash up at them until they are down again. How many blows kept them up. */
const juggle = (w: World, foe: Foe) => {
  let n = 0
  for (let i = 0; i < 400 && foe.state === 'aloft'; i++) {
    n = Math.max(n, foe.juggled)
    step(w, UP | (i % 6 < 3 ? SLASH : 0))
  }
  return n
}

describe('throwing enemies up', () => {
  it('leaves the player on the ground, unless jump is held as well', () => {
    const { w, foe } = against()
    throwUp(w)
    expect(foe.state).toBe('aloft')
    expect(foe.y).toBeGreaterThan(15)
    expect(w.player.y).toBe(0)
    const high = against()
    step(high.w, UP | JUMP | SLASH)
    wait(high.w, 9, UP | JUMP)
    expect(high.foe.state).toBe('aloft')
    expect(high.w.player.y).toBeGreaterThan(40)
  })

  it('keeps them up for six to nine blows, then stuns them for longer the more there were, and not again right away', () => {
    const { w, foe } = against()
    throwUp(w)
    const blows = juggle(w, foe)
    expect(blows).toBeGreaterThanOrEqual(6)
    expect(blows).toBeLessThanOrEqual(9)
    expect(foe.y).toBe(0)
    const long = foe.status.stunned
    wait(w, 20)
    throwUp(w)
    expect(foe.state).not.toBe('aloft')
    // Only being thrown is off the table
    const before = foe.hp
    wait(w, 20)
    step(w, SLASH)
    wait(w, 12)
    expect(foe.hp).toBeLessThan(before)
    const short = against()
    throwUp(short.w)
    while (short.foe.state === 'aloft') step(short.w, 0)
    expect(short.foe.status.stunned).toBeGreaterThan(0)
    expect(short.foe.status.stunned).toBeLessThan(long)
  })

  it('makes everything hurt more up there, up to 30%, and counts for more in the combo', () => {
    const { w, foe } = against()
    const takes = () => {
      const before = foe.hp
      hurtFoe(w, foe, { damage: 1000, quiet: true })
      return before - foe.hp
    }
    const ground = takes()
    Object.assign(foe, { state: 'aloft', y: 90, juggled: 3 })
    expect(takes() / ground).toBeCloseTo(exposed(3), 2)
    expect(exposed(50)).toBeCloseTo(1.3)
    w.combo = 0
    for (let i = 0; i < 4; i++) hurtFoe(w, foe, { damage: 1, slash: true })
    expect(w.combo).toBe(6)
  })

  it('keeps them up once for each use of a technique, however often it hits', () => {
    const { w, foe } = against()
    Object.assign(foe, { state: 'aloft', y: 90, juggled: 0 })
    const strikes = (times: number) => {
      w.from = 0
      for (let i = 0; i < times; i++) hurtFoe(w, foe, { damage: 1 })
      w.from = null
    }
    w.casts++
    strikes(5)
    expect(foe.juggled).toBe(1)
    w.casts++
    strikes(5)
    expect(foe.juggled).toBe(2)
    // What burns, jolts or goes on by itself hurts, and no more
    w.casts++
    w.from = 0
    hurtFoe(w, foe, { damage: 1, quiet: true })
    hurtFoe(w, foe, { damage: 1, lasting: true })
    expect(foe.juggled).toBe(2)
  })
})

describe('who can be thrown up', () => {
  const thrown = (foe: Foe, w: World, state: Partial<Foe> = {}, status: Partial<Record<Status, number>> = {}) => {
    Object.assign(foe, state)
    Object.assign(foe.status, status)
    hurtFoe(w, foe, { damage: 1, slash: true, launch: true })
    return foe.state === 'aloft'
  }

  it('is nobody in the middle of an attack, unless something hinders them', () => {
    for (const state of ['windup', 'strike'] as const) {
      const { w, foe } = against()
      expect(thrown(foe, w, { state })).toBe(false)
      for (const status of ['slowed', 'drenched', 'frozen', 'stunned', 'zapped', 'marked', 'drunk'] as const) {
        const other = against()
        expect(thrown(other.foe, other.w, { state }, { [status]: 60 }), status).toBe(true)
      }
      const burning = against()
      expect(thrown(burning.foe, burning.w, { state }, { burning: 60 })).toBe(false)
    }
  })

  it.each(['post', 'gong', 'pillar', 'thorn'] as const)('is never a structure: %s', (id) => {
    const { w, foe } = against(id)
    expect(thrown(foe, w)).toBe(false)
    expect(thrown(foe, w, {}, { stunned: 90, slowed: 90, drunk: 90 })).toBe(false)
  })

  it('is a shield bearer once the shield is gone, and a boss once its helpers are', () => {
    const { w, foe } = against()
    expect(thrown(foe, w, { shield: 3, face: 1 })).toBe(false)
    expect(thrown(foe, w, { shield: 0 })).toBe(true)
    const boss = against('lantern')
    expect(thrown(boss.foe, boss.w)).toBe(false)
    expect(thrown(boss.foe, boss.w, {}, { stunned: 90 })).toBe(false)
    expect(thrown(boss.foe, boss.w, { open: true })).toBe(true)
  })
})

describe('an attack that has begun', () => {
  /** Whether plain slashes stop it, and how many it takes. */
  const stops = (difficulty: Difficulty, state: Foe['state'], stunned = 0, id: FoeId = 'brute') => {
    const { w, foe } = against(id, { difficulty })
    for (let n = 1; n <= 200; n++) {
      Object.assign(foe, { state })
      foe.status.stunned = stunned
      hurtFoe(w, foe, { damage: 1, slash: true })
      if (foe.state === 'flinch') return n
    }
    return Infinity
  }

  it('takes more slashes to stop, and on Fierce and Peerless only a stun, ice or a parry will do', () => {
    const idle = stops('steady', 'walk')
    expect(stops('steady', 'windup')).toBeGreaterThan(idle)
    expect(stops('steady', 'windup')).toBeLessThan(Infinity)
    // Even for the weakest, who flinch at anything otherwise
    expect(stops('steady', 'walk', 0, 'blade')).toBe(1)
    expect(stops('steady', 'windup', 0, 'blade')).toBeGreaterThan(10)
    for (const hard of ['fierce', 'peerless'] as const) {
      expect(stops(hard, 'walk')).toBeLessThan(Infinity)
      expect(stops(hard, 'windup')).toBe(Infinity)
      expect(stops(hard, 'strike')).toBe(Infinity)
      expect(stops(hard, 'windup', 60)).toBeLessThan(Infinity)
    }
  })
})

describe('charged attacks', () => {
  const charged = (blade: Blade, share: number, prepare: (w: World, at: number) => void) => {
    const { w, foe } = against('brute', { blade })
    foe.x = w.player.x + 3000
    while (w.player.state !== 'charge') step(w, SLASH)
    wait(w, Math.ceil(chargeOf(blade, 0).ticks * share), SLASH)
    const from = w.player.x
    w.foes = []
    prepare(w, from)
    // Long enough to arrive
    let snapped = false
    for (let i = 0; i < 24; i++) {
      step(w, 0)
      snapped ||= w.events.some((event) => event.type === 'burst' && event.kind === 'snap')
    }
    return { w, went: w.player.x - from, snapped }
  }
  const stand = (...away: number[]) => (w: World, at: number) => {
    for (const x of away) Object.assign(addFoe(w, 'brute', at + x), { state: 'walk', rest: 1e6, hp: 1e6, maxHp: 1e6 })
  }

  it.each(['tobimune', 'kumeyuri'] as const)('%s stops just past the last enemy on the way, or goes all the way', (blade) => {
    const { far } = chargeOf(blade, 0)
    expect(charged(blade, 1, stand()).went).toBeCloseTo(far, 0)
    // Beyond its reach, nobody counts
    expect(charged(blade, 1, stand(far + 200)).went).toBeCloseTo(far, 0)
    const { w, went } = charged(blade, 1, stand(120, 300))
    const past = 300 + wide(w.foes[0]!) + PAST
    // Give or take the step or two that enemy walked
    expect(Math.abs(went - past)).toBeLessThan(12)
    expect(w.foes.every(({ hp }) => hp < 1e6)).toBe(true)
  })

  it('breaks ordinary arrows from 75% on, but not those of bosses and rare enemies', () => {
    const arrow = (grand: boolean) => (w: World, at: number) => addShot(w, { kind: 'arrow', mine: false, x: at + 150, y: 50, w: 12, h: 8, damage: 1, vx: 0, ...(grand && { grand: true }) })
    const breaks = (share: number, grand = false) => charged('tobimune', share, arrow(grand)).snapped
    expect(breaks(0.8)).toBe(true)
    expect(breaks(0.6)).toBe(false)
    expect(breaks(1, true)).toBe(false)
  })
})
