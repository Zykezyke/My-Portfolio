import { describe, expect, it } from 'vitest'
import type { BossId, FoeId } from '../../src/features/game/rules/foes'
import { bosses, RIFT, RIFT_SHARE, RIFT_WINDS } from '../../src/features/game/rules/foes'
import { ECLOSION, POOL_FLOOR } from '../../src/features/game/rules/pool'
import type { RealmId } from '../../src/features/game/rules/realms'
import { SHEATHING } from '../../src/features/game/rules/sheathing'
import { addShot, cleave, hurtFoe, hurtPlayer, PETALS } from '../../src/features/game/sim/combat'
import { addFoe } from '../../src/features/game/sim/foes'
import { DOWN, JUMP, RIGHT, SPECIAL, type Foe, type World } from '../../src/features/game/sim/types'
import { createWorld, startRun, step } from '../../src/features/game/sim/world'

const wait = (w: World, ticks: number, held = 0) => {
  for (let i = 0; i < ticks; i++) step(w, held)
}
const sturdy = { state: 'walk', rest: 1e6, hp: 1e6, maxHp: 1e6 } as const
/** Thornswarm with this much life, at this stage, against one enemy with more health than anyone can take. */
const grown = (pool = 200_000, evo: 0 | 1 | 2 | 3 = 3, { id = 'brute', realms = [], techniques = [] }: { id?: FoeId | BossId; realms?: RealmId[]; techniques?: ReturnType<typeof startRun>['techniques'] } = {}) => {
  const run = Object.assign(startRun('magatsumi', 7), { pool, evo, realms, techniques, open: true })
  const w = createWorld(run)
  wait(w, 1)
  Object.assign(w, { wave: 0, foes: [], phase: 'fight' })
  const foe = addFoe(w, id, w.player.x + 70)
  Object.assign(foe, sturdy)
  return { run, w, foe }
}

describe('the garden from 50,000 life on', () => {
  it('drinks more from the living with every stage, and most from a boss', () => {
    const drunk = (evo: 0 | 1 | 2, id: FoeId | BossId = 'brute') => {
      const { run, w } = grown(60_000, evo, { id })
      // Without what it costs
      const alone = grown(60_000, evo, { id })
      alone.foe.x += 5000
      wait(w, 60)
      wait(alone.w, 60)
      return run.pool - alone.run.pool
    }
    expect(drunk(1)).toBeGreaterThan(drunk(0) * 3)
    expect(drunk(2)).toBeGreaterThan(drunk(1) * 2)
    expect(drunk(1, 'reed')).toBeGreaterThan(drunk(1) * 2)
  })

  it('never makes anyone drunk with Last One Standing, only slow and easier to hurt', () => {
    const { w, foe } = grown(120_000, 2, { realms: ['magatsumi-2-b'] })
    wait(w, 40)
    expect(foe.status).toMatchObject({ drunk: 0 })
    expect(foe.status.slowed).toBeGreaterThan(0)
    expect(foe.status.cracked).toBeGreaterThan(0)
  })
})

describe('Black Eclosion', () => {
  it('cuts everyone on the map for 50,000 life, and nobody moves until the sword is put away and it does', () => {
    const { run, w, foe } = grown()
    const far = addFoe(w, 'brute', w.player.x + 3000)
    Object.assign(far, sturdy)
    step(w, SPECIAL)
    expect(run.pool).toBe(200_000 - ECLOSION.costs)
    const kinds = () => w.events.flatMap((e) => (e.type === 'burst' ? [e.kind] : []))
    const seen: [number, string][] = []
    const stood = foe.x
    for (let t = 2; t < ECLOSION.lands; t++) {
      step(w, 0)
      for (const kind of kinds()) if (kind === 'slash' || kind === 'sever') seen.push([t, kind])
    }
    // The cut shows, and nothing comes of it yet
    expect(seen).toEqual([[ECLOSION.cuts + 1, 'slash']])
    expect(far.hp).toBe(1e6)
    expect(foe.x).toBe(stood)
    // The moment stands still as it lands
    wait(w, 60)
    for (const one of [foe, far]) expect(1e6 - one.hp).toBeGreaterThan(ECLOSION.damage * 0.9)
  })

  it('needs the life, and goes below what is otherwise never lost', () => {
    const poor = grown(49_000)
    wait(poor.w, 3, SPECIAL)
    expect(poor.w.player.state).not.toBe('sever')
    const { run, w } = grown(POOL_FLOOR)
    step(w, SPECIAL)
    expect(w.player.state).toBe('sever')
    expect(run.pool).toBe(POOL_FLOOR - ECLOSION.costs)
  })

  it('takes 75 seconds to come back, whatever cards are held', () => {
    for (const techniques of [[], ['echo', 'second-step', 'overflow', 'encore']] as const) {
      const { run, w } = grown(200_000, 3, { techniques: [...techniques] })
      step(w, SPECIAL)
      expect(run.sever).toBeGreaterThanOrEqual(ECLOSION.rests - 1)
      const before = run.sever
      wait(w, 600)
      // Stood still for a moment as it landed, and never faster than time
      expect(before - run.sever).toBeLessThanOrEqual(600)
    }
  })

  it('is only there in the final form', () => {
    const { w } = grown(120_000, 2)
    step(w, SPECIAL)
    expect(w.player.state).not.toBe('sever')
  })
})

describe('The Peerless One’s cut', () => {
  const met = () => {
    const run = startRun('enten', 7)
    const w = createWorld(run)
    wait(w, 1)
    Object.assign(w, { wave: 0, foes: [], phase: 'fight' })
    const foe = addFoe(w, 'shadow', w.player.x + 300)
    Object.assign(foe, sturdy)
    return { run, w, foe }
  }
  it('takes nearly all the health that is left if he wasn’t hurt while he counted down, through anything, and never the last of it', () => {
    const { run, w, foe } = met()
    run.hp = w.stats.maxHp
    foe.braced = foe.hp
    Object.assign(w.player, { guard: 100, safe: 100, mask: 100 })
    cleave(w, foe)
    expect(run.hp).toBeCloseTo(Math.max(1, w.stats.maxHp * (1 - RIFT_SHARE.most)), 5)
    for (let i = 0; i < 5; i++) cleave(w, foe)
    expect(run.hp).toBe(1)
    expect(w.player.state).not.toBe('dead')
  })

  it('takes less the more he was hurt while he counted down, but never less than a quarter', () => {
    const left = (lost: number) => {
      const { run, w, foe } = met()
      run.hp = w.stats.maxHp
      Object.assign(foe, { braced: 1e6, hp: 1e6 * (1 - lost) })
      cleave(w, foe)
      return run.hp / w.stats.maxHp
    }
    expect(left(RIFT_SHARE.asks / 2)).toBeCloseTo(1 - (RIFT_SHARE.most + RIFT_SHARE.least) / 2, 5)
    expect(left(0.25)).toBeCloseTo(0.75, 5)
    expect(left(0.9)).toBeCloseTo(0.75, 5)
  })

  it('starts to count all over once what protected him is broken, and he is stunned', () => {
    const { w, foe } = met()
    Object.assign(foe, { phase: 2, moves: bosses.shadow.phases[2]!.moves, state: 'walk', hp: 5e5, doom: 100, braced: 9e5 })
    const last = addFoe(w, 'thorn', foe.x + 200, [], null, foe.key)
    hurtFoe(w, last, { damage: 1e7, exact: true })
    expect(foe.status.stunned).toBeGreaterThan(0)
    expect(foe).toMatchObject({ doom: RIFT.every, braced: foe.hp })
  })

  it('ends his last rise, and then takes half of the health that is left', () => {
    const { run, w, foe } = met()
    Object.assign(foe, { phase: 2, moves: bosses.shadow.phases[2]!.moves, state: 'rise', t: 0, doom: 0 })
    run.hp = w.stats.maxHp * 0.8
    // He goes from one into the other, and the player can't move for any of it
    const { x } = w.player
    for (let i = 0; i < 400 && foe.state === 'rise'; i++) step(w, RIGHT)
    expect(foe).toMatchObject({ state: 'windup', opening: true, hp: foe.maxHp })
    expect(foe.moves[foe.move]!.kind).toBe('rift')
    expect(w.player.x).toBe(x)
    w.player.safe = 9999
    let { hp } = run
    for (let i = 0; i < 400 && foe.opening; i++) {
      hp = run.hp
      step(w, 0)
    }
    expect(run.hp / hp).toBeCloseTo(0.5, 1)
    expect(foe.opening).toBe(false)
    expect(foe.doom).toBeGreaterThan(RIFT.every - 10)
  })

  it('only lands once his sword is put away, and nobody else moves until then', () => {
    const { run, w, foe } = met()
    const rift = bosses.shadow.phases[2]!.moves.findIndex(({ kind }) => kind === 'rift')
    Object.assign(foe, { moves: bosses.shadow.phases[2]!.moves, phase: 2, state: 'walk', doom: 1, braced: foe.hp })
    step(w, 0)
    expect(foe).toMatchObject({ state: 'windup', move: rift })
    let slashed = 0
    for (let t = 1; !slashed && t < 200; t++) {
      step(w, 0)
      if (w.events.some((e) => e.type === 'burst' && e.kind === 'slash')) slashed = t
    }
    expect(slashed).toBe(RIFT_WINDS - 1)
    const [hp, x] = [run.hp, w.player.x]
    // The player can't use the time
    wait(w, SHEATHING.lands - 2, RIGHT)
    expect(run.hp).toBe(hp)
    expect(w.player.x).toBe(x)
    wait(w, 6)
    expect(run.hp).toBeLessThan(hp * 0.1)
    expect(foe.doom).toBeGreaterThan(RIFT.every - 10)
  })

  it('comes 40 seconds after the last, and he takes half as much while he pauses for it', () => {
    expect(Math.round((RIFT.every + RIFT_WINDS) / 60)).toBe(40)
    const { w, foe } = met()
    const rift = bosses.shadow.phases[2]!.moves.findIndex(({ kind }) => kind === 'rift')
    foe.moves = bosses.shadow.phases[2]!.moves
    const taken = (state: Foe['state'], change: Partial<Foe> = {}) => {
      Object.assign(foe, { hp: 1e6, doom: 0, state, move: rift }, change)
      hurtFoe(w, foe, { damage: 100, quiet: true })
      return 1e6 - foe.hp
    }
    const usual = taken('walk')
    for (const half of [taken('walk', { doom: RIFT.calm }), taken('windup'), taken('strike'), taken('recover')]) expect(half / usual).toBeCloseTo(0.5, 1)
    expect(taken('walk', { doom: RIFT.calm + 1 })).toBe(usual)
  })

  it.each([['standing', 0, true], ['crouching', DOWN, false], ['jumping', JUMP, false]] as const)('sends out slashes that meet whoever is %s: %s, %s', (_, held, hurts) => {
    const { run, w, foe } = met()
    foe.x += 3000
    const p = w.player
    p.safe = 0
    addShot(w, { kind: 'shear', mine: false, x: p.x + 150, y: p.y + 67, vx: -12, vy: 0, w: 34, h: 16, damage: 10, wait: 0, life: 60, pierce: true })
    const full = run.hp
    wait(w, 40, held)
    expect(run.hp < full).toBe(hurts)
  })
})

describe('Palebloom’s flowers', () => {
  const met = (realms: RealmId[] = []) => {
    const run = Object.assign(startRun('koyoi', 7), { realms })
    const w = createWorld(run)
    wait(w, 1)
    Object.assign(w, { wave: 0, foes: [], phase: 'fight' })
    const foe = addFoe(w, 'brute', w.player.x + 70)
    Object.assign(foe, sturdy)
    return { run, w, foe }
  }
  it('pass on to someone else what was more than enough', () => {
    const { w, foe } = met(['koyoi-0'])
    const next = addFoe(w, 'brute', foe.x + 300)
    Object.assign(next, sturdy)
    Object.assign(foe, { hp: 5, maxHp: 100, petals: 5, petalsT: PETALS.lasts, fuse: 1 })
    wait(w, 80)
    expect(foe.hp).toBeLessThanOrEqual(0)
    expect(next.petals).toBeGreaterThanOrEqual(3)
  })
  it('make whoever wears them hit 25% weaker', () => {
    const lost = (petals: number) => {
      const { run, w, foe } = met()
      foe.petals = petals
      w.player.safe = 0
      const before = run.hp
      hurtPlayer(w, 40, foe.x, foe)
      return before - run.hp
    }
    expect(lost(1) / lost(0)).toBeCloseTo(0.75, 1)
  })
})
