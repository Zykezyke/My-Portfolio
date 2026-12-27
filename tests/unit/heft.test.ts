import { describe, expect, it } from 'vitest'
import type { Blade } from '../../src/content/sections'
import { chargeOf } from '../../src/features/game/rules/charge'
import { difficulties, type Difficulty } from '../../src/features/game/rules/difficulty'
import { bosses, FURY, RIFT_WINDS, type BossId, type FoeId } from '../../src/features/game/rules/foes'
import { regenAt } from '../../src/features/game/rules/growth'
import { RARE } from '../../src/features/game/rules/juggle'
import type { RealmId } from '../../src/features/game/rules/realms'
import { SHEATHING } from '../../src/features/game/rules/sheathing'
import { waned } from '../../src/features/game/rules/wanes'
import { hurtFoe, hurtPlayer, might } from '../../src/features/game/sim/combat'
import { addFoe } from '../../src/features/game/sim/foes'
import { DASH, DOWN, JUMP, LEFT, PRIMARY, RIGHT, SLASH, SPECIAL, UP, type Foe, type World } from '../../src/features/game/sim/types'
import { createWorld, startRun, step } from '../../src/features/game/sim/world'

const wait = (w: World, ticks: number, held = 0) => {
  for (let i = 0; i < ticks; i++) step(w, held)
}
/** An empty stretch to try things on, with nobody but those who are put there. */
const field = (blade: Blade, { realms = [], difficulty = 'steady' }: { realms?: RealmId[]; difficulty?: Difficulty } = {}) => {
  const run = Object.assign(startRun(blade, 7, false, difficulty), { realms })
  const w = createWorld(run)
  wait(w, 1)
  Object.assign(w, { wave: 0, foes: [], phase: 'fight' })
  const put = (id: FoeId | BossId, away: number) => Object.assign(addFoe(w, id, w.player.x + away), { state: 'walk' as Foe['state'], rest: 1e6, hp: 1e6, maxHp: 1e6 })
  return { run, w, put }
}

describe('The Peerless One’s last phase', () => {
  const last = (difficulty: Difficulty = 'fierce') => {
    const { run, w, put } = field('enten', { difficulty })
    const foe = Object.assign(put('shadow', 300), { moves: bosses.shadow.phases[2]!.moves, phase: FURY.phase })
    return { run, w, foe }
  }

  it('holds the player from the moment he gathers himself until his cut has landed, whatever they press', () => {
    const { w, foe } = last()
    Object.assign(foe, { doom: 1, braced: foe.hp })
    step(w, 0)
    expect(foe.state).toBe('windup')
    const { x, y } = w.player
    for (let t = 0; t < RIFT_WINDS + SHEATHING.lands - 3; t++) {
      step(w, [RIGHT, LEFT | JUMP, DASH, SLASH, PRIMARY][t % 5]!)
      expect([w.player.x, w.player.y]).toEqual([x, y])
    }
    wait(w, 8)
    expect(w.run.hp).toBeLessThan(w.stats.maxHp * 0.1)
  })

  it('makes him hit harder the less health he has, up to a limit, but softer than before at the start of it on the harder settings', () => {
    const { w, foe } = last()
    const { damage } = difficulties.fierce.last
    expect(might(w, foe) / foe.strength).toBeCloseTo(damage)
    foe.hp = foe.maxHp / 2
    expect(might(w, foe) / foe.strength).toBeCloseTo(damage * (1 + FURY.damage / 2))
    foe.phase = 1 as typeof foe.phase
    expect(might(w, foe) / foe.strength).toBe(1)
    const { calm, steady, fierce, peerless } = difficulties
    for (const key of ['damage', 'hp', 'rest'] as const) {
      const [easy, hard] = [[calm, steady], [fierce, peerless]].map((two) => two.map((one) => one.last[key]))
      if (key === 'damage') expect(Math.max(...hard!)).toBeLessThanOrEqual(Math.min(...easy!))
      else expect(Math.min(...hard!)).toBeGreaterThan(Math.max(...easy!))
    }
  })

  it('has him attack more often the less health he has', () => {
    const attacks = (left: number) => {
      const { w, foe } = last()
      Object.assign(foe, { rest: 0 })
      let count = 0
      for (let t = 0; t < 2400; t++) {
        Object.assign(foe, { hp: 1e6 * left, doom: 0 })
        w.player.safe = 100
        step(w, 0)
        if (foe.state === 'windup' && foe.t <= 1) count++
      }
      return count
    }
    expect(attacks(0.05)).toBeGreaterThan(attacks(1) * 1.25)
  })
})

describe('rare enemies in the air', () => {
  it('fly lower than others, come down as soon as they recover, and can’t be thrown again right after', () => {
    const { w, put } = field('enten')
    const [rare, usual] = [put('ronin', 60), put('blade', 60)]
    const launch = (foe: typeof rare) => {
      foe.status.stunned = 60
      hurtFoe(w, foe, { damage: 1, slash: true, launch: true })
    }
    launch(rare)
    launch(usual)
    expect([rare.state, usual.state]).toEqual(['aloft', 'aloft'])
    expect(rare.vy).toBeLessThan(usual.vy * 0.7)
    let ticks = 0
    // Struck over and over
    while (rare.state === 'aloft' && ticks < 600) {
      if (ticks++ % 12 === 0) hurtFoe(w, rare, { damage: 1, slash: true })
      step(w, 0)
    }
    expect(ticks).toBeLessThan(130)
    wait(w, 60)
    launch(rare)
    expect(rare.state).not.toBe('aloft')
    wait(w, RARE.plants)
    Object.assign(rare, { state: 'walk' })
    launch(rare)
    expect(rare.state).toBe('aloft')
  })
})

describe('aiming a charged attack', () => {
  const release = (blade: Blade, held: number, change: (w: World) => void = () => {}) => {
    const { w } = field(blade)
    change(w)
    const lift = w.player.y
    w.pressed[3] = 99
    Object.assign(w.player, { state: 'charge', charge: 1e6, face: 1 })
    w.held = SLASH
    const { ticks } = chargeOf(blade, 0)
    w.player.charge = ticks
    const from = { x: w.player.x, y: lift }
    let [top, low] = [lift, lift]
    step(w, held)
    for (let t = 0; t < 70; t++) {
      top = Math.max(top, w.player.y)
      low = Math.min(low, w.player.y)
      if (w.player.state === 'draw') step(w, 0)
    }
    return { went: w.player.x - from.x, top: top - lift, low: low - lift, w }
  }

  it.each(['kuregumo', 'tobimune', 'koyoi', 'magatsumi'] as const)('%s goes where it is held', (blade) => {
    const up = release(blade, UP)
    expect(Math.abs(up.went)).toBeLessThan(2)
    expect(up.top).toBeGreaterThan(150)
    const slanted = release(blade, UP | LEFT)
    expect(slanted.went).toBeLessThan(-90)
    expect(slanted.top).toBeGreaterThan(90)
    const flat = release(blade, RIGHT)
    expect(flat.went).toBeGreaterThan(200)
    expect(flat.top).toBeLessThan(2)
    // On the ground there is nowhere to go but ahead
    expect(release(blade, DOWN).went).toBeGreaterThan(200)
  })

  it('stops Palebloom above the ground on the way down, where the thrusts still reach it', () => {
    const lows: number[] = []
    const { w } = field('koyoi')
    Object.assign(w.player, { y: 260, state: 'charge', charge: 1e6, face: 1 })
    w.pressed[3] = 99
    step(w, DOWN)
    expect(w.player.state).toBe('draw')
    while (w.player.state === 'draw' && lows.length < 90) {
      lows.push(w.player.y)
      step(w, 0)
    }
    expect(Math.min(...lows)).toBeGreaterThan(60)
    expect(Math.min(...lows)).toBeLessThan(90)
  })

  it('goes down through the air and off a ledge, and stops at the ground', () => {
    const down = release('kuregumo', DOWN, (w) => void Object.assign(w.player, { y: 260 }))
    expect(down.low).toBe(-260)
    expect(Math.abs(down.went)).toBeLessThan(2)
    const ledge = release('kuregumo', DOWN, (w) => {
      const { x, y } = w.plan.stretches[0]!.ledges[0]!
      Object.assign(w.player, { x, y })
    })
    expect(ledge.w.player.y).toBe(0)
    // Slanted, it runs on along the ground
    const slanted = release('tobimune', DOWN | RIGHT, (w) => void Object.assign(w.player, { y: 100 }))
    expect(slanted.low).toBe(-100)
    expect(slanted.went).toBeGreaterThan(250)
  })
})

describe('attacks that hit more than once', () => {
  it('do the most with their first hit on someone, and start afresh with the next attack', () => {
    const { w, put } = field('enten')
    const foe = put('brute', 200)
    const hit = (volley?: number) => {
      const before = foe.hp
      hurtFoe(w, foe, { damage: 1000, quiet: true, volley })
      return before - foe.hp
    }
    const full = hit()
    expect([hit(9001), hit(9001), hit(9001)].map((one) => one / full)).toEqual([0, 1, 2].map((n) => expect.closeTo(waned(n), 2)))
    expect(hit(9002)).toBe(full)
    expect(hit()).toBe(full)
  })

  it('bring Awakened Plumeshift back sooner once all five strikes have hit', () => {
    const left = (all: boolean) => {
      const { w, put } = field('tobimune', { realms: ['tobimune-0'] })
      for (const away of [120, 180]) put('brute', away)
      wait(w, 2, PRIMARY)
      wait(w, 20)
      // Cut short after a few of them
      if (!all) w.player.flock = 0
      wait(w, 40)
      return w.player.cooldowns[0]
    }
    expect(left(true)).toBeLessThan(left(false) * 0.7)
  })
})

describe('what the blades gained', () => {
  it('heals and shields Emberwing as the phoenix wakes', () => {
    const { run, w } = field('tobimune')
    run.hp = 20
    w.player.gauge = 100
    wait(w, 13, SPECIAL)
    expect(run.hp).toBeGreaterThan(20 + w.stats.maxHp * 0.14)
    const lost = (flames: number) => {
      Object.assign(w.player, { safe: 0, flames, state: 'free' })
      run.hp = w.stats.maxHp
      hurtPlayer(w, 60, 0)
      return w.stats.maxHp - run.hp
    }
    expect(lost(100) / lost(0)).toBeCloseTo(0.8, 1)
  })

  it('has Stormcoil heal faster with lightning in the sword, most of all with the black one', () => {
    const healed = (realm: RealmId, imbue: number) => {
      const { run, w } = field('kuregumo', { realms: [realm] })
      Object.assign(run, { hp: 10 })
      w.player.imbue = imbue
      wait(w, 120)
      return (run.hp - 10) / (2 * regenAt(1))
    }
    expect(healed('kuregumo-0', 0)).toBeCloseTo(1)
    expect(healed('kuregumo-0', 400)).toBeCloseTo(1.5)
    expect(healed('kuregumo-0-b', 400)).toBeCloseTo(2)
  })

  it('draws enemies to Nightrevel’s copies, but no boss', () => {
    const faced = (id: FoeId | BossId) => {
      const { w, put } = field('kumeyuri')
      w.player.x += 500
      const foe = put(id, 0)
      foe.x = w.player.x - 200
      w.clones.push({ key: 5000, x: foe.x - 90, y: 0, face: 1, wait: 0, life: 200, cuts: false, step: 0, t: 0, foe: foe.key, share: 0 })
      wait(w, 2)
      return foe.face
    }
    expect([faced('blade'), faced('ronin')]).toEqual([-1, -1])
    expect(faced('lantern')).toBe(1)
  })
})
