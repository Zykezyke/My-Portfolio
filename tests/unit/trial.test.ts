import { describe, expect, it } from 'vitest'
import { bladeNames, type Blade } from '../../src/content/sections'
import { deriveStats, HAND, MAX_TECHNIQUES, noStats, offerCards, REROLLS, statIds, techniqueCardIds, type Owned } from '../../src/features/game/rules/cards'
import { difficultyIds } from '../../src/features/game/rules/difficulty'
import { CARD_CAP, SKILL_CAP, skillsAt } from '../../src/features/game/rules/growth'
import { bosses } from '../../src/features/game/rules/foes'
import { bossFor, levelKind, musicFor, planLevel } from '../../src/features/game/rules/levels'
import { realmCard, realmsLeft, realmsOf } from '../../src/features/game/rules/realms'
import { parseRun } from '../../src/features/game/saves'
import { addFoe } from '../../src/features/game/sim/foes'
import { hurtFoe, hurtPlayer } from '../../src/features/game/sim/combat'
import { DASH, DOWN, JUMP, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, UP, type World } from '../../src/features/game/sim/types'
import { copiesOf, createWorld, needsRoom, nextLevel, offer, reroll, startRun, step, takeCard } from '../../src/features/game/sim/world'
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

describe('cards', () => {
  it('gives less for each copy of a stat, and never passes its cap', () => {
    const at = (edge: number) => deriveStats({ ...noStats(), edge }).damage
    expect(at(1) - at(0)).toBeGreaterThan(at(2) - at(1))
    expect(at(1000)).toBeLessThanOrEqual(2.3)
    expect(deriveStats({ ...noStats(), guard: 1000, focus: 1000 })).toMatchObject({ taken: expect.closeTo(0.5), cooldown: expect.closeTo(0.58) })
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

  it('makes True Realms very rare, until the fifth ability card, which is sure to be one', () => {
    const met = (techniques: Owned['techniques'], realms: Owned['realms'], afterBoss = false) => Array.from({ length: 2000 }, (_, seed) => deal(seed * 7919, { techniques, realms }, afterBoss))
    const share = (...owned: Parameters<typeof met>) => met(...owned).filter((cards) => cards.some(({ type }) => type === 'realm')).length / 2000
    const five = techniqueCardIds.slice(0, MAX_TECHNIQUES)
    const four = five.slice(1)
    expect(share([], [])).toBeLessThan(0.08)
    expect(share([], [], true)).toBeLessThan(0.18)
    expect(share(five.slice(2), [])).toBeLessThan(0.08)
    // With four held, no other new ability can come fifth
    for (const [cards, held] of [...met(four, []).map((c) => [c, four] as const), ...met(four.slice(1), ['koyoi-1-b']).map((c) => [c, four.slice(1)] as const)]) {
      expect(cards.some(({ type }) => type === 'realm')).toBe(true)
      expect(cards.every((card) => card.type !== 'technique' || held.includes(card.id))).toBe(true)
    }
    expect(share(four, ['koyoi-1'])).toBeLessThan(0.08)
    // A run from before this rule
    expect(share(five, [])).toBe(1)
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
      expect(run.hp).toBe(100)
      expect(foe.status.stunned).toBeGreaterThan(0)
      expect(w.player.gauge).toBeGreaterThanOrEqual(12)
    })

    it('only blocks when it is pressed too early', () => {
      const { run, foe } = attacked(30)
      expect(run.hp).toBeLessThan(100)
      expect(run.hp).toBeGreaterThan(85)
      expect(foe.status.stunned).toBe(0)
    })

    it('sends an arrow back', () => {
      const { run, w, foe } = duel('enten')
      arrow(w)
      wait(w, 40, PARRY)
      expect(run.hp).toBe(100)
      expect(foe.hp).toBeLessThan(foe.maxHp)
    })

    it("doesn't block from behind", () => {
      const { run, w } = duel('enten')
      wait(w, 25, PARRY)
      arrow(w, -60)
      wait(w, 20, PARRY)
      expect(run.hp).toBe(80)
    })

    it("can't be had by tapping all the time", () => {
      const { w } = duel('enten')
      let open = 0
      for (let i = 0; i < 600; i++) {
        step(w, i % 6 < 3 ? PARRY : 0)
        if (w.player.state === 'block' && w.player.step === 1 && w.player.t <= 11) open++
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
      expect(attacked(13).foe.status.stunned).toBe(0)
      expect(attacked(13, (r) => void (r.techniques = ['open-palm'])).foe.status.stunned).toBeGreaterThan(0)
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
  // for a boost that has to be called on, Rime for being out of reach
  const apart = ['koyoi-1-b', 'enten-1-b', 'kuregumo-1-b']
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
      const made = duel(id.split('-')[0] as Blade, (r) => Object.assign(r, { realms: [id], gauge: 100, ...more }))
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

    it('Deep Shoal: bursts all over the field, and hits the same enemy for half after the first', () => {
      const { w, foe } = fight('enten-0-b')
      const far = join(w, 700)
      const hits: number[] = []
      for (let i = 0; i < 90; i++) {
        step(w, i < 3 ? PRIMARY : 0)
        for (const event of w.events) if (event.type === 'hit' && event.key === foe.key) hits.push(event.amount)
      }
      expect(hits.length).toBeGreaterThanOrEqual(2)
      expect(hits.slice(1).every((amount) => amount === Math.round(hits[0]! / 2))).toBe(true)
      expect(far.hp).toBeLessThan(5000)
    })

    it('Divine Protection: keeps attacks until it is used again, then multiplies the player’s strength up to 10 times', () => {
      const boosted = (attacks: number) => {
        const { run, w, foe } = fight('enten-1-b')
        wait(w, 10, SECONDARY)
        for (let i = 0; i < attacks; i++) expect(hurtPlayer(w, 20, 0)).toBe(true)
        wait(w, 200)
        expect(run.hp).toBe(100)
        expect(w.player.stored).toBe(Math.min(attacks, 9))
        expect(w.player.boost).toBe(0)
        wait(w, 3, SECONDARY)
        const before = foe.hp
        hurtFoe(w, foe, { damage: 10 })
        const dealt = before - foe.hp
        hurtPlayer(w, 60, 0)
        return { might: w.player.might, dealt, lost: 100 - run.hp, w }
      }
      expect(boosted(1)).toMatchObject({ might: 2, dealt: 20, lost: 30 })
      expect(boosted(3)).toMatchObject({ might: 4, dealt: 40, lost: 15 })
      const { might, dealt, w } = boosted(30)
      expect([might, dealt]).toEqual([10, 100])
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
      expect(run.hp).toBe(100)
      expect(w.player.cooldowns[1]).toBe(full - 180)
      for (let i = 0; i < 20; i++) hurtPlayer(w, 500, 0)
      expect(w.player.cooldowns[1]).toBe(240)
      wait(w, 400)
      hurtPlayer(w, 20, 0)
      expect(run.hp).toBeLessThan(100)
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

    it('Hunting Crows: nothing can touch the player until the feathers strike everyone at once', () => {
      const { run, w, foe } = fight('tobimune-0-b')
      const far = join(w, 700)
      for (let i = 0; i < 70; i++) {
        step(w, i < 3 ? PRIMARY : 0)
        if (i > 6) expect(hurtPlayer(w, 50, 0)).toBe(false)
      }
      expect([run.hp, foe.hp]).toEqual([100, 5000])
      wait(w, 30)
      for (const one of [foe, far]) expect(5000 - one.hp).toBeGreaterThan(130)
    })

    it('Black Fire: grows back all damage, then takes a quarter of what is left', () => {
      const { run, w } = fight('tobimune-2-b', { hp: 80 })
      wait(w, 20, SPECIAL)
      // The special itself is safe until it is out
      w.player.safe = 0
      hurtPlayer(w, 5000, 0)
      expect(w.player.state).not.toBe('dead')
      expect(run.hp).toBeLessThan(5)
      wait(w, 120)
      expect(run.hp).toBeCloseTo(80)
      wait(w, 400)
      expect(w.player.flames).toBe(0)
      expect(run.hp).toBeCloseTo(60)
    })

    it('Black Fire: is still paid for when the level ends first', () => {
      const { run, w } = fight('tobimune-2-b', { hp: 80 })
      wait(w, 20, SPECIAL)
      w.foes = []
      w.stretch = w.plan.stretches.length - 1
      w.wave = 9
      for (let i = 0; i < 200 && w.phase !== 'won'; i++) step(w, 0)
      expect(w.phase).toBe('won')
      expect(run.hp).toBeCloseTo(60 + 100 * w.stats.mend)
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

  it('hides the player behind the mask, and stops the night for everyone else', () => {
    const masked = duel('kumeyuri', (r) => Object.assign(r, { realms: ['kumeyuri-1-b'] }))
    wait(masked.w, 20, SECONDARY)
    expect(hurtPlayer(masked.w, 30, 0)).toBe(false)
    const night = duel('tobimune', (r) => Object.assign(r, { realms: ['tobimune-1-b'] }))
    wait(night.w, 12, SECONDARY)
    Object.assign(night.foe, { rest: 0, state: 'walk' })
    const at = night.foe.x
    wait(night.w, 100)
    expect(night.foe.x).toBe(at)
  })

  it('gives back what Aka swallowed', () => {
    const { run, w, foe } = duel('enten')
    foe.x = w.player.x + 300
    for (let i = 0; i < 20; i++) step(w, i < 3 ? SECONDARY : 0)
    w.shots.push({ key: 999, kind: 'arrow', mine: false, x: w.player.x + 40, y: 45, vx: -8, vy: 0, w: 12, h: 8, gravity: 0, damage: 20, life: 50, wait: 0, pierce: false, from: null, struck: [] })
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

  it('leaps with up and a slash, and slams down with down in the air', () => {
    const w = alone()
    wait(w, 2, UP | SLASH)
    wait(w, 10, UP)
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

  it('brings ground techniques up on the ledge the player stands on', () => {
    const run = startRun('magatsumi', 7)
    const w = createWorld(run)
    wait(w, 1)
    w.wave = 0
    w.plan.stretches[0]!.ledges = [{ x: w.player.x + 100, y: 130, w: 600 }]
    addFoe(w, 'brute', w.player.x + 700)
    Object.assign(w.foes.at(-1)!, { state: 'walk', rest: 9999 })
    Object.assign(w.player, { y: 134, vy: 0 })
    run.gauge = w.player.gauge = 100
    wait(w, 12)
    let lowest = Infinity
    for (let i = 0; i < 90; i++) {
      step(w, i < 3 ? SPECIAL : 0)
      for (const zone of w.zones) lowest = Math.min(lowest, zone.y)
    }
    expect(lowest).toBe(130)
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
      wait(w, 14)
      soaked.push(foe.status.soaked > 0)
    }
    expect(soaked).toEqual([false, false, true])
  })

  it('Tobimune: slashes hit harder for a moment after a dash', () => {
    const { w, foe } = duel('tobimune')
    foe.x = w.player.x + 2000
    wait(w, 1, DASH)
    expect(w.player.wind).toBeGreaterThan(60)
    wait(w, 80)
    expect(w.player.wind).toBe(0)
    expect(damage(({ w: other }) => (other.player.wind = 5), 'tobimune')).toBeGreaterThan(damage(() => {}, 'tobimune') * 1.3)
  })

  it('Magatsumi: each enemy beaten adds strength, up to a limit, until the level ends', () => {
    const at = (survived: number) => damage(({ w }) => (w.player.survived = survived), 'magatsumi')
    expect(at(5)).toBeGreaterThan(at(0))
    expect(at(50)).toBe(at(10))
    expect(createWorld(startRun('magatsumi', 1)).player.survived).toBe(0)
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
  it('grows a bed that creeps outwards, slows and keeps cutting whoever is in it', () => {
    const { w, foe } = duel('koyoi')
    Object.assign(foe, { hp: 1e5, maxHp: 1e5, x: w.player.x + 60 })
    addFoe(w, 'brute', w.player.x + 600)
    const far = w.foes[1]!
    Object.assign(far, { state: 'walk', rest: 9999, hp: 1e5, maxHp: 1e5 })
    wait(w, 1, PRIMARY)
    wait(w, 12)
    const bed = w.zones.find(({ kind }) => kind === 'bed')!
    const narrow = bed.w
    const cuts = new Set<number>()
    for (let i = 0; i < 200; i++) {
      foe.x = w.player.x + 60
      far.x = w.player.x + 600
      step(w, 0)
      cuts.add(foe.hp)
    }
    expect(bed.w).toBeGreaterThan(narrow * 3)
    expect(cuts.size).toBeGreaterThan(6)
    expect(foe.status.slowed).toBeGreaterThan(0)
    expect(far.hp).toBe(1e5)
    wait(w, 60)
    expect(w.zones.some(({ kind }) => kind === 'bed')).toBe(false)
  })
})
