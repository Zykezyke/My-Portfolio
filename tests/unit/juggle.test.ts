import { describe, expect, it } from 'vitest'
import type { Blade } from '../../src/content/sections'
import { chargeOf, FLURRY } from '../../src/features/game/rules/charge'
import type { Difficulty } from '../../src/features/game/rules/difficulty'
import type { BossId, FoeId } from '../../src/features/game/rules/foes'
import { elanOf, PAST, RECOVERS, RISES_AGAIN } from '../../src/features/game/rules/juggle'
import { INKS } from '../../src/features/game/rules/pool'
import type { RealmId } from '../../src/features/game/rules/realms'
import { addShot, bounds, COMPANY, hurtFoe, hurtPlayer, ledgeUnder, PETALS, wide } from '../../src/features/game/sim/combat'
import { addFoe, ASTRAY } from '../../src/features/game/sim/foes'
import { JUMP, PRIMARY, SECONDARY, SLASH, UP, type Foe, type Run, type Status, type World } from '../../src/features/game/sim/types'
import { createWorld, startRun, step } from '../../src/features/game/sim/world'

const wait = (w: World, ticks: number, held = 0) => {
  for (let i = 0; i < ticks; i++) step(w, held)
}
/** One enemy right in front of the player, with more health than anyone can take. */
const against = (id: FoeId | BossId = 'brute', { blade = 'enten', difficulty = 'steady', realms = [], techniques = [] }: { blade?: Blade; difficulty?: Difficulty; realms?: RealmId[]; techniques?: Run['techniques'] } = {}) => {
  const run = Object.assign(startRun(blade, 7, false, difficulty), { realms, techniques })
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
  it('reaches as far ahead as the last slash of a combo', () => {
    const farthest = (keys: (t: number) => number) => {
      let best = 0
      for (let away = 60; away < 260; away += 4) {
        const { w, foe } = against()
        Object.assign(foe, { x: w.player.x + away, hp: 9999, maxHp: 9999 })
        w.player.face = 1
        const from = foe.hp
        for (let t = 0; t < 16; t++) step(w, keys(t))
        if (foe.hp < from) best = away
      }
      return best
    }
    const plain = farthest((t) => (t < 2 ? SLASH : 0))
    expect(farthest((t) => (t < 2 ? SLASH | UP : 0))).toBeGreaterThanOrEqual(plain)
  })

  it('lifts them less with the last slash of a combo, so that they stay within reach', () => {
    const lifted = (last: boolean) => {
      const { w, foe } = against()
      Object.assign(foe, { state: 'aloft', y: 90, juggled: 0, vy: 0 })
      hurtFoe(w, foe, { damage: 5, slash: true, last })
      return foe.vy
    }
    expect(lifted(true)).toBeGreaterThan(0)
    expect(lifted(true)).toBeLessThan(lifted(false))
  })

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

  it('throws them up once every second and a half, and takes the player up after them in between', () => {
    const { w, foe } = against()
    throwUp(w)
    expect(foe.state).toBe('aloft')
    wait(w, 8)
    step(w, UP | SLASH)
    wait(w, 6, UP)
    expect(w.player.y).toBeGreaterThan(40)
    expect(foe.juggled).toBeGreaterThan(0)
    // Someone else on the ground stays there until it is ready again
    const other = against()
    other.w.player.rising = RISES_AGAIN
    throwUp(other.w)
    expect(other.foe.state).not.toBe('aloft')
    wait(other.w, RISES_AGAIN)
    throwUp(other.w)
    expect(other.foe.state).toBe('aloft')
  })

  it('keeps them up for six to ten blows, and then they get up and go right on, neither hurt nor stunned by the fall', () => {
    const { w, foe } = against()
    throwUp(w)
    const blows = juggle(w, foe)
    expect(blows).toBeGreaterThanOrEqual(6)
    expect(blows).toBeLessThanOrEqual(10)
    expect([foe.state, foe.y, foe.status.stunned]).toEqual(['land', 0, 0])
    w.player.rising = 0
    // Only being thrown up is off the table
    const before = foe.hp
    hurtFoe(w, foe, { damage: 10, slash: true, launch: true })
    expect(foe.hp).toBeLessThan(before)
    expect(foe.state).toBe('land')
    foe.x = w.player.x + 90
    wait(w, RECOVERS + 6)
    expect(['walk', 'windup']).toContain(foe.state)
    expect(foe.rest).toBe(0)
  })

  it('makes the player stronger, up to 27%, and lets one charge gather faster', () => {
    const { w, foe } = against()
    const other = addFoe(w, 'brute', w.player.x - 300)
    Object.assign(other, { state: 'walk', rest: 1e6, hp: 1e6, maxHp: 1e6 })
    const takes = () => {
      const before = other.hp
      hurtFoe(w, other, { damage: 1000, quiet: true })
      return before - other.hp
    }
    const plain = takes()
    Object.assign(foe, { state: 'aloft', y: 90, juggled: 0 })
    w.combo = 0
    for (let i = 0; i < 4; i++) hurtFoe(w, foe, { damage: 1, slash: true })
    expect(w.combo).toBe(6)
    expect(takes() / plain).toBeCloseTo(1 + elanOf(4), 2)
    expect(elanOf(50)).toBeCloseTo(0.27)
    expect(w.player.quick).toBe('ready')
    const gathers = () => {
      while (w.player.state !== 'charge') step(w, SLASH)
      const before = w.player.charge
      wait(w, 10, SLASH)
      return w.player.charge - before
    }
    expect(gathers()).toBe(30)
    wait(w, 40)
    expect(w.player.quick).toBe('used')
    expect(gathers()).toBe(10)
    w.player.elanT = 1
    step(w, SLASH)
    expect(w.player.elan).toBe(0)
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
    const drawing = () => (w.player.state as string) === 'draw'
    // Until it is over
    let snapped = false
    for (let i = 0; i < 80 && (i < 2 || drawing()); i++) {
      step(w, 0)
      snapped ||= w.events.some((event) => event.type === 'burst' && event.kind === 'snap')
    }
    return { w, went: w.player.x - from, snapped }
  }
  const stand = (...away: number[]) => (w: World, at: number) => {
    for (const x of away) Object.assign(addFoe(w, 'brute', at + x), { state: 'walk', rest: 1e6, hp: 1e6, maxHp: 1e6 })
  }

  it.each(['tobimune', 'kumeyuri', 'enten', 'kuregumo', 'magatsumi'] as const)('%s stops just past the last enemy on the way, or goes all the way', (blade) => {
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

  it.each(['enten', 'tobimune', 'magatsumi', 'koyoi'] as const)('%s goes straight for whoever is in the air, wherever that is, and for nobody on the ground', (blade) => {
    let low!: Foe
    let high!: Foe
    const { w } = charged(blade, 1, (world, at) => {
      ;[low, high] = [addFoe(world, 'brute', at - 120), addFoe(world, 'brute', at - 190)]
      Object.assign(low, { state: 'walk', rest: 1e6, hp: 1e6, maxHp: 1e6 })
      Object.assign(high, { state: 'aloft', y: 170, vy: 6, hp: 1e6, maxHp: 1e6 })
    })
    expect(high.hp).toBeLessThan(1e6)
    expect(high.juggled).toBeGreaterThan(0)
    expect(w.player.y).toBeGreaterThan(20)
    expect(w.player.lock).toBe(high.key)
    // Nobody in the air: straight ahead, though someone stands right behind
    const flat = charged(blade, 1, (world, at) => void Object.assign(addFoe(world, 'brute', at - 100), { state: 'walk', rest: 1e6 }))
    expect(flat.w.player.lock).toBeNull()
    expect(flat.went).toBeGreaterThan(90)
  })

  it('throws those in the air higher than a slash does', () => {
    const lifts = (drawn: boolean) => {
      const { w, foe } = against()
      Object.assign(foe, { state: 'aloft', y: 60, juggled: 1 })
      hurtFoe(w, foe, { damage: 1, slash: true, drawn })
      return foe.vy
    }
    expect(lifts(true)).toBeGreaterThan(lifts(false) * 1.4)
  })

  it('has Palebloom dash half as far as Emberwing, or up to the first enemy, before its cuts', () => {
    const { far } = chargeOf('koyoi', 0)
    expect(far).toBe(chargeOf('tobimune', 0).far / 2)
    const { w, went } = charged('koyoi', 1, stand(180, 260))
    const [first, second] = w.foes as [Foe, Foe]
    expect(went).toBeGreaterThan(90)
    expect(w.player.x).toBeLessThan(first.x)
    expect(first.hp).toBeLessThan(1e6)
    expect(second.x).toBeGreaterThan(w.player.x)
    expect(FLURRY.cuts).toBe(5)
  })

  it('breaks ordinary arrows from 75% on, but not those of bosses and rare enemies', () => {
    const arrow = (grand: boolean) => (w: World, at: number) => addShot(w, { kind: 'arrow', mine: false, x: at + 150, y: 50, w: 12, h: 8, damage: 1, vx: 0, ...(grand && { grand: true }) })
    const breaks = (share: number, grand = false) => charged('tobimune', share, arrow(grand)).snapped
    expect(breaks(0.8)).toBe(true)
    expect(breaks(0.6)).toBe(false)
    expect(breaks(1, true)).toBe(false)
  })
})

describe('enemies on a ledge', () => {
  const perched = (id: FoeId) => {
    const it = against(id)
    const { w } = it
    const { left } = bounds(w)
    const ledge = { x: 700, y: 120, w: 130 }
    w.plan.stretches[w.stretch]!.ledges.splice(0, 9, ledge as never)
    w.foes = []
    const foe = Object.assign(addFoe(w, id, left + ledge.x, [], ledge.y), { state: 'walk', rest: 0, hp: 1e6, maxHp: 1e6 })
    Object.assign(w.player, { x: left + 700, y: 0 })
    return { ...it, foe }
  }
  it('come down and go on attacking once they have vanished from it', () => {
    const { run, w, foe } = perched('mage')
    let blinked = false
    let still = 0
    const attacks = new Set<string>()
    for (let i = 0; i < 1500; i++) {
      run.hp = w.stats.maxHp
      step(w, 0)
      blinked ||= w.events.some(({ type }) => type === 'blink')
      const floats = foe.y > 0 && foe.vy === 0 && ledgeUnder(w, foe.x, foe.y) !== foe.y
      still = floats ? still + 1 : 0
      expect(still).toBeLessThan(3)
      if (blinked && foe.state === 'strike') attacks.add(foe.moves[foe.move]!.kind)
    }
    expect(blinked).toBe(true)
    expect([...attacks].some((kind) => kind !== 'blink')).toBe(true)
  })
})

describe('blinded enemies', () => {
  it('go on attacking, but at nothing, and hurt no other enemy', () => {
    const { w, foe } = against('blade')
    const friend = addFoe(w, 'brute', foe.x + 40)
    Object.assign(friend, { state: 'walk', rest: 1e6, hp: 1e6, maxHp: 1e6 })
    foe.rest = 0
    const [ways, strikes] = [new Set<number>(), { n: 0 }]
    for (let i = 0; i < 1500; i++) {
      foe.status.blinded = 60
      foe.x = w.player.x + 300
      friend.x = foe.x + 40
      step(w, 0)
      if (foe.state === 'strike' && foe.t === 1) {
        strikes.n++
        ways.add(foe.face)
      }
    }
    expect(strikes.n).toBeGreaterThan(3)
    expect([...ways].sort()).toEqual([-1, 1])
    expect(friend.hp).toBe(1e6)
  })

  it('leaves bosses a rough idea: they go on with their patterns, but miss more often', () => {
    const tries = (blinded: boolean) => {
      const { run, w } = against('blade')
      w.foes = []
      const boss = addFoe(w, 'reed', w.player.x + 260, [], null)
      Object.assign(boss, { state: 'walk', rest: 0, hp: 1e6, maxHp: 1e6 })
      const seen = { hits: 0, toward: 0, strikes: 0, off: [] as number[] }
      for (let i = 0; i < 9000; i++) {
        if (blinded) boss.status.blinded = 60
        run.hp = w.stats.maxHp
        w.player.safe = 0
        step(w, 0)
        if (run.hp < w.stats.maxHp) seen.hits++
        if (blinded) seen.off.push(Math.abs(boss.astray))
        if (boss.state === 'windup' && boss.t === 1) {
          seen.strikes++
          if (boss.face === Math.sign(w.player.x - boss.x)) seen.toward++
        }
      }
      return seen
    }
    const [sees, blind] = [tries(false), tries(true)]
    expect(blind.strikes).toBeGreaterThan(20)
    expect(blind.hits).toBeGreaterThan(0)
    expect(blind.hits / blind.strikes).toBeLessThan((sees.hits / sees.strikes) * 0.85)
    // Better than by chance
    expect(blind.toward / blind.strikes).toBeGreaterThan(0.6)
    expect(Math.min(...blind.off)).toBeGreaterThanOrEqual(ASTRAY.least)
    expect(Math.max(...blind.off)).toBeLessThanOrEqual(ASTRAY.most)
  })

  it('can still hit the player who stands in the way', () => {
    const { run, w, foe } = against('blade')
    foe.rest = 0
    const full = run.hp
    for (let i = 0; i < 1500 && run.hp === full; i++) {
      foe.status.blinded = 60
      foe.x = w.player.x + 50
      step(w, 0)
    }
    expect(run.hp).toBeLessThan(full)
  })
})

describe('Palebloom’s petals and lilies', () => {
  const set = (count: number) => {
    const it = against('brute', { blade: 'koyoi', realms: ['koyoi-0'] })
    Object.assign(it.foe, { petals: count, petalsT: PETALS.lasts })
    return it
  }
  /** The first technique, with others besides the one ahead. */
  const sent = (techniques: Run['techniques'] = [], before: (w: World, foe: Foe) => void = () => {}) => {
    const it = against('brute', { blade: 'koyoi', realms: ['koyoi-0'], techniques })
    before(it.w, it.foe)
    step(it.w, PRIMARY)
    wait(it.w, 80)
    return it
  }
  const other = (w: World, x: number, hp: number, maxHp = hp) => Object.assign(addFoe(w, 'brute', x), { state: 'walk', rest: 1e6, hp, maxHp })
  it.each([[], ['echo']] as Run['techniques'][])('sends petals at whoever has the least health, not the smallest share of it (%s)', (...techniques) => {
    let weak: Foe | null = null
    // Behind the player, with less health but a larger share of it
    const { foe } = sent(techniques, (w, foe) => {
      Object.assign(foe, { hp: 2e5, maxHp: 2e6 })
      weak = other(w, w.player.x - 200, 1e5)
    })
    expect([foe.petals, weak!.petals]).toEqual([0, techniques.length ? 7 : 5])
  })
  it('has them stick in whoever is in the way', () => {
    let weak: Foe | null = null
    const { foe } = sent(['echo'], (w, foe) => (weak = other(w, foe.x + 200, 1e5)))
    expect([foe.petals, weak!.petals]).toEqual([7, 0])
  })
  it('lets them add up without a limit, and Echo with them', () => {
    const { foe } = sent([], (_, foe) => Object.assign(foe, { petals: 30, petalsT: PETALS.lasts }))
    expect(foe.petals).toBe(35)
    // 40% of five
    expect(sent(['echo']).foe.petals).toBe(7)
  })
  it('passes on every one of a large stack', () => {
    const { w, foe } = set(40)
    const next = other(w, foe.x + 300, 1e6)
    foe.hp = 1
    hurtFoe(w, foe, { damage: 5, slash: true })
    wait(w, 120)
    expect(next.petals).toBe(40)
  })
  it('bursts harder in whoever is alone', () => {
    const burst = (near: number | null) => {
      const { w, foe } = set(10)
      if (near !== null) other(w, foe.x + near, 2e6)
      foe.fuse = 1
      const { hp } = foe
      step(w, 0)
      return hp - foe.hp
    }
    expect(burst(90)).toBeGreaterThan(0)
    expect(burst(null) / burst(90)).toBeCloseTo(COMPANY.alone, 1)
    expect(burst(400)).toBe(burst(null))
  })
  it('sticks them in the enemy ahead until something sets them off', () => {
    const { w, foe } = sent()
    expect(foe.petals).toBe(5)
    // Plain slashes leave them there
    hurtFoe(w, foe, { damage: 1, slash: true })
    wait(w, 20)
    expect(foe.petals).toBe(5)
  })
  it.each([
    ['a charged attack', (w: World, foe: Foe) => hurtFoe(w, foe, { damage: 1, slash: true, drawn: true })],
    ['the second technique', (w: World, foe: Foe) => hurtFoe(Object.assign(w, { from: 1 }), foe, { damage: 1, quiet: true })],
    ['the special', (w: World, foe: Foe) => hurtFoe(Object.assign(w, { from: 2 }), foe, { damage: 1 })],
    ['a parry', (w: World, foe: Foe) => {
      Object.assign(w.player, { state: 'block', step: 1, t: 1 })
      hurtPlayer(w, 5, foe.x, foe)
    }],
  ] as const)('bursts them with %s', (_, set_off) => {
    const { w, foe } = set(5)
    set_off(w, foe)
    const before = foe.hp
    wait(w, 12)
    expect(foe.petals).toBe(0)
    expect(foe.hp).toBeLessThan(before - 40)
  })
  it('bursts them a moment after they are thrown up, which keeps them there', () => {
    const { w, foe } = set(5)
    hurtFoe(w, foe, { damage: 1, slash: true, launch: true })
    wait(w, 12)
    expect(foe.petals).toBe(5)
    wait(w, PETALS.up)
    expect(foe.petals).toBe(0)
    expect(foe.juggled).toBe(1)
  })
  it('lets Black Lily and Golden Grove start each other, both at half strength, with neither coming back sooner', () => {
    for (const button of [PRIMARY, SECONDARY]) {
      const { w } = against('brute', { blade: 'koyoi', realms: ['koyoi-0-b', 'koyoi-1-b'] })
      step(w, button)
      wait(w, 20)
      expect(w.player.imbue).toBeGreaterThan(850)
      expect(w.player.pollen).toBe(w.player.imbue)
      wait(w, 500)
      const [first, second] = w.player.cooldowns
      expect(first).toBeGreaterThan(500)
      expect(second).toBeGreaterThan(500)
    }
    const alone = against('brute', { blade: 'koyoi', realms: ['koyoi-0-b'] })
    step(alone.w, PRIMARY)
    wait(alone.w, 20)
    expect(alone.w.player.imbue).toBeGreaterThan(560)
    // No hit stops it
    hurtPlayer(alone.w, 5, alone.foe.x, alone.foe)
    expect(alone.w.player.state).not.toBe('hurt')
  })
})

describe('Emberwing’s fire in the sword', () => {
  const burns = (realms: RealmId[]) => {
    const { w, foe } = against('brute', { blade: 'tobimune', realms })
    w.player.flames = 200
    foe.x = w.player.x + 3000
    hurtFoe(w, foe, { damage: 1, slash: true })
    return foe
  }
  it('burns hotter once Awakened, and black fire weakens instead', () => {
    const [plain, awake, black] = [burns([]), burns(['tobimune-2']), burns(['tobimune-2-b'])]
    expect(plain.status.burning).toBeGreaterThan(0)
    expect(awake.heat).toBeGreaterThan(plain.heat)
    expect([black.status.burning, black.status.charred > 0]).toEqual([0, true])
  })
})

it('makes Thornswarm’s slashes harder with every evolution', () => {
  for (const evo of [1, 2, 3] as const) expect(INKS[evo]).toBeGreaterThan(INKS[evo - 1]!)
})
