import { describe, expect, it } from 'vitest'
import { bladeNames, type Blade } from '../../src/content/sections'
import { deriveStats, HAND, MAX_TECHNIQUES, noStats, offerCards, REROLLS, statIds, techniqueCardIds, type Owned } from '../../src/features/game/rules/cards'
import { difficultyIds, RIVALRY, type Difficulty } from '../../src/features/game/rules/difficulty'
import { BOTH_WAYS, CARD_CAP, clonesAt, FIELD, gaugeOf, reachAt, regenAt, SKILL_CAP, SKILL_EVERY, skillsAt, SLASH_CAP, slashGrowth, slashLevel, strikesAt } from '../../src/features/game/rules/growth'
import { bosses } from '../../src/features/game/rules/foes'
import { bossFor, exitOf, levelKind, musicFor, planLevel } from '../../src/features/game/rules/levels'
import { realmCard, realmsLeft, realmsOf, type RealmId } from '../../src/features/game/rules/realms'
import { parseRun } from '../../src/features/game/saves'
import { addFoe, CRAWLS } from '../../src/features/game/sim/foes'
import { absorb, addShot, afflict, chill, CONDUCTS, CRACKS, DRENCHED, hurtFoe, hurtPlayer, parryLasts, restOf, zap, ZAPS } from '../../src/features/game/sim/combat'
import { DASH, DOWN, JUMP, LEFT, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, UP, type World } from '../../src/features/game/sim/types'
import { copiesOf, createWorld, needsRoom, nextLevel, offer, reroll, startRun, step, takeCard } from '../../src/features/game/sim/world'
import { crawl, spread } from '../../src/features/game/sim/ground'
import { chargeOf, FLURRY, chargeText, FLASH_FROM, REND } from '../../src/features/game/rules/charge'
import { PARRY as TIMING, POISE } from '../../src/features/game/rules/parry'
import { gardenReach, NIGHT, STREWN, WREATH } from '../../src/features/game/sim/abilities'
import { BORROWS, QUILLS } from '../../src/features/game/sim/passives'
import { gathersBy, slashes } from '../../src/features/game/sim/player'
import { castFile, wreathFile } from '../../src/features/game/sounds'
import { GROWN, grownHealth, grownSkills, poolShield, poolStrength, costs, focusOn, MENDS, gardens, mendsAt, PER_HEALTH, PER_SECOND, POOL_CAP, POOL_FLOOR, POOL_START } from '../../src/features/game/rules/pool'
import { kits } from '../../src/features/game/rules/blades'
import { waned } from '../../src/features/game/rules/wanes'
import { botInput } from '../support/bot'

const blades = Object.keys(bladeNames) as Blade[]
const wait = (w: World, ticks: number, held = 0) => {
  for (let i = 0; i < ticks; i++) step(w, held)
}
/** Gives a run its techniques at a level. */
const trained = (run: ReturnType<typeof startRun>, level: number) => Object.assign(run, { grade: 1 + (level - 1) * SKILL_EVERY, skills: [level, level, level] })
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
  it('sizes The Peerless One to the blade on Steady and above, but not on Calm', () => {
    const his = (blade: Blade, difficulty: Difficulty) => {
      const w = createWorld(Object.assign(startRun(blade, 7, false, difficulty), { level: 25 }))
      return addFoe(w, 'shadow', 0)
    }
    for (const difficulty of difficultyIds) {
      const more = (blade: Blade) => RIVALRY[difficulty]?.[blade] ?? 1
      for (const blade of Object.keys(bladeNames) as Blade[]) {
        expect(his(blade, difficulty).maxHp / his('enten', difficulty).maxHp).toBeCloseTo(more(blade) / more('enten'), 2)
        expect(his(blade, difficulty).strength / his('enten', difficulty).strength).toBeCloseTo(more(blade) / more('enten'), 2)
      }
    }
    expect(Object.keys(RIVALRY)).toEqual(['steady', 'fierce', 'peerless'])
  })

  it('puts a boss every 10, and starts counting again after The Peerless One', () => {
    const upTo = Array.from({ length: 160 }, (_, i) => i + 1)
    expect(upTo.filter((l) => levelKind(l) === 'special')).toEqual([25, 75, 100, 125])
    expect(upTo.filter((l) => levelKind(l) === 'boss')).toEqual([10, 20, 35, 45, 55, 65, 85, 95, 110, 120, 135, 145, 155])
    // The one before him is an empty field
    expect(upTo.filter((l) => levelKind(l) === 'meadow')).toEqual([24, 74, 99, 124])
    for (const level of [25, 75, 100]) expect(bossFor(level)).toBe('shadow')
  })

  it('meets every boss before any comes back, each to music of its own', () => {
    const ordinary = [10, 20, 35, 45, 55, 65, 85]
    expect(new Set(ordinary.map(bossFor)).size).toBe(7)
    expect(bossFor(95)).toBe(bossFor(10))
    // The music of the levels in between changes after every boss, over four pieces
    expect(new Set([1, 11, 21, 26].map(musicFor)).size).toBe(4)
    expect(musicFor(9)).toBe(musicFor(1))
    expect(['shadow-loop', 'meadow-loop']).toEqual([25, 24].map(musicFor))
    expect(musicFor(10)).not.toBe(musicFor(9))
  })

  it('crowds the levels that lead up to a boss', () => {
    const many = (level: number) => {
      let count = 0
      for (let seed = 0; seed < 40; seed++) count += planLevel({ state: seed * 977 }, level).stretches.flatMap(({ waves }) => waves.flat()).length
      return count / 40
    }
    expect(many(9)).toBeGreaterThan(many(8) * 1.25)
    expect(many(34)).toBeGreaterThan(many(33) * 1.25)
    // The four before the field make up for it
    for (const level of [21, 22, 23]) expect(many(level)).toBeGreaterThan(many(18))
    expect(many(24)).toBe(0)
    expect(many(40)).toBeGreaterThan(many(3) * 1.8)
  })

  it('has bosses that can’t be hurt until their helpers are gone, or that rise again, and only one with both', () => {
    const ids = Object.keys(bosses) as (keyof typeof bosses)[]
    const rises = ids.filter((id) => bosses[id].phases.length > 1)
    const sealed = ids.filter((id) => bosses[id].phases.some(({ seals }) => seals.length))
    expect(rises).toEqual(['reed', 'mask', 'shadow'])
    expect(sealed.filter((id) => rises.includes(id))).toEqual(['shadow'])
    expect(bosses.shadow.phases).toHaveLength(3)
  })

  it('sends enemies in every wave of a normal level', () => {
    for (let level = 1; level < 130; level++) {
      const plan = planLevel({ state: level * 31 }, level)
      if (plan.boss || levelKind(level) === 'meadow') continue
      for (const wave of plan.stretches.flatMap(({ waves }) => waves)) expect(wave.length, `level ${level}`).toBeGreaterThan(0)
    }
  })
})

describe('archers', () => {
  it('are rare to begin with, and come more often later', () => {
    const share = (level: number) => {
      const all = Array.from({ length: 80 }, (_, seed) => planLevel({ state: seed * 977 }, level).stretches.flatMap(({ waves }) => waves)).flat()
      expect(Math.max(...all.map((wave) => wave.filter(({ id }) => id === 'bow').length))).toBeLessThanOrEqual(level < 9 ? 1 : 3)
      return all.flat().filter(({ id }) => id === 'bow').length / all.flat().length
    }
    expect(share(1)).toBe(0)
    for (const level of [2, 4, 6, 8]) expect(share(level), `level ${level}`).toBeLessThan(0.18)
    expect(share(18)).toBeGreaterThan(share(4))
  })
})

describe('cards', () => {
  it('gives less for each copy of a stat, and never passes its cap', () => {
    const at = (edge: number) => deriveStats({ ...noStats(), edge }).damage
    expect(at(1) - at(0)).toBeGreaterThan(at(2) - at(1))
    expect(at(1000)).toBeLessThanOrEqual(2.3)
    expect(deriveStats({ ...noStats(), guard: 1000, focus: 1000 })).toMatchObject({ taken: expect.closeTo(0.46), cooldown: expect.closeTo(0.58) })
  })

  const deal = (seed: number, owned: Partial<Owned>, afterBoss = false) => offerCards({ state: seed }, { blade: 'koyoi', techniques: [], realms: [], stacks: {}, latest: null, ...owned }, afterBoss)

  it('offers five different cards, and always the next copy of the ability taken last', () => {
    const techniques = techniqueCardIds.slice(0, 5)
    for (let seed = 0; seed < 200; seed++) {
      const cards = deal(seed, { techniques, latest: techniques[2]! }, seed % 2 === 0)
      expect(new Set(cards.map(({ id }) => id)).size).toBe(5)
      expect(cards[0]).toEqual({ type: 'technique', id: techniques[2] })
      // Once it can't grow any more, it doesn't come up again
      expect(deal(seed, { techniques, latest: techniques[2]!, stacks: { [techniques[2]!]: CARD_CAP } }).some(({ id }) => id === techniques[2])).toBe(false)
    }
  })

  it('deals no stat card until five different abilities are held, then both kinds', () => {
    for (let held = 0; held <= 5; held++) {
      const techniques = techniqueCardIds.slice(0, held)
      const types = Array.from({ length: 200 }, (_, seed) => deal(seed, { techniques }, seed % 2 === 0)).flat().map(({ type }) => type)
      expect(types.includes('stat')).toBe(held === 5)
      expect(types).toContain('technique')
    }
  })

  it('makes Nightrevel’s techniques hit a lone enemy harder, and its full charge leave everyone drunk', () => {
    const hit = (others: number) => {
      const { w, foe } = duel('kumeyuri')
      for (let i = 0; i < others; i++) addFoe(w, 'brute', foe.x + 20)
      for (const one of w.foes) Object.assign(one, { state: 'walk', rest: 9999, hp: 1e6, maxHp: 1e6 })
      wait(w, 60, PRIMARY)
      return 1e6 - foe.hp
    }
    expect(hit(0)).toBeGreaterThan(hit(1) * 1.2)
    const { w, foe } = duel('kumeyuri')
    Object.assign(foe, { hp: 1e6, maxHp: 1e6 })
    wait(w, 140, SLASH)
    wait(w, 12)
    expect(foe.status.drunk).toBeGreaterThan(0)
  })

  it('gives back 30% of what was done under Awakened Threefold Veil, and no more', () => {
    const { run, w, foe } = duel('enten', (it) => Object.assign(it, { realms: ['enten-2'] }))
    Object.assign(foe, { hp: 1e6, maxHp: 1e6 })
    w.player.gauge = 100
    wait(w, 40, SPECIAL)
    hurtFoe(w, foe, { damage: 1000 })
    const [before, done] = [foe.hp, run.damage - w.player.veil]
    foe.x += 3000
    wait(w, 720)
    expect(before - foe.hp).toBeCloseTo(done * 0.3, -1)
  })

  it('makes the garden cut a lone enemy harder than each of a crowd', () => {
    const cut = (count: number) => {
      const { w, foe } = duel('magatsumi', (run) => Object.assign(run, { pool: 20_000, open: true }))
      for (let i = 1; i < count; i++) addFoe(w, 'brute', foe.x)
      for (const one of w.foes) Object.assign(one, { x: w.player.x + 40, state: 'walk', rest: 9999, hp: 1e6, maxHp: 1e6 })
      wait(w, 60)
      return 1e6 - foe.hp
    }
    expect(cut(1)).toBeGreaterThan(cut(4))
  })

  it('deals each place again twice, never to a card that is already there', () => {
    const run = startRun('enten', 6)
    const hand = [...offer(run)]
    for (let at = 0; at < HAND; at++) {
      for (let i = 0; i < REROLLS; i++) expect(reroll(run, at)).toBe(true)
      expect(reroll(run, at)).toBe(false)
      expect(new Set(offer(run).map(({ id }) => id)).size).toBe(HAND)
    }
    expect(offer(run)).not.toEqual(hand)
    // Taking one clears the table for the next deal
    takeCard(run, offer(run)[0]!, 0)
    offer(run)
    expect(reroll(run, 0)).toBe(true)
  })

  it('stacks copies of an ability up to a cap, and needs no room for them', () => {
    const run = startRun('enten', 1)
    run.techniques = techniqueCardIds.slice(0, MAX_TECHNIQUES)
    const [first] = run.techniques
    expect(needsRoom(run, { type: 'technique', id: first! })).toBe(false)
    expect(needsRoom(run, { type: 'technique', id: techniqueCardIds[9]! })).toBe(true)
    for (let i = 0; i < 9; i++) takeCard(run, { type: 'technique', id: first! })
    expect(copiesOf(run, first!)).toBe(CARD_CAP)
    expect(run.techniques).toHaveLength(MAX_TECHNIQUES)
    expect(run.latest).toBe(first)
    // Given up, its copies go too
    takeCard(run, { type: 'technique', id: techniqueCardIds[9]! }, 0)
    expect([copiesOf(run, first!), copiesOf(run, techniqueCardIds[9]!)]).toEqual([0, 1])
  })

  it('never brings back a card that was dealt away, in any place of that hand', () => {
    for (let seed = 0; seed < 60; seed++) {
      const run = startRun('tobimune', seed)
      run.techniques = techniqueCardIds.slice(0, 3)
      run.latest = run.techniques[0]!
      const seen = [...offer(run)]
      for (let i = 0; i < REROLLS; i++)
        for (let at = 0; at < HAND; at++) {
          reroll(run, at)
          seen.push(offer(run)[at]!)
        }
      expect(new Set(seen.map(({ id }) => id)).size).toBe(HAND * (1 + REROLLS))
      // The next choice starts afresh
      takeCard(run, null)
      offer(run)
      expect(run.gone).toEqual([])
    }
  })

  it('offers True Realms often until all three techniques have one, and always something else besides', () => {
    const met = (techniques: Owned['techniques'], realms: Owned['realms'], afterBoss = false) => Array.from({ length: 2000 }, (_, seed) => deal(seed * 7919, { techniques, realms }, afterBoss))
    const share = (...owned: Parameters<typeof met>) => met(...owned).filter((cards) => cards.some(({ type }) => type === 'realm')).length / 2000
    const four = techniqueCardIds.slice(0, 4)
    for (const [techniques, realms] of [[[], []], [four, []], [four, ['koyoi-1']], [four, ['koyoi-1', 'koyoi-0-b']]] as [Owned['techniques'], Owned['realms']][]) {
      expect(share(techniques, realms)).toBeGreaterThan(0.6)
      // Never for certain, whatever is held
      expect(share(techniques, realms)).toBeLessThan(0.75)
      expect(share(techniques, realms, true)).toBeGreaterThan(share(techniques, realms))
    }
    expect(Math.max(...met(four, [], true).map((cards) => cards.filter(({ type }) => type === 'realm').length))).toBe(3)
  })

  it('gives the two True Realms of a technique different ways to play, each with two cards made for it', () => {
    for (const blade of blades) {
      const all = realmsOf(blade).map(realmCard)
      for (const slot of [0, 1, 2]) expect(all[slot * 2]!.path).not.toBe(all[slot * 2 + 1]!.path)
      for (const { pairs } of all) expect(new Set(pairs).size).toBe(2)
    }
    // Which then come up more often
    const share = (realms: Owned['realms']) => Array.from({ length: 2000 }, (_, seed) => deal(seed * 7919, { realms })).filter((cards) => cards.some(({ id }) => id === 'last-stand')).length
    expect(share(['koyoi-0-b'])).toBeGreaterThan(share([]) * 1.5)
  })

  it('has a True Realm ready 10% sooner for each card made for it', () => {
    const rests = (techniques: Owned['techniques']) => {
      const { w } = duel('koyoi', (run) => Object.assign(run, { realms: ['koyoi-0-b'], techniques }))
      step(w, PRIMARY)
      return w.player.cooldowns[0]
    }
    expect(rests(['last-stand']) / rests([])).toBeCloseTo(0.9, 2)
    expect(rests(['last-stand', 'iron-will']) / rests([])).toBeCloseTo(0.8, 2)
    expect(rests(['echo'])).toBe(rests([]))
  })

  it('gives each technique one True Realm at most, the first or its variant', () => {
    expect(blades.flatMap(realmsOf)).toHaveLength(36)
    expect(new Set(blades.flatMap(realmsOf).map((id) => realmCard(id).name)).size).toBe(36)
    expect(realmsLeft('enten', ['enten-1-b'])).toEqual(['enten-0', 'enten-0-b', 'enten-2', 'enten-2-b'])
    const all: ReturnType<typeof realmsOf> = ['koyoi-0', 'koyoi-1-b', 'koyoi-2']
    expect(realmsLeft('koyoi', all)).toEqual([])
    for (let seed = 0; seed < 300; seed++) expect(deal(seed, { techniques: techniqueCardIds.slice(0, 1), realms: all }, true).some(({ type }) => type === 'realm')).toBe(false)
  })

  it('keeps a True Realm outside the five technique slots', () => {
    const run = startRun('kuregumo', 1)
    run.techniques = techniqueCardIds.slice(0, MAX_TECHNIQUES)
    takeCard(run, { type: 'realm', id: 'kuregumo-0' })
    expect(run.techniques).toHaveLength(MAX_TECHNIQUES)
    expect(run.realms).toEqual(['kuregumo-0'])
    expect(createWorld(run).kit.abilities.map(({ realm }) => !!realm)).toEqual([true, false, false])
  })

  it('holds five techniques, then replaces or declines', () => {
    const run = startRun('enten', 1)
    run.techniques = techniqueCardIds.slice(0, MAX_TECHNIQUES)
    const card = { type: 'technique', id: techniqueCardIds[9]! } as const
    takeCard(run, card, 2)
    expect(run.techniques).toHaveLength(MAX_TECHNIQUES)
    expect(run.techniques[2]).toBe(card.id)
    const before = [...run.techniques]
    takeCard(run, null)
    expect(run.techniques).toEqual(before)
    nextLevel(run)
    expect(run.level).toBe(2)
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
    w.shots.push({ key: 999, kind: 'arrow', mine: false, x: w.player.x + 60, y: 45, vx: -8, vy: 0, w: 12, h: 8, gravity: 0, damage: 20, life: 50, wait: 0, pierce: false, from: null, struck: [] })
    wait(w, 8)
    expect(run.hp).toBe(w.stats.maxHp)
  })

  it.each(blades)('%s: all three techniques do something', (blade) => {
    for (const button of [PRIMARY, SECONDARY, SPECIAL]) {
      const { run, w, foe } = duel(blade, (r) => {
        r.gauge = 100
        r.hp = 50
      })
      const look = () => JSON.stringify([foe.hp, foe.status, blade !== 'magatsumi' && run.hp > 50, w.player.cloak > 0, w.player.guard > 0])
      const before = look()
      let changed = false
      for (let i = 0; i < 90 && !changed; i++) {
        step(w, i < 3 ? button : 0)
        changed = look() !== before
      }
      expect(changed, `button ${button}`).toBe(true)
      expect(button === SPECIAL ? (blade === 'magatsumi' ? run.open : w.player.gauge < 100) : w.player.cooldowns[button === PRIMARY ? 0 : 1] > 0).toBe(true)
    }
  })

  describe('the parry', () => {
    const arrow = (w: World, from = 60) =>
      w.shots.push({ key: 999, kind: 'arrow', mine: false, x: w.player.x + from, y: 45, vx: from > 0 ? -8 : 8, vy: 0, w: 12, h: 8, gravity: 0, damage: 20, life: 50, wait: 0, pierce: false, from: null, struck: [] })
    /** Lets the enemy attack, pressing parry this many ticks before it lands. */
    const attacked = (early: number, change?: Parameters<typeof duel>[1]) => {
      const fight = duel('enten', change)
      const { w, foe } = fight
      foe.x = w.player.x + 60
      Object.assign(foe, { state: 'windup', t: 0, move: 0, face: -1 })
      const lands = foe.type.moves[0]!.windup
      for (let i = 0; i < lands + 12; i++) step(w, i >= lands - early ? PARRY : 0)
      return fight
    }

    it('turns away an attack and stuns whoever made it', () => {
      const { run, w, foe } = attacked(4)
      expect(run.hp).toBe(w.stats.maxHp)
      expect(foe.status.stunned).toBeGreaterThan(0)
      expect(w.player.gauge).toBeGreaterThanOrEqual(12)
    })

    it('only blocks when it is pressed too early', () => {
      const { run, w, foe } = attacked(30)
      expect(run.hp).toBeLessThan(w.stats.maxHp)
      expect(run.hp).toBeGreaterThan(w.stats.maxHp - 15)
      expect(foe.status.stunned).toBe(0)
    })

    it('sends an arrow back', () => {
      const { run, w, foe } = duel('enten')
      arrow(w)
      wait(w, 40, PARRY)
      expect(run.hp).toBe(w.stats.maxHp)
      expect(foe.hp).toBeLessThan(foe.maxHp)
    })

    it('counts a quick tap for as long as a held button', () => {
      for (const early of [4, TIMING.ticks - 1]) {
        const { w } = duel('enten')
        wait(w, 1, PARRY)
        wait(w, early - 1)
        hurtPlayer(w, 20, w.player.x + 60)
        expect(w.run.hp).toBe(w.stats.maxHp)
        expect(w.player.poise).toBe(1)
      }
    })

    it('sends shots to whoever fired them, wherever they are', () => {
      for (const [x, y] of [[300, 0], [250, 220], [-200, 150]] as const) {
        const { w, foe } = duel('enten')
        Object.assign(foe, { x: w.player.x + x, y, state: 'idle', t: 0 })
        foe.type = { ...foe.type, speed: 0 }
        w.by = foe.key
        addShot(w, { kind: 'arrow', mine: false, x: foe.x, y: foe.y + 40, vx: x > 0 ? -8 : 8, vy: 0, w: 12, h: 8, damage: 20, life: 90 })
        w.by = null
        const shot = w.shots.at(-1)!
        expect(shot.home).toMatchObject({ key: foe.key })
        Object.assign(shot, { x: w.player.x + 30, y: 50, vx: -8 })
        w.player.face = 1
        wait(w, 1, PARRY)
        expect(shot.mine).toBe(true)
        expect(Math.sign(shot.vx)).toBe(Math.sign(x))
        const before = foe.hp
        for (let i = 0; i < 40 && foe.hp === before; i++) {
          Object.assign(foe, { x: w.player.x + x, y, vy: 0 })
          step(w, 0)
        }
        expect(foe.hp).toBeLessThan(before)
      }
    })

    it('counts a tide as one attack, however long the button is held', () => {
      const { w } = duel('enten')
      wait(w, 2, PARRY)
      for (let i = 0; i < 70; i++) {
        hurtPlayer(w, 10, w.player.x)
        step(w, PARRY)
      }
      expect(w.player.poise).toBeLessThanOrEqual(1)
    })

    describe('in a row', () => {
      /** Parries this many blows, one after the other. */
      const parried = (times: number) => {
        const { w, foe } = duel('enten')
        foe.x = w.player.x + 800
        const one = (ready = () => {}) => {
          wait(w, 45)
          wait(w, 2, PARRY)
          ready()
          hurtPlayer(w, 20, w.player.x + 60)
        }
        for (let i = 0; i < times; i++) one()
        return { w, foe, one }
      }

      it('makes the player stronger, up to three times over', () => {
        const dealt = [0, 1, 2, 3, 5].map((times) => {
          const { w, foe } = parried(times)
          expect(w.player.poise).toBe(Math.min(times, POISE.most))
          Object.assign(foe, { hp: 5000, maxHp: 5000 })
          const before = foe.hp
          hurtFoe(w, foe, { damage: 100 })
          const lost = w.run.hp
          w.player.state = 'free'
          w.player.safe = 0
          hurtPlayer(w, 100, w.player.x + 60)
          return [before - foe.hp, lost - w.run.hp]
        })
        for (let i = 1; i < 4; i++) {
          expect(dealt[i]![0]).toBeGreaterThan(dealt[i - 1]![0]!)
          expect(dealt[i]![1]).toBeLessThan(dealt[i - 1]![1]!)
        }
        expect(dealt[4]).toEqual(dealt[3])
      })

      it('ends after a while, and a hit takes one away', () => {
        const { w } = parried(3)
        w.player.state = 'free'
        w.player.safe = 0
        hurtPlayer(w, 5, w.player.x + 60)
        expect(w.player.poise).toBe(2)
        wait(w, POISE.lasts + 30)
        expect(w.player.poise).toBe(0)
      })

      it('gives more time, shorter cooldowns and more gauge at the full strength', () => {
        const gain = (times: number) => {
          const { w, one } = parried(times)
          one(() => {
            w.player.cooldowns = [600, 600]
            w.player.gauge = 0
          })
          return { left: w.player.cooldowns[0]!, gauge: w.player.gauge, lasts: parryLasts(w) }
        }
        const [first, full] = [gain(0), gain(3)]
        expect(first.left - full.left).toBeGreaterThanOrEqual(POISE.cools)
        expect(full.gauge - first.gauge).toBeGreaterThanOrEqual(POISE.gauge)
        expect([first.lasts, full.lasts]).toEqual([TIMING.ticks, TIMING.ticks + TIMING.more])
      })
    })

    it("doesn't block from behind", () => {
      const { run, w } = duel('enten')
      wait(w, 25, PARRY)
      arrow(w, -60)
      wait(w, 20, PARRY)
      // Half a second of its own healing at most
      expect(run.hp).toBeCloseTo(w.stats.maxHp - Math.round(20 * w.stats.taken), 0)
    })

    it("can't be had by tapping all the time", () => {
      const { w } = duel('enten')
      let open = 0
      for (let i = 0; i < 600; i++) {
        step(w, i % 6 < 3 ? PARRY : 0)
        if (w.player.state === 'block' && w.player.step === 1 && w.player.t <= TIMING.ticks) open++
      }
      expect(open / 600).toBeLessThan(0.45)
    })

    it('sets off its cards', () => {
      const { run, w, foe } = attacked(4, (r) => {
        r.hp = 50
        r.techniques = ['mirror-edge', 'second-wind', 'riposte', 'still-water']
      })
      expect(run.hp).toBeGreaterThan(50)
      expect(foe.hp).toBeLessThan(foe.maxHp)
      expect(foe.status.slowed).toBeGreaterThan(0)
      expect(w.player.riposte).toBeGreaterThan(0)
      expect(attacked(18).foe.status.stunned).toBe(0)
      expect(attacked(18, (r) => void (r.techniques = ['open-palm'])).foe.status.stunned).toBeGreaterThan(0)
    })
  })

  it('stands back up once a level with Iron Will', () => {
    const { run, w } = duel('enten', (r) => void (r.techniques = ['iron-will']))
    const hit = () => {
      w.shots.push({ key: 999, kind: 'arrow', mine: false, x: w.player.x + 20, y: 45, vx: -8, vy: 0, w: 12, h: 8, gravity: 0, damage: 500, life: 50, wait: 0, pierce: false, from: null, struck: [] })
      wait(w, 80)
    }
    hit()
    expect(run.hp).toBeGreaterThanOrEqual(1)
    hit()
    expect(w.phase).toBe('over')
  })

  // These trade what this counts for something else, and are checked below: Golden Grove for strength, Divine Protection
  // for a boost that has to be called on, Rime for being out of reach,
  // and the petals of White Requiem for bursting later (tests/unit/juggle.test.ts)
  const apart = ['koyoi-0', 'koyoi-1-b', 'enten-1-b', 'kuregumo-1-b']
  it.each(blades.flatMap(realmsOf).filter((id) => !apart.includes(id)))('True Realm %s does more than the technique it replaces', (id) => {
    const slot = Number(id.split('-')[1])
    const button = [PRIMARY, SECONDARY, SPECIAL][slot]!
    const dealt = (owned: boolean) => {
      const { run, w } = duel(id.split('-')[0] as Blade, (r) => {
        r.gauge = 100
        r.hp = 60
        if (owned) r.realms = [id]
      })
      addFoe(w, 'brute', w.player.x + 420)
      for (const foe of w.foes) Object.assign(foe, { state: 'walk', rest: 9999, hp: 5000, maxHp: 5000, x: w.player.x + (foe.x > w.player.x + 200 ? 420 : 90) })
      const arrow = () => w.shots.push({ key: 999, kind: 'arrow', mine: false, x: w.player.x + 90, y: 45, vx: -2, vy: 0, w: 12, h: 8, gravity: 0, damage: 20, life: 90, wait: 0, pierce: false, from: null, struck: [] })
      let held = 0
      for (let i = 0; i < 540; i++) {
        if (slot === 1 && (i === 0 || i === 200)) arrow()
        step(w, i < 3 ? button : i > 60 && i % 6 < 3 ? SLASH : 0)
        held += w.foes.filter(({ status }) => status.frozen + status.stunned + status.blinded > 0).length
      }
      return held + w.foes.reduce((sum, foe) => sum + 5000 - foe.hp, 0) + run.hp * 2
    }
    expect(dealt(true)).toBeGreaterThan(dealt(false))
  })

  it('makes the player stronger with Golden Grove than with plain pollen, and heals', () => {
    const after = (realms: ReturnType<typeof realmsOf>) => {
      const { run, w, foe } = duel('koyoi', (r) => Object.assign(r, { realms, hp: 50 }))
      Object.assign(foe, { hp: 5000, maxHp: 5000 })
      // Clear of the smoke's own damage
      wait(w, 60, SECONDARY)
      const before = foe.hp
      for (let i = 0; i < 90; i++) step(w, i % 6 < 3 ? SLASH : 0)
      return { dealt: before - foe.hp, hp: run.hp }
    }
    const [grove, plain] = [after(['koyoi-1-b']), after([])]
    expect(grove.dealt).toBeGreaterThan(plain.dealt)
    expect(grove.hp).toBeGreaterThan(plain.hp)
  })

  describe('the reworked True Realms', () => {
    const fight = (id: ReturnType<typeof realmsOf>[number], more: Partial<ReturnType<typeof startRun>> = {}) => {
      const made = duel(id.split('-')[0] as Blade, (r) => Object.assign(r, { realms: [id], gauge: 100, hp: 1e6, ...more }))
      Object.assign(made.foe, { hp: 5000, maxHp: 5000 })
      return made
    }
    /** Another enemy that only stands there, so many steps to the right of the player. */
    const join = (w: World, away: number) => {
      addFoe(w, 'brute', w.player.x + away)
      const foe = w.foes.at(-1)!
      Object.assign(foe, { state: 'walk', rest: 9999, hp: 5000, maxHp: 5000 })
      return foe
    }

    it('Deep Shoal: bursts all over the field, and hits the same enemy less hard each time', () => {
      const { w, foe } = fight('enten-0-b')
      const far = join(w, 700)
      const hits: number[] = []
      for (let i = 0; i < 90; i++) {
        step(w, i < 3 ? PRIMARY : 0)
        for (const event of w.events) if (event.type === 'hit' && event.key === foe.key) hits.push(event.amount)
      }
      expect(hits.length).toBeGreaterThanOrEqual(2)
      hits.forEach((amount, i) => expect(Math.abs(amount - hits[0]! * waned(i))).toBeLessThanOrEqual(1))
      expect(far.hp).toBeLessThan(5000)
    })

    it('Divine Protection: keeps attacks until it is used again, then multiplies the player’s strength up to 10 times', () => {
      const boosted = (attacks: number) => {
        const { run, w, foe } = fight('enten-1-b')
        wait(w, 10, SECONDARY)
        for (let i = 0; i < attacks; i++) {
          expect(hurtPlayer(w, 20, 0)).toBe(true)
          // At the same moment, it is still only one attack
          expect(hurtPlayer(w, 20, 0)).toBe(true)
          w.player.countered = 0
        }
        wait(w, 200)
        expect(run.hp).toBe(w.stats.maxHp)
        expect(w.player.stored).toBe(Math.min(attacks, 9))
        expect(w.player.boost).toBe(0)
        wait(w, 3, SECONDARY)
        // The strength from stopping them is counted elsewhere
        w.player.poise = 0
        const before = foe.hp
        hurtFoe(w, foe, { damage: 10 })
        const dealt = before - foe.hp
        hurtPlayer(w, 60, 0)
        return { might: w.player.might, dealt, lost: w.stats.maxHp - run.hp, w }
      }
      expect(boosted(1)).toMatchObject({ might: 2, dealt: 29, lost: 26 })
      expect(boosted(3)).toMatchObject({ might: 4, dealt: 58, lost: 13 })
      const { might, dealt, w } = boosted(30)
      expect([might, dealt]).toEqual([10, 144])
      wait(w, 500)
      expect([w.player.boost, w.player.might]).toEqual([0, 1])
      // Nothing swallowed, nothing gained
      const empty = fight('enten-1-b').w
      wait(empty, 10, SECONDARY)
      wait(empty, 200)
      wait(empty, 3, SECONDARY)
      expect(empty.player.boost).toBe(0)
    })

    it('Yui: hurts while it lasts, and shatters once when the frozen enemy is hit', () => {
      const { w, foe } = fight('kuregumo-1')
      const beside = join(w, 170)
      wait(w, 20, SECONDARY)
      expect(foe.status.frozen).toBeGreaterThan(0)
      const cold = foe.hp
      wait(w, 65)
      expect(foe.hp).toBeLessThan(cold)
      const [before, near] = [foe.hp, beside.hp]
      hurtFoe(w, foe, { damage: 1 })
      expect(before - foe.hp).toBeGreaterThan(30)
      expect(beside.hp).toBeLessThan(near)
      expect(foe.status.frozen).toBe(0)
      expect(beside.status.frozen).toBeGreaterThan(0)
      const after = foe.hp
      hurtFoe(w, foe, { damage: 1 })
      expect(after - foe.hp).toBeLessThan(5)
    })

    it('Rime: lets nothing through, and comes back sooner for every attack it stops', () => {
      const { run, w } = fight('kuregumo-1-b')
      wait(w, 15, SECONDARY)
      const full = w.player.cooldowns[1]
      hurtPlayer(w, 500, 0)
      hurtPlayer(w, 500, 0)
      expect(run.hp).toBe(w.stats.maxHp)
      expect(w.player.cooldowns[1]).toBe(full - 180)
      for (let i = 0; i < 20; i++) hurtPlayer(w, 500, 0)
      expect(w.player.cooldowns[1]).toBe(240)
      wait(w, 400)
      hurtPlayer(w, 20, 0)
      expect(run.hp).toBeLessThan(w.stats.maxHp)
    })

    it('Kou: rains on everyone for 10 seconds', () => {
      const { w, foe } = fight('kuregumo-2')
      const far = join(w, 700)
      wait(w, 60, SPECIAL)
      expect(far.status.slowed).toBeGreaterThan(0)
      const early = [foe.hp, far.hp]
      wait(w, 400)
      expect(foe.hp).toBeLessThan(early[0]!)
      expect(far.hp).toBeLessThan(early[1]!)
      wait(w, 200)
      expect(w.player.rain).toBe(0)
    })

    describe('Scattered Feathers', () => {
      /** Throws them, waits until they have landed, and calls them back from `at`. Whom they hurt on each way. */
      const thrown = (w: World, at = w.player.x) => {
        const hits: { out: number[]; back: number[]; amounts: number[] } = { out: [], back: [], amounts: [] }
        const go = (way: 'out' | 'back', held: number) => {
          step(w, held)
          for (const e of w.events) if (e.type === 'hit') hits[way].push(e.key)
          if (way === 'back') for (const e of w.events) if (e.type === 'hit') hits.amounts.push(e.amount)
        }
        for (let i = 0; i < 50; i++) go('out', i < 2 ? PRIMARY : 0)
        expect(w.player.plumes).toHaveLength(STREWN.count)
        w.player.quills = 0
        w.player.x = at
        for (let i = 0; i < 90 && (i < 2 || w.player.plumes.length > 0); i++) go('back', i ? 0 : PRIMARY)
        return hits
      }

      it('cut everyone on the way out and back, and grow on the wings again', () => {
        const { w, foe } = fight('tobimune-0-b')
        const far = join(w, 260)
        const { out, back } = thrown(w)
        for (const { key } of [foe, far]) for (const way of [out, back]) expect(way).toContain(key)
        expect(w.player.plumes).toEqual([])
        expect(w.player.quills).toBeGreaterThan(1)
      })

      it('go through a boss, each one softer than the last, and come back sooner if all of them hit', () => {
        const { w } = fight('tobimune-0-b')
        w.foes = []
        const boss = addFoe(w, 'gate', w.player.x + 160)
        Object.assign(boss, { state: 'walk', rest: 9999, hp: 1e6, maxHp: 1e6 })
        const { back, amounts } = thrown(w)
        expect(back.filter((key) => key === boss.key).length).toBeGreaterThanOrEqual(STREWN.count)
        expect(amounts[1]).toBeLessThan(amounts[0]!)
        expect(w.player.cooldowns[0]).toBeLessThan(restOf(w, 0) * 0.6)
      })

      it('miss whoever is not between them and the player', () => {
        const { w, foe } = fight('tobimune-0-b')
        const start = w.player.x
        foe.x = start - 200
        expect(thrown(w, start + 700).back).not.toContain(foe.key)
        // They grow again all the same
        expect(w.player.quills).toBe(STREWN.count)
      })

      it('come back by themselves if nobody calls them', () => {
        const { w } = fight('tobimune-0-b')
        wait(w, 2, PRIMARY)
        wait(w, STREWN.stays - 20)
        expect(w.player.plumes).toHaveLength(STREWN.count)
        wait(w, 120)
        expect(w.player.plumes).toEqual([])
      })
    })

    it('Black Fire: grows back all damage, then takes a little of what is left', () => {
      const { run, w } = fight('tobimune-2-b', { hp: 80 })
      wait(w, 20, SPECIAL)
      // The special itself is safe until it is out
      w.player.safe = 0
      hurtPlayer(w, 5000, 0)
      expect(w.player.state).not.toBe('dead')
      expect(run.hp).toBeLessThan(5)
      wait(w, 120)
      // What it heals by itself comes on top
      const began = 80 + w.stats.maxHp * 0.15
      expect(run.hp).toBeGreaterThanOrEqual(began)
      expect(run.hp).toBeLessThan(began + 4)
      wait(w, 400)
      expect(w.player.flames).toBe(0)
      // 15% of that and what it healed by itself since
      expect(run.hp).toBeGreaterThan(began * 0.85)
      expect(run.hp).toBeLessThan(began)
    })

    it('Black Fire: is still paid for when the level ends first', () => {
      const { run, w } = fight('tobimune-2-b', { hp: 80 })
      wait(w, 20, SPECIAL)
      w.foes = []
      w.stretch = w.plan.stretches.length - 1
      w.wave = 9
      for (let i = 0; i < 600 && w.phase !== 'won'; i++) step(w, RIGHT)
      expect(w.phase).toBe('won')
      const began = 80 + w.stats.maxHp * 0.15
      expect(run.hp).toBeGreaterThan(Math.min(w.stats.maxHp, began * 0.85 + w.stats.maxHp * w.stats.mend) - 1)
      expect(run.hp).toBeLessThanOrEqual(Math.min(w.stats.maxHp, began + w.stats.maxHp * w.stats.mend))
    })

    it('Mimosa: blinds everyone, and its clouds make the player stronger in every way', () => {
      const { w, foe } = fight('koyoi-1')
      const far = join(w, 700)
      const lost = () => {
        const before = w.run.hp
        w.player.safe = 0
        hurtPlayer(w, 40, 0)
        return before - w.run.hp
      }
      const plain = lost()
      Object.assign(w.player, { state: 'free', safe: 0, t: 0 })
      w.hold = 0
      for (let i = 0; i < 30 && !w.zones.length; i++) step(w, i < 3 ? SECONDARY : 0)
      for (const one of [foe, far]) expect(one.status.blinded).toBeGreaterThan(150)
      expect(w.zones.filter(({ kind }) => kind === 'smoke')).toHaveLength(6)
      w.player.x = w.zones[0]!.x
      wait(w, 2)
      expect(w.player.pollen).toBeGreaterThan(590)
      expect(lost()).toBeLessThan(plain)
    })
  })

  it('hides the player behind the mask', () => {
    const masked = duel('kumeyuri', (r) => Object.assign(r, { realms: ['kumeyuri-1-b'] }))
    wait(masked.w, 20, SECONDARY)
    expect(hurtPlayer(masked.w, 30, 0)).toBe(false)
  })

  it('Moonless Night: stops everyone for a second, but only slows a boss', () => {
    const { w, foe } = duel('tobimune', (r) => Object.assign(r, { realms: ['tobimune-1-b'] }))
    const boss = addFoe(w, 'gate', w.player.x + 600)
    for (let i = 0; i < 60 && w.player.night === 0; i++) step(w, SECONDARY)
    for (const one of [foe, boss]) Object.assign(one, { state: 'walk', rest: 999, x: w.player.x + 600, hp: 1e6, maxHp: 1e6 })
    const at = foe.x
    wait(w, NIGHT - 5)
    expect(foe.x).toBe(at)
    expect(boss.x).toBeLessThan(at)
    wait(w, 40)
    expect(foe.x).toBeLessThan(at)
  })

  it('Awakened Golden Gaze: everyone is a third slower, bosses too', () => {
    const went = (hush: number) => {
      const { w, foe } = duel('tobimune')
      Object.assign(foe, { state: 'walk', rest: 999, x: w.player.x + 700 })
      w.player.hush = hush
      const { x } = foe
      wait(w, 60)
      return x - foe.x
    }
    expect(went(200) / went(0)).toBeCloseTo(2 / 3, 1)
  })

  it('sends a red goldfish at each attacker Aka stopped, behind the player too', () => {
    const { w, foe } = duel('enten')
    foe.x = w.player.x - 260
    w.player.face = 1
    wait(w, 3, SECONDARY)
    expect(hurtPlayer(w, 20, foe.x, foe)).toBe(true)
    expect(hurtPlayer(w, 10, foe.x, foe)).toBe(true)
    // Someone who is gone by then: it goes where the blow came from
    expect(hurtPlayer(w, 10, w.player.x + 90)).toBe(true)
    expect(w.events.filter((event) => event.type === 'block')).toHaveLength(0)
    const seen = new Set<number>()
    for (let i = 0; i < 90 && seen.size < 2; i++) {
      step(w, 0)
      for (const shot of w.shots) if (shot.kind === 'return') seen.add(Math.sign(shot.vx))
    }
    expect([...seen].sort()).toEqual([-1, 1])
    expect(w.player.fed).toEqual([])
    wait(w, 30)
    expect(foe.hp).toBeLessThan(foe.maxHp)
  })

  it('gives back what Aka swallowed', () => {
    const { run, w, foe } = duel('enten')
    foe.x = w.player.x + 300
    for (let i = 0; i < 20; i++) step(w, i < 3 ? SECONDARY : 0)
    w.shots.push({ key: 999, kind: 'arrow', mine: false, x: w.player.x + 40, y: 45, vx: -8, vy: 0, w: 12, h: 8, gravity: 0, damage: 20, life: 50, wait: 0, pierce: false, from: null, struck: [] })
    wait(w, 80)
    expect(run.hp).toBe(w.stats.maxHp)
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
      takeCard(run, offer(run)[0]!, 0)
      nextLevel(run)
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

  it('ends a normal level only once the player has run to its right end', () => {
    const w = createWorld(startRun('enten', 3))
    // Not before everyone is beaten
    w.player.x = w.plan.wide - 20
    wait(w, 60)
    expect(w.phase).toBe('fight')
    w.player.x = 300
    w.wave = 9
    w.foes = []
    wait(w, 1200)
    expect(w.phase).toBe('open')
    for (let i = 0; i < 600 && w.phase === 'open'; i++) step(w, RIGHT)
    expect(w.phase).toBe('clear')
    expect(w.player.x).toBeGreaterThan(w.plan.wide)
    // The gate takes the player in, whatever is pressed
    wait(w, 60, LEFT)
    expect(w.phase).toBe('won')
    expect(w.player.x).toBeCloseTo(exitOf(w.plan), 0)
  })

  it('ends a boss level as soon as the boss is beaten', () => {
    const w = createWorld(Object.assign(startRun('enten', 3), { level: 10 }))
    wait(w, 400)
    w.foes = []
    wait(w, 120)
    expect(w.phase).toBe('won')
  })
})

describe('movement', () => {
  /** Alone on a level, with a ledge overhead that the player stands under. */
  const alone = (level = 1) => {
    const w = createWorld(Object.assign(startRun('enten', 7), { level }))
    wait(w, 1)
    w.wave = 0
    w.plan.stretches[0]!.ledges = [{ x: w.player.x, y: 130, w: 400 }]
    const foe = () => {
      addFoe(w, 'brute', w.player.x + 700)
      Object.assign(w.foes.at(-1)!, { state: 'walk', rest: 9999 })
    }
    foe()
    return w
  }
  const onLedge = () => {
    const w = alone()
    Object.assign(w.player, { y: 134, vy: 0 })
    wait(w, 12)
    expect(w.player.y).toBe(130)
    return w
  }

  it('keeps running while it slashes', () => {
    const w = alone()
    wait(w, 20, RIGHT)
    const from = w.player.x
    for (let i = 0; i < 40; i++) step(w, RIGHT | (i % 8 < 4 ? SLASH : 0))
    expect(w.player.x - from).toBeGreaterThan(100)
  })

  it('leaps with up, jump and a slash, and slams down with down in the air', () => {
    const w = alone()
    wait(w, 2, UP | JUMP | SLASH)
    wait(w, 10, UP | JUMP)
    expect(w.player.y).toBeGreaterThan(60)
    wait(w, 1)
    const before = w.player.y
    wait(w, 18, DOWN)
    expect(w.player.y).toBeLessThan(before - 40)
  })

  it('crouches on the ground, slides from there, and drops through a ledge', () => {
    const w = alone()
    wait(w, 10, DOWN)
    expect(w.player.state).toBe('crouch')
    const from = w.player.x
    wait(w, 2, DOWN | DASH)
    expect(w.player.state).toBe('slide')
    wait(w, 14, DOWN)
    expect(w.player.x - from).toBeGreaterThan(80)
    const high = onLedge()
    wait(high, 40, DOWN)
    expect(high.player.y).toBe(0)
  })

  it('jumps onto the first ledge without a second jump', () => {
    const w = alone()
    wait(w, 24, JUMP)
    wait(w, 60)
    expect(w.player.y).toBe(130)
  })

  describe('what grows on the ground', () => {
    /** On a ledge that ends 100 units ahead. */
    const above = (blade: Blade, change: (run: ReturnType<typeof startRun>) => void = () => {}) => {
      const { run, w, foe } = duel(blade, change)
      const edge = w.player.x + 100
      w.plan.stretches[0]!.ledges = [{ x: edge - 208, y: 130, w: 400 }]
      Object.assign(w.player, { y: 134, vy: 0 })
      wait(w, 12)
      expect(w.player.y).toBe(130)
      Object.assign(foe, { x: edge + 60, y: 0 })
      return { run, w, foe, edge }
    }

    it('starts on the ledge the player stands on, and creeps down to the ground from its end', () => {
      const { w, edge } = above('koyoi')
      const { x } = w.player
      expect(spread(w, x, 130, 60)).toEqual([{ y: 130, from: x - 60, to: x + 60 }])
      const wide = spread(w, x, 130, 220)
      expect(wide.map(({ y }) => y)).toEqual([130, 0])
      expect(wide[0]!.to).toBe(edge)
      // It goes on both ways from the foot, and the way down costs some of its reach
      expect(wide[1]!.from).toBeLessThan(edge)
      expect(wide[1]!.to).toBeGreaterThan(edge + 60)
      expect(wide[1]!.to).toBeLessThan(x + 220)
      expect(crawl(w, x, 130, 50)).toMatchObject({ x: x + 50, y: 130, hangs: false })
      expect(crawl(w, x, 130, 110)).toMatchObject({ hangs: true })
      expect(crawl(w, x, 130, 200)).toMatchObject({ y: 0, hangs: false })
    })

    it.each([['koyoi', PRIMARY], ['kuregumo', SECONDARY], ['magatsumi', SECONDARY], ['magatsumi', SPECIAL]] as const)('%s reaches an enemy below the ledge (button %s)', (blade, button) => {
      const { run, w, foe } = above(blade, (r) => blade === 'magatsumi' && button === SPECIAL && Object.assign(r, { pool: 60_000, evo: 1 }))
      // Tall enough to be hit from the edge, so further away for what crawls all the way down
      if (blade === 'magatsumi' && button === SECONDARY) foe.x += 80
      const at = foe.x
      const before = foe.hp
      let lowest = Infinity
      for (let i = 0; i < 160 && foe.hp === before; i++) {
        step(w, i < 3 ? button : 0)
        // It would jump up to the player
        Object.assign(foe, { x: at, y: 0, vx: 0, vy: 0, state: 'walk', rest: 9999 })
        for (const shot of w.shots) if (shot.kind === 'crawler') lowest = Math.min(lowest, shot.y)
      }
      expect(foe.hp).toBeLessThan(before)
      if (run.blade === 'magatsumi' && button === SECONDARY) expect(lowest).toBe(CRAWLS)
    })
  })
})

describe('growth and difficulty', () => {
  it('raises all three techniques together, up to a cap', () => {
    expect(skillsAt(1)).toEqual([1, 1, 1])
    for (let grade = 1; grade < 60; grade++) expect(new Set(skillsAt(grade)).size).toBe(1)
    expect(skillsAt(200)).toEqual([SKILL_CAP, SKILL_CAP, SKILL_CAP])
  })

  it('gives enemies and bosses more health on every harder setting', () => {
    const health = (level: number) =>
      difficultyIds.map((difficulty) => {
        const w = createWorld({ ...startRun('enten', 7, false, difficulty), level })
        addFoe(w, 'blade', 900)
        return w.foes.find(({ type }) => type === w.foes.at(-1)!.type)!.maxHp
      })
    const all = health(8)
    expect([...all].sort((a, b) => a - b)).toEqual(all)
    expect(all[3]!).toBeGreaterThan(all[0]!)
  })
})

describe('a saved run', () => {
  it('survives being stored', () => {
    const run = startRun('koyoi', 12)
    expect(parseRun(JSON.parse(JSON.stringify(run)))).toEqual(run)
  })

  it('still opens when it is from before True Realms', () => {
    expect(parseRun({ ...startRun('koyoi', 12), realms: undefined })?.realms).toEqual([])
  })

  it('starts the life pool of a run from before there was one, and refuses one that can’t be', () => {
    const run = { ...startRun('magatsumi', 12), pool: 120_000, evo: 2, open: true } as const
    expect(parseRun(JSON.parse(JSON.stringify(run)))).toEqual(run)
    expect(parseRun({ ...run, pool: undefined, evo: undefined, open: undefined })).toMatchObject({ pool: POOL_START, evo: 0, open: false })
    for (const bad of [{ pool: POOL_CAP + 1 }, { pool: -1 }, { pool: 0.5 }, { evo: 4 }, { open: 1 }]) expect(parseRun({ ...run, ...bad })).toBeNull()
    expect(parseRun({ ...startRun('koyoi', 12), pool: 5 })).toBeNull()
  })

  it('still opens after a boss has healed, and with the fractions that left behind before', () => {
    expect(parseRun({ ...startRun('koyoi', 12), damage: 1200.48 })?.damage).toBe(1200)
    for (const damage of [-1, NaN, '5', undefined]) expect(parseRun({ ...startRun('koyoi', 12), damage } as never)).toBeNull()
    const { w } = duel('koyoi', (run) => Object.assign(run, { hp: 100 }))
    w.foes = []
    const foe = Object.assign(addFoe(w, 'shadow', w.player.x + 400), { state: 'walk', maxHp: 1234, hp: 600 })
    w.zones.push({ ...w.zones[0], key: 990, kind: 'garden', x: w.player.x, y: 0, w: 200, h: 0, t: 30, life: 400, damage: 2 } as never)
    for (let i = 0; i < 60; i++) step(w, 0)
    expect(foe.hp).toBeGreaterThan(600)
    expect(Number.isInteger(foe.hp)).toBe(true)
  })

  it('is refused when it is broken', () => {
    const run = startRun('koyoi', 12)
    for (const bad of [null, 5, {}, { ...run, v: 1 }, { ...run, v: 2 }, { ...run, difficulty: 'godlike' }, { ...run, stacks: { echo: 2 } }, { ...run, techniques: ['echo'], stacks: { echo: 99 } }, { ...run, blade: 'spoon' }, { ...run, hp: 0 }, { ...run, level: 0 }, { ...run, techniques: ['cheat'] }, { ...run, realms: ['enten-0'] }, { ...startRun('enten', 1), realms: ['enten-0', 'enten-0-b'] }, { ...run, stats: { edge: 1 } }, { ...run, rng: null }])
      expect(parseRun(bad)).toBeNull()
    expect(statIds).toHaveLength(6)
  })
})

describe('passives', () => {
  /** What one slash at a time, or one technique, takes from an enemy. */
  const damage = (setup: (d: ReturnType<typeof duel>) => void, blade: Blade) => {
    const d = duel(blade)
    setup(d)
    const before = d.foe.hp
    hurtFoe(d.w, d.foe, { damage: 100, slash: true })
    return before - d.foe.hp
  }

  it('Enten: two slashes after a technique each send a goldfish, and the third doesn’t', () => {
    const { w } = duel('enten')
    const fish = () => w.shots.filter(({ kind, mine }) => kind === 'fish' && mine).length
    wait(w, 1, PRIMARY)
    wait(w, 40)
    const seen: number[] = []
    for (let i = 0; i < 3; i++) {
      w.shots.length = 0
      wait(w, 1, SLASH)
      wait(w, 6)
      seen.push(fish())
      wait(w, 60)
    }
    expect(seen).toEqual([1, 1, 0])
  })

  it('Kuregumo: only the last slash of a combo soaks', () => {
    const { w, foe } = duel('kuregumo')
    foe.hp = foe.maxHp = 1e5
    const soaked: boolean[] = []
    for (let i = 0; i < 3; i++) {
      foe.x = w.player.x + 70
      wait(w, 1, SLASH)
      wait(w, 17)
      soaked.push(foe.status.soaked > 0)
    }
    expect(soaked).toEqual([false, false, true])
  })

  describe('Tobimune: growing wings', () => {
    const ready = (quills: number, change: (w: World) => void = () => {}) => {
      const { w, foe } = duel('tobimune')
      foe.hp = foe.maxHp = 1e5
      foe.x = w.player.x + 2000
      w.player.quills = quills
      change(w)
      return { w, foe }
    }
    const charged = (quills: number, change?: (w: World) => void) => {
      const { w, foe } = ready(quills, change)
      for (let i = 0; i < 400 && w.player.force < 1; i++) step(w, SLASH)
      foe.x = w.player.x + 120
      wait(w, 30)
      return { w, foe, dealt: 1e5 - foe.hp }
    }

    it('a dash grows a feather, and so does every second hit, up to six', () => {
      const { w, foe } = ready(0)
      wait(w, 1, DASH)
      wait(w, 40)
      expect(w.player.quills).toBe(1)
      for (let i = 0; i < 2; i++) hurtFoe(w, foe, { damage: 1, slash: true })
      expect(w.player.quills).toBe(2)
      for (let i = 0; i < 40; i++) hurtFoe(w, foe, { damage: 1, slash: true })
      expect(w.player.quills).toBe(QUILLS.most)
    })

    it('so does every technique, and each dash that is part of one', () => {
      const used = (held: number, change: (run: ReturnType<typeof startRun>) => void = () => {}, ticks = 30) => {
        const { w, foe } = duel('tobimune', change)
        foe.hp = foe.maxHp = 1e6
        foe.x = w.player.x + 2000
        w.player.gauge = 100
        step(w, held)
        wait(w, ticks)
        return w.player.quills
      }
      expect(used(SECONDARY)).toBe(1)
      expect(used(PRIMARY)).toBe(2)
      expect(used(SPECIAL)).toBe(QUILLS.most)
    })

    it('a charged attack spends them all, for more damage', () => {
      const plain = charged(0)
      const full = charged(6)
      expect(full.dealt).toBeGreaterThan(plain.dealt * 1.9)
      expect(full.w.player.quills).toBeLessThan(3)
    })

    it('they burn whoever it cuts while Pyre Mantle lasts', () => {
      const burning = charged(6, (w) => void (w.player.flames = 2000))
      expect(burning.dealt).toBeGreaterThan(charged(6).dealt)
      expect(burning.foe.status.burning).toBeGreaterThan(200)
    })

    it('three lift a jump higher', () => {
      const peak = (quills: number) => {
        const { w } = ready(quills)
        let top = 0
        for (let i = 0; i < 60; i++) {
          step(w, i < 30 ? JUMP : 0)
          top = Math.max(top, w.player.y)
        }
        return top
      }
      expect(peak(2)).toBe(peak(0))
      expect(peak(3)).toBeGreaterThan(peak(0) * 1.15)
    })

    it('six gather a charge faster', () => {
      expect(gathersBy(ready(5).w)).toBe(1)
      expect(gathersBy(ready(6).w)).toBeCloseTo(QUILLS.gathers)
    })
  })

  it('Magatsumi: every 10,000 in the life pool adds 9% damage, and 1% past 100,000', () => {
    const at = (pool: number) => damage(({ run }) => (run.pool = pool), 'magatsumi')
    expect(at(100_000) / at(0)).toBeCloseTo(1.9, 1)
    expect(at(200_000) / at(0)).toBeCloseTo(2, 1)
    expect(at(POOL_CAP) / at(0)).toBeCloseTo(2 + GROWN.stronger, 1)
  })

  it('Kuregumo: hits bosses 35% harder', () => {
    const against = (boss: boolean) => damage(({ foe }) => (foe.boss = boss), 'kuregumo')
    expect(against(true) / against(false)).toBeCloseTo(1.35, 1)
  })

  it('Koyoi: hits harder the less health is left', () => {
    const at = (share: number) => damage(({ w, run }) => (run.hp = w.stats.maxHp * share), 'koyoi')
    expect(at(0.1)).toBeGreaterThan(at(0.5))
    expect(at(0.5)).toBeGreaterThan(at(1))
  })

  it('Kumeyuri: a drunk enemy passes it on to the two nearest as it falls', () => {
    const { w, foe } = duel('kumeyuri')
    for (const far of [100, 200, 300]) addFoe(w, 'brute', foe.x + far)
    const [, ...others] = w.foes
    for (const other of others) other.state = 'walk'
    foe.status.drunk = 100
    hurtFoe(w, foe, { damage: 1e6 })
    expect(others.map(({ status }) => status.drunk > 0)).toEqual([true, true, false])
  })
})

describe('Yuri', () => {
  it('grows a bed ahead that creeps outwards and slows, with lilies on whoever is in it that burst again and again', () => {
    const { w, foe } = duel('koyoi')
    Object.assign(foe, { hp: 1e5, maxHp: 1e5, x: w.player.x + 60 })
    addFoe(w, 'brute', w.player.x + 700)
    const far = w.foes[1]!
    Object.assign(far, { state: 'walk', rest: 9999, hp: 1e5, maxHp: 1e5 })
    wait(w, 1, PRIMARY)
    // It takes effect within a tenth of a second
    wait(w, 6)
    const bed = w.zones.find(({ kind }) => kind === 'bed')!
    const narrow = bed.w
    const cuts = new Set<number>()
    for (let i = 0; i < 200; i++) {
      foe.x = w.player.x + 60
      far.x = w.player.x + 700
      step(w, 0)
      cuts.add(foe.hp)
    }
    expect(bed.w).toBeGreaterThan(narrow * 3)
    expect(bed.x).toBeGreaterThan(w.player.x + 80)
    expect(cuts.size).toBeGreaterThanOrEqual(3)
    expect(foe.status.slowed).toBeGreaterThan(0)
    expect(far.hp).toBe(1e5)
    wait(w, 60)
    expect(w.zones.some(({ kind }) => kind === 'bed')).toBe(false)
  })
})

describe('how much a blade withstands', () => {
  const at = (blade: Blade, grade: number, awakened = 0) => deriveStats(noStats(), grade, {}, blade, awakened)

  it('grows with every Awakened technique, except for the blade with a life pool', () => {
    for (const blade of blades) {
      const [none, one, three] = [at(blade, 10), at(blade, 10, 1), at(blade, 10, 3)]
      if (blade === 'magatsumi') {
        expect(three).toEqual(none)
        continue
      }
      expect(one.maxHp / none.maxHp).toBeCloseTo(1.08, 1)
      expect(one.taken / none.taken).toBeCloseTo(0.95)
      expect(three.maxHp).toBeGreaterThan(one.maxHp)
      expect(three.taken).toBeLessThan(one.taken)
    }
  })

  it('grows once the techniques reach their highest level, though Thornswarm only gets health', () => {
    const first = 1 + (SKILL_CAP - 1) * 4
    for (const blade of blades) {
      const [before, after] = [at(blade, first - 1), at(blade, first)]
      expect(after.maxHp / before.maxHp).toBeGreaterThan(1.19)
      expect(after.taken / before.taken).toBeCloseTo(blade === 'magatsumi' ? 1 : 0.9)
    }
  })

  it('comes with the new health filled when an Awakened card is taken', () => {
    const run = startRun('enten', 1)
    run.hp -= 30
    takeCard(run, { type: 'realm', id: 'enten-0' })
    const { stats } = createWorld(run)
    expect(stats.maxHp).toBe(203)
    expect(run.hp).toBe(stats.maxHp - 30)
  })

  it('lets Emberwing’s flames heal well over a third of its health, some of it at once, and more once Awakened', () => {
    const healed = (change: Partial<ReturnType<typeof startRun>>) => {
      const { run, w, foe } = duel('tobimune', (it) => Object.assign(it, { hp: 10, ...change }))
      foe.x += 5000
      w.player.gauge = 100
      wait(w, 1, SPECIAL)
      wait(w, 500)
      // Without what it heals by itself
      return (run.hp - 10 - (regenAt(1) * 501) / 60) / w.stats.maxHp
    }
    expect(healed({})).toBeCloseTo(0.39)
    expect(healed({ realms: ['tobimune-2'] })).toBeCloseTo(0.57)
  })
})

describe('the life pool', () => {
  const pool = (life: number, evo = 0, change: Partial<ReturnType<typeof startRun>> = {}) => duel('magatsumi', (run) => Object.assign(run, { pool: life, evo, ...change }))

  it('belongs to a blade that starts out weaker, and gains less health but more strength', () => {
    const at = (blade: Blade, grade: number) => deriveStats(noStats(), grade, {}, blade)
    expect(startRun('magatsumi', 1)).toMatchObject({ pool: 10_000, evo: 0, open: false })
    expect(startRun('enten', 1).pool).toBe(0)
    expect(at('magatsumi', 1).maxHp).toBeLessThan(at('enten', 1).maxHp)
    expect(at('magatsumi', 20).maxHp / at('magatsumi', 1).maxHp).toBeLessThan(at('enten', 20).maxHp / at('enten', 1).maxHp)
    expect(at('magatsumi', 1).damage * kits.magatsumi.damage).toBeLessThan(at('enten', 1).damage * kits.enten.damage)
    expect(at('magatsumi', 20).damage).toBeGreaterThan(at('enten', 20).damage)
  })

  it('opens and closes the garden, which takes 100 life a second', () => {
    const { run, w, foe } = pool(20_000)
    foe.x += 5000
    wait(w, 40, SPECIAL)
    expect(run.open).toBe(true)
    wait(w, 1)
    const before = run.pool
    wait(w, 60)
    expect(before - run.pool).toBe(100)
    wait(w, 3, SPECIAL)
    expect(run.open).toBe(false)
    const closed = run.pool
    wait(w, 60)
    expect(run.pool).toBe(closed)
  })

  it('closes the garden once it is empty', () => {
    const { run, w, foe } = pool(50, 0, { open: true })
    foe.x += 5000
    wait(w, 60)
    expect(run).toMatchObject({ open: false, pool: 0 })
  })

  it('heals a hurt player, for life, until they are well', () => {
    const { run, w, foe } = pool(20_000)
    foe.x += 5000
    run.hp = w.stats.maxHp - 20
    wait(w, 60)
    expect(run.hp - (w.stats.maxHp - 20)).toBeCloseTo(mendsAt(0, 1 - 20 / w.stats.maxHp), 0)
    wait(w, 60 * 41)
    expect(run.hp).toBeCloseTo(w.stats.maxHp, 5)
    expect(20_000 - run.pool).toBeGreaterThanOrEqual(20 * PER_HEALTH[0])
    expect(20_000 - run.pool).toBeLessThan(20 * PER_HEALTH[0] * 1.06)
  })

  it('heals faster with every stage, twice as fast again in the final form, and up to three times as fast the less health is left', () => {
    const healed = (evo: number, left: number) => {
      const { run, w, foe } = pool(180_000, evo)
      foe.x += 5000
      const from = (run.hp = w.stats.maxHp * left)
      // It comes back five times a second
      wait(w, 12)
      return (run.hp - from) * 5
    }
    for (const [evo, rate] of MENDS.entries()) {
      expect(healed(evo, 0.9)).toBeCloseTo(rate * 1.2, 1)
      expect(healed(evo, 0.5)).toBeCloseTo(rate * 2, 1)
      expect(healed(evo, 0.01)).toBeCloseTo(rate * 2.98, 1)
    }
  })

  it('takes 35% off every hit, and half a percent more for each 10,000 in it, up to 45%', () => {
    const lost = (life: number) => {
      const { run, w } = pool(life, 0)
      const before = run.hp
      hurtPlayer(w, 40, w.player.x + 50)
      return before - run.hp
    }
    expect(lost(0)).toBeCloseTo(40 * 0.65, 0)
    expect(lost(60_000)).toBeCloseTo(40 * 0.62, 0)
    expect(lost(POOL_FLOOR)).toBeCloseTo(40 * 0.575, 0)
    expect(lost(200_000)).toBeCloseTo(40 * 0.55, 0)
    // Much more life goes on helping, but nothing makes the player safe
    expect(lost(POOL_CAP)).toBeCloseTo(40 * (0.55 - GROWN.tougher), 0)
  })

  it('takes life from an enemy beaten while the garden is open, more in a combo, and less from the second stage on', () => {
    const gained = (open: boolean, combo: number, evo = 0) => {
      const { run, w, foe } = pool(20_000, evo, { open })
      w.combo = combo
      hurtFoe(w, foe, { damage: 1e6, quiet: true })
      return run.pool - 20_000
    }
    expect(gained(false, 0)).toBe(0)
    expect([0, 1, 2].map((evo) => gained(true, 0, evo))).toEqual([500, 450, 450])
    expect(gained(true, 60)).toBe(750)
    expect(gained(true, 600)).toBe(750)
  })

  it('evolves at 50,000, 100,000 and 200,000, stays that way, and holds up to a million', () => {
    const { run, w, foe } = pool(49_500, 0, { open: true })
    hurtFoe(w, foe, { damage: 1e6, quiet: true })
    expect(run.evo).toBe(1)
    run.pool = 30_000
    wait(w, 1)
    expect(run.evo).toBe(1)
    const more = pool(199_900, 2, { open: true })
    hurtFoe(more.w, more.foe, { damage: 1e6, quiet: true })
    expect(more.run).toMatchObject({ evo: 3, open: true })
    expect(more.run.pool).toBeGreaterThan(200_000)
    absorb(more.w, 5_000_000)
    expect(more.run.pool).toBe(POOL_CAP)
    expect(POOL_CAP).toBe(1_000_000)
  })

  it('drinks from living enemies at every stage, and reaches further with every one', () => {
    const taken = (evo: number) => {
      // Below 100,000 the second stage stays the second stage
      const life = evo === 1 ? 90_000 : 120_000
      const { run, w, foe } = pool(life, evo, { open: true })
      Object.assign(foe, { hp: 1e6, maxHp: 1e6 })
      wait(w, 60)
      expect(foe.hp).toBeLessThan(1e6)
      return run.pool - life
    }
    expect(taken(1)).toBeGreaterThan(-PER_SECOND[1] - 2 * PER_HEALTH[1] * MENDS[1])
    // Far hungrier from 100,000 on, but what it drinks makes up for some of it
    expect(taken(2)).toBeGreaterThan(-PER_SECOND[2])
    expect(PER_SECOND[2]).toBeGreaterThan(PER_SECOND[1] * 4)
    for (const i of [1, 2, 3]) expect(PER_HEALTH[i]).toBeLessThan(PER_HEALTH[i - 1]!)
    expect(focusOn(1)).toBeGreaterThan(focusOn(2))
    expect(focusOn(3)).toBeGreaterThan(focusOn(4))
    expect(focusOn(20)).toBe(1)
    for (const i of [1, 2, 3]) {
      expect(gardens[i]!.reach).toBeGreaterThan(gardens[i - 1]!.reach)
      expect(gardens[i]!.drinks).toBeGreaterThan(gardens[i - 1]!.drinks)
    }
  })

  it('never falls below 150,000 in the final form, whose garden can’t be closed', () => {
    const { run, w, foe } = pool(150_050, 3, { open: true, hp: 10 })
    foe.x += 5000
    wait(w, 200)
    expect(run).toMatchObject({ pool: POOL_FLOOR, open: true })
    // Its button does something else by then
    wait(w, 200, SPECIAL)
    expect(run.open).toBe(true)
  })

  it('brings the player back once a level in the final form', () => {
    const { run, w } = pool(180_000, 3, { open: true })
    hurtPlayer(w, 1e6, w.player.x + 50)
    expect(run.hp).toBe(Math.round(w.stats.maxHp * 0.5))
    w.player.safe = 0
    hurtPlayer(w, 1e6, w.player.x + 50)
    expect(w.player.state).toBe('dead')
  })

  it('makes the final form faster', () => {
    const far = (evo: number) => {
      const { w, foe } = pool(180_000, evo)
      foe.x += 5000
      const from = w.player.x
      wait(w, 60, RIGHT)
      return w.player.x - from
    }
    expect(far(3)).toBeGreaterThan(far(2) * 1.2)
    const slashes = (evo: number) => {
      const { w, foe } = pool(180_000, evo)
      foe.x += 5000
      let count = 0
      for (let i = 0; i < 300; i++) {
        step(w, i % 4 < 2 ? SLASH : 0)
        count += w.events.filter(({ type }) => type === 'slash').length
      }
      return count
    }
    expect(slashes(3)).toBeGreaterThan(slashes(2) * 1.2)
  })

  /** Uses a technique once, at a stage of the garden, with sturdy enemies near and far. */
  const used = (realms: RealmId[], evo: number, button: number, ticks = 420, prepare: (w: World) => void = () => {}) => {
    const { run, w, foe } = pool(180_000, evo, { realms })
    addFoe(w, 'brute', w.player.x + 600)
    for (const one of w.foes) Object.assign(one, { state: 'walk', rest: 9999, hp: 1e6, maxHp: 1e6 })
    prepare(w)
    const seen = { slashes: [] as number[], blinded: 0, cracked: 0, slowed: 0, stunned: 0, wait: Infinity }
    for (let i = 0; i < ticks; i++) {
      step(w, i < 3 ? button : 0)
      for (const event of w.events) if (event.type === 'burst' && event.kind === 'collapse') seen.slashes.push(event.r)
      for (const status of ['blinded', 'cracked', 'slowed', 'stunned'] as const) seen[status] = Math.max(seen[status], foe.status[status])
      if (i === 200) seen.wait = w.player.cooldowns[1]
    }
    return { ...seen, run, w, foe, hurt: w.foes.reduce((sum, one) => sum + 1e6 - one.hp, 0) }
  }

  it('wraps around the player for one round slash from 100,000 life on, Awakened or not, and never before', () => {
    const slashes = (realms: RealmId[]) => [0, 1, 2, 3].map((evo) => used(realms, evo, SECONDARY).slashes.length)
    expect(slashes([])).toEqual([0, 0, 1, 1])
    expect(slashes(['magatsumi-1'])).toEqual([0, 0, 1, 1])
    expect(slashes(['magatsumi-1-b'])).toEqual([0, 0, 3, 3])
    const [first, second, third] = used(['magatsumi-1-b'], 2, SECONDARY).slashes
    expect(second).toBeGreaterThan(first!)
    expect(third).toBeGreaterThan(second!)
  })

  it.each(['magatsumi-0', 'magatsumi-0-b', 'magatsumi-1', 'magatsumi-1-b'] as const)('lets %s start out weak and grow with the first three stages', (id) => {
    const hurt = [0, 1, 2].map((evo) => used([id], evo, id.startsWith('magatsumi-0') ? PRIMARY : SECONDARY).hurt)
    expect(hurt[1]).toBeGreaterThan(hurt[0]!)
    expect(hurt[2]).toBeGreaterThan(hurt[1]! * 1.5)
  })

  it('adds side effects in the last stage, rather than harder hits', () => {
    const both = (realms: RealmId[], button: number, prepare?: (w: World) => void) => [2, 3].map((evo) => used(realms, evo, button, 420, prepare)) as [ReturnType<typeof used>, ReturnType<typeof used>]
    const darts = both([], PRIMARY)
    expect(darts[0].blinded).toBe(0)
    expect(darts[1].blinded).toBeGreaterThan(100)
    const rush = both([], SECONDARY)
    expect([rush[0].slowed, rush[0].cracked]).toEqual([0, 0])
    expect(Math.min(rush[1].slowed, rush[1].cracked)).toBeGreaterThan(200)
    expect(both(['magatsumi-0'], PRIMARY).map(({ blinded }) => blinded > 0)).toEqual([false, true])
    const wings = both(['magatsumi-0-b'], PRIMARY)
    expect(wings[0].slowed).toBe(0)
    expect(wings[1].slowed).toBeGreaterThan(200)
    const coil = both(['magatsumi-1'], SECONDARY)
    expect(coil[0].cracked).toBe(0)
    expect(coil[1].cracked).toBeGreaterThan(250)
    const endless = both(['magatsumi-1-b'], SECONDARY)
    expect(endless[1].stunned).toBeGreaterThan(endless[0].stunned)
    expect(endless[1].wait).toBeLessThan(endless[0].wait)
  })

  it('Iron Coil: its shell softens hits, heals for them in the last stage, and the slash is harder for each', () => {
    const after = (hits: number, evo: number) => {
      const { run, w, foe } = pool(180_000, evo, { realms: ['magatsumi-1'] })
      Object.assign(foe, { hp: 1e6, maxHp: 1e6 })
      let hurt = 0
      let healed = 0
      for (let i = 0; i < 420; i++) {
        step(w, i < 3 ? SECONDARY : 0)
        if (i >= 100 && i < 100 + hits) {
          w.player.safe = 0
          run.hp = 50
          hurtPlayer(w, 2, w.player.x + 50)
          healed = Math.max(healed, run.hp - 50)
        }
        for (const event of w.events) if (event.type === 'hit') hurt = Math.max(hurt, event.amount)
      }
      return { hurt, healed }
    }
    expect(after(10, 2).hurt / after(0, 2).hurt).toBeCloseTo(2, 1)
    expect(after(20, 2).hurt).toBe(after(10, 2).hurt)
    expect(after(1, 2).healed).toBe(0)
    expect(after(1, 3).healed).toBeGreaterThan(0)
  })

  it('slashes as far up as to the sides once it wraps around the player', () => {
    const hit = (x: number, y: number) => {
      const { w, foe } = pool(180_000, 2)
      Object.assign(foe, { hp: 1e6, maxHp: 1e6, x: 9000 })
      for (let i = 0; i < 60; i++) {
        // Held in place, so that neither the ring nor a fall moves it
        Object.assign(foe, { x: w.player.x + x, y, vx: 0, vy: 0 })
        step(w, i < 3 ? SECONDARY : 0)
      }
      return foe.hp < 1e6 - 100
    }
    expect([hit(430, 0), hit(-430, 0), hit(0, 430), hit(300, 300)]).toEqual([true, true, true, true])
    expect([hit(560, 0), hit(0, 560), hit(430, 430)]).toEqual([false, false, false])
  })

  it('breaks arrows with the wreath of the last stage', () => {
    const arrow = (w: World) => void w.shots.push({ key: 999, kind: 'arrow', mine: false, x: w.player.x + 200, y: 400, vx: 0, vy: 0, w: 12, h: 8, gravity: 0, damage: 20, life: 300, wait: 0, pierce: false, from: null, struck: [] })
    const left = (evo: number) => used([], evo, SECONDARY, 60, arrow).w.shots.some(({ key }) => key === 999)
    expect([left(2), left(3)]).toEqual([true, false])
  })

  it('lets the Awakened garden spread with every stage, and cover the field only in the last', () => {
    const reaches = ([0, 1, 2, 3] as const).map((evo) => gardenReach(pool(20_000, evo, { realms: ['magatsumi-2'] }).w))
    expect(reaches).toEqual([...reaches].sort((a, b) => a - b))
    for (const [evo, { reach }] of gardens.entries()) expect(reaches[evo]).toBeGreaterThan(reach)
    expect(reaches[2]).toBeLessThan(1000)
    expect(reaches[3]).toBeGreaterThan(2000)
  })

  it('strengthens the other two techniques with every stage, and the last one costs life', () => {
    for (const [button, cost] of [[PRIMARY, costs[0]], [SECONDARY, costs[1]]] as const) {
      const used = (evo: number, life = 120_000) => {
        const { run, w, foe } = pool(life, evo)
        Object.assign(foe, { hp: 1e6, maxHp: 1e6 })
        for (let i = 0; i < 150; i++) step(w, i < 3 ? button : 0)
        return { hurt: 1e6 - foe.hp, cost: life - run.pool }
      }
      const [weak, middle, full] = [used(0), used(1), used(2)]
      expect(middle.hurt).toBeGreaterThan(weak.hurt)
      expect(full.hurt).toBeGreaterThan(middle.hurt)
      expect([weak.cost, middle.cost, full.cost]).toEqual([0, 0, cost])
      // Too little life for the last stage: the one before has to do
      expect(used(2, 300).cost).toBe(0)
      expect(used(2, 300).hurt).toBeGreaterThan(0)
    }
  })
})

describe('debuffs', () => {
  it('lightning zaps: it hurts again and again, and halts for a moment each time', () => {
    const { w, foe } = duel('kuregumo')
    Object.assign(foe, { hp: 1e6, maxHp: 1e6 })
    for (let i = 0; i < 40 && foe.status.zapped === 0; i++) step(w, i < 3 ? PRIMARY : 0)
    expect(foe.status.zapped).toBeGreaterThan(0)
    wait(w, 25)
    let jolts = 0
    let halts = 0
    for (let i = 0; i < 90; i++) {
      const before = foe.hp
      step(w, 0)
      if (foe.hp < before) jolts++
      if (foe.status.stunned > 0) halts++
    }
    expect(jolts).toBe(5)
    expect(halts).toBe(5)
  })

  /** A sturdy enemy for Stormcoil, and what a hit takes from someone. */
  const storm = () => {
    const made = duel('kuregumo')
    Object.assign(made.foe, { hp: 1e6, maxHp: 1e6 })
    return made
  }
  const lost = (foe: { hp: number }, act: () => void) => {
    const before = foe.hp
    act()
    return before - foe.hp
  }

  it('Drenched slows, and makes every other effect hurt more', () => {
    const burnt = (drenched: number) => {
      const { w, foe } = storm()
      Object.assign(foe.status, { burning: 60, drenched })
      return lost(foe, () => wait(w, 60))
    }
    expect(burnt(200)).toBeCloseTo(burnt(0) * DRENCHED, -1)
    expect(burnt(200)).toBeGreaterThan(burnt(0))
    const walked = (drenched: number) => {
      const { w, foe } = storm()
      foe.x = w.player.x + 900
      foe.status.drenched = drenched
      const { x } = foe
      wait(w, 60)
      return Math.abs(foe.x - x)
    }
    expect(walked(200)).toBeLessThan(walked(0) * 0.8)
  })

  it('a zap in ice shatters it harder and leaves cracks, which count for that very blow', () => {
    for (const first of ['ice', 'zap']) {
      const { w, foe } = storm()
      const plain = lost(foe, () => hurtFoe(w, foe, { damage: CRACKS.damage, quiet: true }))
      const took = lost(foe, () => {
        if (first === 'ice') chill(w, foe, 100)
        zap(w, foe)
        if (first === 'zap') chill(w, foe, 100)
      })
      expect(took / plain).toBeCloseTo(1 + CRACKS.more, 1)
      expect(foe.status.cracked).toBeGreaterThan(0)
      expect(foe.status.frozen).toBe(0)
      const whole = storm()
      const usual = lost(whole.foe, () => hurtFoe(whole.w, whole.foe, { damage: 100, quiet: true }))
      expect(lost(foe, () => hurtFoe(w, foe, { damage: 100, quiet: true }))).toBeGreaterThan(usual * 1.1)
    }
  })

  it('Drenched keeps ice for longer, and it survives a zap', () => {
    const { w, foe } = storm()
    chill(w, foe, 100)
    const dry = foe.status.frozen
    foe.status.frozen = 0
    afflict(foe, 'drenched', 300)
    chill(w, foe, 100)
    expect(foe.status.frozen).toBeGreaterThan(dry * 1.4)
    zap(w, foe)
    expect(foe.status.cracked).toBeGreaterThan(0)
    expect(foe.status.frozen).toBeGreaterThan(0)
    // Not again at once
    expect(lost(foe, () => zap(w, foe))).toBe(0)
  })

  it('a zap in water hurts more, and spreads hits to those close by', () => {
    const jolt = (drenched: number) => {
      const { w, foe } = storm()
      Object.assign(foe.status, { zapped: ZAPS.every, drenched })
      return lost(foe, () => wait(w, 1))
    }
    expect(jolt(100)).toBeGreaterThanOrEqual(jolt(0) * 2)
    const shared = (statuses: object, away: number) => {
      const { w, foe } = storm()
      addFoe(w, 'brute', foe.x + away)
      const other = w.foes[1]!
      Object.assign(other, { state: 'walk', rest: 9999, hp: 1e6, maxHp: 1e6 })
      Object.assign(foe.status, statuses)
      return lost(other, () => hurtFoe(w, foe, { damage: 100 }))
    }
    expect(shared({ zapped: 50, drenched: 50 }, 100)).toBeGreaterThan(20)
    expect(shared({ zapped: 50, drenched: 50 }, CONDUCTS.reach + 50)).toBe(0)
    expect(shared({ zapped: 50 }, 100)).toBe(0)
  })

  it.each([['kuregumo', 'soaked'], ['kuregumo', 'drenched'], ['kuregumo', 'zapped'], ['kuregumo', 'frozen'], ['kumeyuri', 'drunk'], ['tobimune', 'marked']] as const)('%s: %s enemies hit weaker', (blade, status) => {
    const hurt = (ticks: number) => {
      const { run, w, foe } = duel(blade)
      foe.status[status] = ticks
      return lost(run, () => hurtPlayer(w, 40, foe.x, foe))
    }
    // Hits are whole numbers
    expect(Math.abs(hurt(100) - hurt(0) * (blade === 'kuregumo' ? 0.75 : blade === 'tobimune' ? 0.85 : 0.5))).toBeLessThanOrEqual(0.5)
  })

  it('every blade but Thornswarm heals by itself, more with every third level', () => {
    expect([1, 3, 6, 9].map(regenAt)).toEqual([1, 1.5, 2, 2.5])
    for (const blade of blades) {
      const { run, w, foe } = duel(blade, (it) => Object.assign(it, { hp: 20, pool: 0 }))
      foe.x += 5000
      wait(w, 60)
      expect(run.hp - 20).toBeCloseTo(blade === 'magatsumi' ? 0 : 1, 1)
    }
  })

  it('drunk enemies hit each other', () => {
    const { w, foe } = duel('kumeyuri')
    w.player.x = foe.x - 600
    addFoe(w, 'blade', foe.x + 50)
    addFoe(w, 'blade', foe.x - 50)
    for (const one of w.foes) Object.assign(one, { state: 'walk', rest: 5, hp: 5000, maxHp: 5000 })
    const hurt = () => w.foes.some(({ hp }) => hp < 5000)
    const played = (drunk: number) => {
      for (let i = 0; i < 400 && !hurt(); i++) {
        for (const one of w.foes) one.status.drunk = drunk
        w.player.safe = 9
        step(w, 0)
      }
      return hurt()
    }
    expect(played(0)).toBe(false)
    expect(played(100)).toBe(true)
  })

  it.each(['drunk', 'zapped', 'blinded'] as const)('%s counts for the cards about helpless enemies', (status) => {
    const taken = (on: boolean) => {
      const { w, foe } = duel('koyoi', (run) => (run.techniques = ['shatter']))
      if (on) foe.status[status] = 100
      const before = foe.hp
      hurtFoe(w, foe, { damage: 20 })
      return before - foe.hp
    }
    expect(taken(true)).toBeGreaterThan(taken(false) * 1.2)
  })
})

describe('what counts as a parry or a dash', () => {
  it('a guard that stops an attack sets off the cards about parrying, but not for every arrow of a rain', () => {
    const { run, w, foe } = duel('enten', (r) => (r.techniques = ['second-wind', 'still-water', 'riposte']))
    run.hp = 20
    w.player.guard = 40
    hurtPlayer(w, 10, w.player.x + 50)
    const after = run.hp
    expect(after).toBeGreaterThan(20)
    expect(foe.status.slowed).toBeGreaterThan(0)
    expect(w.player.riposte).toBeGreaterThan(0)
    hurtPlayer(w, 10, w.player.x + 50)
    expect(run.hp).toBe(after)
  })

  it('so does the ice that lets nothing through', () => {
    const { run, w } = duel('kuregumo', (r) => (r.techniques = ['second-wind']))
    run.hp = 20
    w.player.rime = 100
    hurtPlayer(w, 10, w.player.x + 50)
    expect(run.hp).toBeGreaterThan(20)
  })

  it('a technique that carries the player across sets off the cards about dashing', () => {
    const { w } = duel('tobimune', (r) => (r.techniques = ['long-shadow']))
    let shadow = false
    for (let i = 0; i < 30; i++) {
      step(w, i < 3 ? PRIMARY : 0)
      shadow ||= w.shots.some(({ kind }) => kind === 'shadow')
    }
    expect(shadow).toBe(true)
    expect(w.player.quills).toBeGreaterThan(0)
  })

  it('Long Shadow cuts along the whole dash, half a second after it', () => {
    const { w, foe } = duel('enten', (r) => (r.techniques = ['long-shadow']))
    foe.hp = foe.maxHp = 1e5
    foe.x = w.player.x + 2000
    const from = w.player.x
    let ended = 0
    let struck = 0
    for (let i = 0; i < 90 && !struck; i++) {
      step(w, i === 0 ? DASH | RIGHT : 0)
      foe.rest = 1e5
      foe.x = (from + w.player.x) / 2
      if (w.player.state === 'dash') ended = i
      if (foe.hp < 1e5) struck = i
    }
    expect(struck - ended).toBeGreaterThanOrEqual(28)
    expect(struck - ended).toBeLessThanOrEqual(33)
  })

  it('and misses whoever stands past its end', () => {
    const { w, foe } = duel('enten', (r) => (r.techniques = ['long-shadow']))
    foe.hp = foe.maxHp = 1e5
    for (let i = 0; i < 90; i++) {
      step(w, i === 0 ? DASH | RIGHT : 0)
      foe.rest = 1e5
      if (i < 20) foe.x = w.player.x + 300
    }
    expect(foe.hp).toBe(1e5)
  })
})

describe('the normal attack', () => {
  it('gets a level on every second one of the player’s, and is back to its usual strength at level 3', () => {
    expect([1, 2, 3, 4, 6, 17, 18, 60].map(slashLevel)).toEqual([0, 1, 1, 2, 3, 8, SLASH_CAP, SLASH_CAP])
    expect(slashGrowth(3)).toBe(100)
    const taken = (grade: number) => {
      const { w, foe } = duel('enten', (run) => void (run.grade = grade))
      foe.hp = foe.maxHp = 1e6
      let cuts = 0
      for (let i = 0; i < 900; i++) {
        foe.x = w.player.x + 70
        step(w, i % 6 < 3 ? SLASH : 0)
        cuts += w.events.filter(({ type }) => type === 'slash').length
      }
      return { cuts, damage: 1e6 - foe.hp }
    }
    const [early, late] = [taken(1), taken(18)]
    expect(late.cuts).toBeGreaterThan(early.cuts * 1.2)
    expect(late.damage).toBeGreaterThan(early.damage * 2)
  })

  it('charges 10% faster and hits harder with every level, the quick draws a little less so', () => {
    for (const blade of blades.filter((id) => id !== 'enten')) {
      const [first, next] = [chargeOf(blade, 0), chargeOf(blade, 1)]
      expect(next.ticks / first.ticks).toBeCloseTo(0.9, 1)
      expect(next.power / first.power).toBeCloseTo(first.style === 'flash' ? 1.06 : 1.1)
    }
  })

  it('lets go of its charge in the way that belongs to each blade', () => {
    const at = (blade: Blade, level = 0) => {
      const { style, ticks, power } = chargeOf(blade, level)
      return [style, ticks / 60, power]
    }
    for (const blade of ['kuregumo', 'enten'] as const) expect(at(blade)).toEqual(['draw', 170 / 60, 3.7])
    for (const blade of ['tobimune', 'kumeyuri'] as const) expect(at(blade)).toEqual(['flash', 1.8, 3.5])
    expect(at('magatsumi')).toEqual(['draw', 2.1, 3.9])
    // Palebloom's is a flurry: sooner than the slow ones, later than the quick ones
    expect(at('koyoi')).toEqual(['flurry', 2.6, 4.9])
    // Inkwater learns the special one, and Thornswarm gets faster with its garden
    expect([FLASH_FROM - 1, FLASH_FROM].map((level) => chargeOf('enten', level).style)).toEqual(['draw', 'flash'])
    const speeds = ([0, 1, 2, 3] as const).map((evo) => chargeOf('magatsumi', 0, evo).speed)
    expect([...speeds].sort((a, b) => a - b)).toEqual(speeds)
    expect(new Set(speeds).size).toBe(4)
    expect(speeds[0]).toBeGreaterThan(chargeOf('kuregumo', 0).speed)
    expect(chargeText('kuregumo', 0)).toContain('2.8 seconds, for 370% damage')
  })
})

describe('a charged attack', () => {
  it('hardly slows the player down while it gathers', () => {
    const walks = (keys: number) => {
      const w = createWorld(startRun('kuregumo', 1))
      w.foes = []
      let n = 0
      if (keys & SLASH) while (w.player.state !== 'charge' && n++ < 120) step(w, SLASH)
      const from = w.player.x
      for (let i = 0; i < 60; i++) step(w, keys)
      return w.player.x - from
    }
    const share = walks(RIGHT | SLASH) / walks(RIGHT)
    expect(share).toBeGreaterThan(0.7)
    expect(share).toBeLessThan(0.9)
  })

  /** Holds slash for this long once the charge has begun, then lets go and waits until it is over. */
  const charged = (blade: Blade, held: number, after = 80, away = 95) => {
    const { run, w, foe } = duel(blade)
    foe.x = w.player.x + 3000
    let n = 0
    while (w.player.state !== 'charge' && n++ < 120) step(w, SLASH)
    expect(w.player.state).toBe('charge')
    wait(w, held, SLASH)
    const from = w.player.x
    Object.assign(foe, { x: from + away, y: 0, hp: 1e6, maxHp: 1e6, vx: 0 })
    foe.shield = 0
    step(w, 0)
    const state = w.player.state
    wait(w, after)
    return { run, w, state, went: w.player.x - from, took: 1e6 - foe.hp }
  }

  it.each(blades)('%s: hits harder and goes further the longer it is held', (blade) => {
    const { ticks } = chargeOf(blade, 0)
    const [short, long] = [charged(blade, Math.round(ticks / 3)), charged(blade, ticks + 5)]
    expect(short.state).toBe('draw')
    expect(short.took).toBeGreaterThan(0)
    expect(long.took).toBeGreaterThan(short.took * 1.4)
    // With nobody on the way
    const [near, far] = [charged(blade, Math.round(ticks / 3), 80, 3000), charged(blade, ticks + 5, 80, 3000)]
    expect(far.went).toBeGreaterThan(near.went * 1.2)
  })

  describe('Palebloom’s flurry', () => {
    const rushed = (held: number, away: number, blade: Blade = 'koyoi') => {
      const { w, foe } = duel(blade)
      foe.x = w.player.x + 3000
      while (w.player.state !== 'charge') step(w, SLASH)
      wait(w, held, SLASH)
      const from = w.player.x
      Object.assign(foe, { x: from + away, y: 0, hp: 1e6, maxHp: 1e6, shield: 0 })
      const hits: number[] = []
      let [cuts, pushed, near] = [0, 0, Infinity]
      for (let i = 0; i < 90; i++) {
        step(w, 0)
        // The furthest it flies, before it walks back
        pushed = Math.max(pushed, foe.x - from - away)
        if (cuts > 0) near = Math.min(near, foe.x - w.player.x)
        for (const event of w.events) {
          if (event.type === 'hit') hits.push(event.amount)
          if (event.type === 'cut') cuts++
        }
      }
      return { hits, cuts, took: 1e6 - foe.hp, went: w.player.x - from, pushed, near }
    }
    const { ticks } = chargeOf('koyoi', 0)

    it('moves forward with five thrusts, and further the longer it was held', () => {
      const [short, full] = [rushed(30, 3000), rushed(ticks, 3000)]
      expect([short.cuts, full.cuts]).toEqual([FLURRY.cuts, FLURRY.cuts])
      expect(full.went).toBeGreaterThan(260)
      expect(short.went).toBeGreaterThan(120)
      expect(full.went).toBeGreaterThan(short.went * 1.4)
    })

    it.each([60, 90, 120])('lands every thrust on an enemy %i ahead, the first one hardest, and throws them back with the last', (away) => {
      const { hits, pushed } = rushed(ticks, away)
      expect(hits).toHaveLength(FLURRY.cuts)
      expect(hits[0]).toBe(Math.max(...hits))
      expect(hits[0]).toBeGreaterThan(hits[1]! * 2)
      expect(pushed).toBeGreaterThan(15)
    })

    it.each([150, 240, 320])('stops in front of an enemy %i ahead instead of running into them', (away) => {
      const { near, hits } = rushed(ticks, away)
      expect(near).toBeGreaterThan(60)
      expect(hits).toHaveLength(FLURRY.cuts)
    })

    it('does a good quarter more than Emberwing’s charged attack in all', () => {
      const one = rushed(chargeOf('tobimune', 0).ticks, 110, 'tobimune').took
      expect(rushed(ticks, 110).took / one).toBeGreaterThan(1.2)
      expect(rushed(ticks, 110).took / one).toBeLessThan(1.4)
    })
  })

  it('is nothing after a mere moment', () => {
    const { state, took } = charged('kuregumo', 2)
    expect(state).not.toBe('draw')
    expect(took).toBe(0)
  })

  it('crosses its whole distance almost at once for Emberwing and Nightrevel, and slower than a dash for Stormcoil', () => {
    for (const blade of ['tobimune', 'kumeyuri'] as const) expect(charged(blade, 110, 14, 3000).went).toBeGreaterThan(400)
    const slow = charged('kuregumo', 150, 6).went
    expect(slow).toBeLessThan(120)
  })

  it('counts as a dash: nothing hits on the way, and cards about dashing go off', () => {
    const { run, w, foe } = duel('kuregumo', (r) => void (r.techniques = ['long-shadow']))
    foe.x = w.player.x + 3000
    while (w.player.state !== 'charge') step(w, SLASH)
    wait(w, 100, SLASH)
    Object.assign(foe, { x: w.player.x + 80 })
    step(w, 0)
    wait(w, 6)
    expect(w.player.state).toBe('draw')
    expect(hurtPlayer(w, 50, 0)).toBe(false)
    expect(run.hp).toBe(w.stats.maxHp)
    let shadow = false
    for (let i = 0; i < 60; i++) {
      step(w, 0)
      shadow ||= w.shots.some(({ kind }) => kind === 'shadow')
    }
    expect(shadow).toBe(true)
  })

  it('Thornswarm cuts twice in its final form, harder with the first', () => {
    const cuts = (evo: 2 | 3) => {
      const { ticks } = chargeOf('magatsumi', 0, evo)
      const { w, foe } = duel('magatsumi', (run) => Object.assign(run, { evo, pool: 150_000 }))
      foe.x = w.player.x + 3000
      while (w.player.state !== 'charge') step(w, SLASH)
      wait(w, ticks + 5, SLASH)
      Object.assign(foe, { x: w.player.x + 110, y: 0, hp: 1e6, maxHp: 1e6, shield: 0 })
      const took: number[] = []
      for (let i = 0; i < 40; i++) {
        step(w, 0)
        for (const event of w.events) if (event.type === 'hit' && event.slash) took.push(event.amount)
      }
      return took
    }
    const [once, twice] = [cuts(2), cuts(3)]
    expect(once).toHaveLength(1)
    expect(twice).toHaveLength(2)
    for (const cut of twice) expect(cut / once[0]!).toBeCloseTo(REND[twice.indexOf(cut)]! * GROWN.strength, 1)
  })

  it('Thornswarm hits harder with every awakening, but only in its final form', () => {
    const hit = (evo: 2 | 3, realms: RealmId[]) => {
      const { w, foe } = duel('magatsumi', (run) => Object.assign(run, { evo, realms, pool: 150_000 }))
      Object.assign(foe, { hp: 1e6, maxHp: 1e6, shield: 0 })
      hurtFoe(w, foe, { damage: 1000, quiet: true })
      return 1e6 - foe.hp
    }
    const all: RealmId[] = ['magatsumi-0', 'magatsumi-1', 'magatsumi-2']
    expect(hit(2, all)).toBe(hit(2, []))
    expect(hit(3, all) / hit(3, [])).toBeCloseTo(1 + 3 * GROWN.awakened, 2)
  })

  it('gives the final form more health, and more with more life in the pool', () => {
    const { run, w } = duel('magatsumi', (r) => Object.assign(r, { evo: 2, pool: 150_000 }))
    const [full, left] = [w.stats.maxHp, run.hp]
    absorb(w, 10_000)
    expect([w.stats.maxHp - full, run.hp - left]).toEqual([0, 0])
    absorb(w, 40_000)
    expect(run.evo).toBe(3)
    expect([w.stats.maxHp - full, run.hp - left]).toEqual([GROWN.health, GROWN.health])
    run.pool = POOL_CAP
    expect(createWorld(structuredClone(run)).stats.maxHp - full).toBe(GROWN.health + GROWN.healthier)
    // It follows the pool within a fight, up and down, and never leaves more health than fits
    wait(w, 24)
    expect(w.stats.maxHp - full).toBeGreaterThanOrEqual(GROWN.health + GROWN.healthier - 1)
    run.hp = w.stats.maxHp
    run.pool = POOL_FLOOR
    wait(w, 24)
    expect(w.stats.maxHp - full).toBe(GROWN.health)
    expect(run.hp).toBeLessThanOrEqual(w.stats.maxHp)
    expect(GROWN.bosses).toBeGreaterThan(GROWN.awakened)
  })

  it('goes on growing past 200,000 life, with less for every step', () => {
    const at = [200_000, 400_000, 600_000, 800_000, 1_000_000]
    for (const of of [poolStrength, poolShield, grownHealth, grownSkills, (pool: number) => mendsAt(3, 1, pool)]) {
      const gains = at.slice(1).map((pool, i) => of(pool) - of(at[i]!))
      for (const [i, gain] of gains.entries()) {
        expect(gain).toBeGreaterThan(0)
        if (i) expect(gain).toBeLessThan(gains[i - 1]!)
      }
      expect(of(2_000_000)).toBe(of(POOL_CAP))
      // Right after the last evolution there is nothing of it yet
      expect(of(200_001)).toBeCloseTo(of(200_000), 2)
    }
    const hit = (pool: number, from: 1 | null) => {
      const { w, foe } = duel('magatsumi', (run) => Object.assign(run, { evo: 3, pool }))
      Object.assign(foe, { hp: 1e7, maxHp: 1e7, shield: 0 })
      w.from = from
      hurtFoe(w, foe, { damage: 10_000, quiet: true })
      return 1e7 - foe.hp
    }
    expect(hit(POOL_CAP, null)).toBeGreaterThan(hit(200_000, null))
    // Techniques gain the most
    expect(hit(POOL_CAP, 1) / hit(200_000, 1)).toBeGreaterThan((hit(POOL_CAP, null) / hit(200_000, null)) * 1.1)
  })

  it('Palebloom hits as if it had no health left after a parry or a dash through an attack, but not after a plain dash', () => {
    const { run, w, foe } = duel('koyoi')
    Object.assign(foe, { hp: 1e6, maxHp: 1e6, shield: 0 })
    const hit = () => {
      const before = foe.hp
      hurtFoe(w, foe, { damage: 1000, quiet: true })
      return before - foe.hp
    }
    const usual = hit()
    w.player.state = 'dash'
    w.player.safe = 10
    expect(hit()).toBe(usual)
    run.hp -= 50
    const left = run.hp
    expect(hurtPlayer(w, 20, foe.x, foe)).toBe(false)
    expect(run.hp - left).toBeCloseTo(w.stats.maxHp * BORROWS.heals, 5)
    // The same attack counts once
    hurtPlayer(w, 20, foe.x, foe)
    expect(run.hp - left).toBeCloseTo(w.stats.maxHp * BORROWS.heals, 5)
    run.hp = w.stats.maxHp
    expect(hit() / usual).toBeCloseTo(1 + BORROWS.most, 2)
    w.player.borrowed = 0
    Object.assign(w.player, { state: 'block', step: 1, t: 1, safe: 0 })
    expect(hurtPlayer(w, 20, foe.x, foe)).toBe(true)
    expect(w.player.borrowed).toBe(BORROWS.lasts)
    // No other blade gets it
    const other = duel('enten')
    Object.assign(other.w.player, { state: 'dash', safe: 10 })
    hurtPlayer(other.w, 20, other.foe.x, other.foe)
    expect(other.w.player.borrowed).toBe(0)
  })

  it("lets Palebloom dash out of a cut, three times in a row, and slip through attacks for a while after", () => {
    const dashes = (blade: Blade) => {
      const { w, foe } = duel(blade)
      foe.x = w.player.x + 3000
      w.player.dashes = 0
      // In the very middle of the first cut
      while (w.player.state !== 'slash' || w.player.t < slashes[0]!.from) step(w, SLASH)
      step(w, DASH)
      const early = w.player.dashes === 1
      let most = w.player.dashes
      for (let i = 0; i < 45; i++) {
        step(w, i % 2 ? DASH : 0)
        most = Math.max(most, w.player.dashes)
      }
      return { early, most }
    }
    expect(dashes('koyoi')).toEqual({ early: true, most: 3 })
    expect(dashes('enten')).toEqual({ early: false, most: 1 })

    const { w, foe } = duel('koyoi')
    foe.x = w.player.x + 3000
    step(w, DASH)
    for (let i = 0; i < 16; i++) step(w, 0)
    expect(hurtPlayer(w, 20, w.player.x + 20, foe)).toBe(false)
    expect(w.player.borrowed).toBeGreaterThan(0)
  })

  it('keeps two thirds of its strength through a hit, and ends with a dash', () => {
    const { w, foe } = duel('kuregumo')
    foe.x = w.player.x + 3000
    while (w.player.state !== 'charge') step(w, SLASH)
    wait(w, 90, SLASH)
    const before = w.player.charge
    expect(hurtPlayer(w, 10, 0)).toBe(true)
    expect(w.player.state).toBe('charge')
    expect(w.player.charge).toBeCloseTo((before * 2) / 3, -1)
    wait(w, 12, SLASH)
    step(w, SLASH | DASH)
    expect(w.player.state).toBe('dash')
  })
})

describe('casting on the move', () => {
  /** How far the player gets in 40 ticks of running or sprinting, with or without a cast on the way. */
  const covered = (blade: Blade, button: number, { realms = [] as RealmId[], sprint = false, jump = false } = {}) => {
    const w = createWorld({ ...startRun(blade, 7), realms, gauge: 100 })
    wait(w, 1)
    w.wave = 0
    w.foes = []
    addFoe(w, 'brute', w.player.x + 5000)
    Object.assign(w.foes[0]!, { state: 'walk', rest: 9999 })
    if (sprint) {
      wait(w, 2, RIGHT)
      wait(w, 2)
    }
    wait(w, 20, RIGHT | (jump ? JUMP : 0))
    const { x } = w.player
    wait(w, 2, RIGHT | button)
    const high = w.player.y
    wait(w, 10, RIGHT)
    return { state: w.player.state, far: w.player.x - x, rise: w.player.y - high }
  }

  it.each(blades.filter((blade) => blade !== 'tobimune').flatMap((blade) => [[blade, PRIMARY], [blade, SECONDARY], [blade, SPECIAL]] as const).filter(([blade, button]) => blade !== 'enten' || button !== SECONDARY))('%s, button %i: keeps the pace of a run and of a sprint', (blade, button) => {
    for (const sprint of [false, true]) {
      const cast = covered(blade, button, { sprint })
      expect(cast.state).toBe('cast')
      expect(cast.far).toBeGreaterThanOrEqual(covered(blade, 0, { sprint }).far - 0.5)
    }
  })

  it('doesn’t stop a jump in the air', () => {
    expect(covered('kuregumo', SPECIAL, { jump: true }).rise).not.toBe(0)
  })

  it('still braces for the techniques that wait for a hit', () => {
    const plain = covered('enten', 0).far
    expect(covered('enten', SECONDARY).far).toBeLessThan(plain * 0.9)
    expect(covered('kuregumo', SECONDARY, { realms: ['kuregumo-1-b'] }).far).toBeLessThan(plain * 0.9)
  })
})

describe('reworked techniques', () => {
  it.each(blades)('%s: a hit in the middle of a technique hurts, but doesn’t stop it', (blade) => {
    const { run, w } = duel(blade)
    wait(w, 1, SECONDARY)
    expect(w.player.state).toBe('cast')
    const before = run.hp
    w.player.safe = w.player.guard = 0
    expect(hurtPlayer(w, 10, 0)).toBe(true)
    expect(run.hp).toBeLessThan(before)
    expect(w.player.state).toBe('cast')
    const seen: string[] = []
    for (let i = 0; i < 20; i++) {
      step(w, 0)
      seen.push(...w.events.map(({ type }) => type))
    }
    expect(seen).toContain('cast')
    // It still kills
    w.player.safe = w.player.guard = 0
    w.player.state = 'cast'
    hurtPlayer(w, 1e6, 0)
    expect(w.player.state).toBe('dead')
  })

  it('Thornswarm: the centipede is out in under half the time in its last stage', () => {
    const until = (evo: 1 | 2 | 3) => {
      const { w } = duel('magatsumi', (r) => Object.assign(r, { evo, pool: 200_000 }))
      for (let i = 1; i < 90; i++) {
        step(w, i < 3 ? SECONDARY : 0)
        if (w.events.some((event) => event.type === 'burst' && event.kind === (evo === 1 ? 'mukade' : 'collapse'))) return i
      }
      return Infinity
    }
    // It used to take 58 ticks
    expect(until(3)).toBeLessThan(32)
    expect(until(2)).toBe(until(3))
  })

  it('Thornswarm: each wrap has its own sound, which lands with its slash', () => {
    const heard = (realms: string[], evo: 1 | 2 | 3) => {
      const { w } = duel('magatsumi', (r) => Object.assign(r, { evo, pool: 200_000, realms }))
      const files: string[] = [castFile(w, 1)]
      const due: number[] = []
      const slashes: number[] = []
      for (let i = 1; i < 460; i++) {
        step(w, i < 3 ? SECONDARY : 0)
        for (const event of w.events) {
          if (event.type !== 'burst') continue
          if (event.kind === 'collapse') slashes.push(i)
          if (event.kind !== 'wreath') continue
          files.push(wreathFile(w))
          due.push(i + WREATH.closes + w.hold)
        }
      }
      // Within a tick or two: nobody hears that
      due.forEach((at, i) => expect(Math.abs(at - slashes.slice(-due.length)[i]!)).toBeLessThanOrEqual(2))
      return files
    }
    expect(heard([], 2)).toEqual(['magatsumi-mukade-3'])
    expect(heard(['magatsumi-1-b'], 3)).toEqual(['magatsumi-coil', 'magatsumi-coil-2', 'magatsumi-coil-3'])
    expect(heard(['magatsumi-1'], 2)).toEqual(['magatsumi-mukade-tr', 'magatsumi-iron'])
    // Before they wrap around, both sound as they did
    expect(heard(['magatsumi-1-b'], 1)).toEqual(['magatsumi-mukade'])
  })

  it('Floodwall: sends a wave each way', () => {
    const { w, foe } = duel('kuregumo', (run) => void (run.gauge = 100))
    foe.x = w.player.x + 250
    addFoe(w, 'brute', w.player.x - 250)
    const behind = w.foes[1]!
    Object.assign(behind, { state: 'walk', rest: 9999 })
    for (const one of w.foes) one.hp = one.maxHp = 5000
    for (let i = 0; i < 120; i++) step(w, i < 3 ? SPECIAL : 0)
    for (const one of w.foes) expect(one.hp).toBeLessThan(5000)
  })

  it('Floodwall: takes half the gauge, so a full one is worth two', () => {
    expect(blades.filter((blade) => gaugeOf(blade) === 50)).toEqual(['kuregumo'])
    const { w, foe } = duel('kuregumo', (run) => void (run.gauge = 60))
    foe.x += 5000
    wait(w, 3, SPECIAL)
    expect(w.player.state).toBe('cast')
    expect(w.player.gauge).toBe(10)
    wait(w, 60)
    wait(w, 3, SPECIAL)
    expect(w.player.state).not.toBe('cast')
  })

  it('Frostlock: stops what flies above it, and runs both ways from level 5', () => {
    const cast = (level: number) => {
      const { w, foe } = duel('kuregumo', (run) => trained(run, level))
      foe.x += 5000
      addShot(w, { kind: 'arrow', x: w.player.x + 170, y: 60, vx: -1, vy: 0, w: 20, h: 6, damage: 20, life: 400, mine: false })
      wait(w, 3, SECONDARY)
      const { x } = w.player
      wait(w, 30)
      const spikes = w.shots.filter((shot) => shot.kind === 'spike')
      return { behind: spikes.some((shot) => shot.x < x), far: Math.max(...spikes.map((shot) => shot.x - x)), arrow: w.shots.find((shot) => shot.kind === 'arrow'), w }
    }
    const first = cast(1)
    expect(first.arrow!.iced).toBeGreaterThan(0)
    const { x } = first.arrow!
    wait(first.w, 30)
    expect(first.arrow!.x).toBe(x)
    wait(first.w, 120)
    expect(first.w.shots.some((shot) => shot.kind === 'arrow')).toBe(false)
    expect([cast(BOTH_WAYS - 1).behind, cast(BOTH_WAYS).behind]).toEqual([false, true])
    expect(cast(9).far).toBeGreaterThan(first.far)
  })

  it('Skybreak: strikes one more enemy with each level, on every side', () => {
    const struck = (level: number) => {
      const { w } = duel('kuregumo', (run) => trained(run, level))
      w.foes = []
      for (let i = 0; i < 12; i++) addFoe(w, 'brute', w.player.x + (i % 2 ? 1 : -1) * (60 + 25 * i))
      for (const one of w.foes) Object.assign(one, { state: 'walk', rest: 9999, hp: 5000, maxHp: 5000 })
      const { x } = w.player
      wait(w, 3, PRIMARY)
      wait(w, 14)
      const hit = w.foes.filter(({ status }) => status.zapped > 0)
      return { count: hit.length, sides: new Set(hit.map((one) => Math.sign(one.x - x))).size }
    }
    expect(struck(1)).toEqual({ count: strikesAt(1), sides: 2 })
    expect(struck(2)).toEqual({ count: strikesAt(2), sides: 2 })
  })

  it.each([['koyoi', SPECIAL], ['kumeyuri', PRIMARY], ['kumeyuri', SECONDARY]] as const)('%s, button %i: reaches further with each level, until it covers the whole field', (blade, button) => {
    const touched = (level: number, away: number) => {
      const { w, foe } = duel(blade, (run) => Object.assign(trained(run, level), { gauge: 100 }))
      foe.x = w.player.x + away
      Object.assign(foe, { hp: 1e6, maxHp: 1e6 })
      const alone = duel(blade)
      alone.foe.x = alone.w.player.x + away
      wait(w, 3, button)
      wait(w, 60)
      wait(alone.w, 63)
      return foe.hp < 1e6 || Object.values(foe.status).some((left) => left > 0) || Math.abs(foe.x - alone.foe.x) > 5
    }
    expect(touched(1, 900)).toBe(false)
    expect(touched(9, 900)).toBe(true)
    expect(reachAt(200, 9)).toBe(FIELD)
  })

  it('Last Call: brings copies of the player that do 15% of their damage', () => {
    const { w, foe } = duel('kumeyuri', (run) => void (run.gauge = 100))
    Object.assign(foe, { hp: 1e6, maxHp: 1e6 })
    wait(w, 3, SPECIAL)
    wait(w, 60)
    expect(w.clones).toHaveLength(clonesAt(1))
    expect(w.clones.every(({ share }) => share === 0.15)).toBe(true)
    const before = foe.hp
    // The player stands still, so all of this is theirs
    wait(w, 120)
    expect(foe.hp).toBeLessThan(before)
    wait(w, 600)
    expect(w.clones).toHaveLength(0)
    expect(clonesAt(10)).toBeGreaterThan(clonesAt(1))
  })

  it('hurts enemies who are still on their way in from outside the view', () => {
    const { w, foe } = duel('koyoi')
    Object.assign(foe, { state: 'arrive', hp: 500, maxHp: 500 })
    hurtFoe(w, foe, { damage: 20 })
    expect(foe.hp).toBeLessThan(500)
    expect(foe.state).toBe('arrive')
  })

  it('a boss that heals back over half its health goes on fighting', () => {
    const { w } = duel('tobimune')
    w.foes = []
    addFoe(w, 'reed', w.player.x + 200)
    const boss = w.foes[0]!
    // Its bag still holds a string it only plays when it is hurt
    Object.assign(boss, { state: 'walk', rest: 0, line: [], bag: [99], last: 0 })
    expect(() => wait(w, 60)).not.toThrow()
  })

  it('Plumeshift: comes back sooner when it hits someone', () => {
    const left = (away: number) => {
      const { w, foe } = duel('tobimune')
      foe.x = w.player.x + away
      foe.hp = foe.maxHp = 5000
      wait(w, 3, PRIMARY)
      wait(w, 60)
      return w.player.cooldowns[0]
    }
    expect(left(120)).toBeLessThan(left(3000) * 0.7)
  })
})
