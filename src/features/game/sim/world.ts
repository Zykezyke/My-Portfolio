import type { Blade } from '../../../content/sections.ts'
import { dealAgain, deriveStats, extrasOf, HAND, MAX_TECHNIQUES, noStats, offerCards, REROLLS, statsOf, type Card, type TechniqueCardId } from '../rules/cards.ts'
import type { Difficulty } from '../rules/difficulty.ts'
import { CARD_CAP, skillsAt } from '../rules/growth.ts'
import { exitOf, isBossLevel, planLevel, STAGE, type LevelPlan } from '../rules/levels.ts'
import { ECLOSION, POOL_START } from '../rules/pool.ts'
import { forgedGift } from '../rules/forged.ts'
import { foes, RIFT_WINDS, type FoeId } from '../rules/foes.ts'
import { kitWith } from '../rules/realms.ts'
import { roll } from '../rules/rng.ts'
import { burnOut, sustain } from './abilities.ts'
import { blackFire, bounds, card, charge, clamp, comboLasts, cutting, earn, emit, entering, has, heal, living, loseCombo } from './combat.ts'
import { moveClones } from './clones.ts'
import { addFoe, moveFoes, moveShots, rise } from './foes.ts'
import { createPlayer, movePlayer } from './player.ts'
import { DASH, DOWN, JUMP, LEFT, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, type Phase, type Run, type World } from './types.ts'

export const TICK = 1 / 60
/** Ticks before the next wave may come. */
const BREATH = 14
const BUTTONS = [JUMP, SLASH, PRIMARY, SECONDARY, SPECIAL, DASH, PARRY, LEFT, RIGHT, DOWN]
/** Ticks a boss's introduction takes, and the longer one of the Shadow. Any button but the directions cuts it short. */
export const INTRO = 190
export const SHADOW_INTRO = 330
/** How close to the middle of the gate it draws the player in, and ticks for vanishing into its light. */
const DRAWN = 60
export const ENTERS = 50
/** Ticks to run on at the end of the empty field. */
const THROUGH = 24
/** Ticks to take in the fall of a boss. */
const FALLEN = 75
const SKIPS = JUMP | SLASH | PRIMARY | SECONDARY | SPECIAL | DASH | PARRY

export const startRun = (blade: Blade, seed: number, forged = false, difficulty: Difficulty = 'steady'): Run => {
  const stats = { ...noStats(), ...(forged && forgedGift[blade].stats) }
  return {
    v: 3, blade, difficulty, seed, forged, rng: { state: seed | 0 }, level: 1, hp: deriveStats(stats, 1, {}, blade).maxHp, gauge: 0,
    pool: blade === 'magatsumi' ? POOL_START : 0, evo: 0, open: false, sever: 0,
    stats, techniques: forged ? [forgedGift[blade].card] : [], stacks: {}, latest: null, hand: null, rerolls: [], gone: [], realms: [], skills: skillsAt(1),
    grade: 1, exp: 0, cards: 0, score: 0, beaten: 0, bosses: 0, damage: 0, combo: 0, bestCombo: 0, ticks: 0,
  }
}

/** Sets up the run's current level, or the place given instead, as the tutorial does. Changes the run as it is played. */
export const createWorld = (run: Run, plan: LevelPlan = planLevel(run.rng, run.level)): World => {
  const extras = extrasOf(run.techniques, run.stacks)
  const stats = statsOf(run, extras)
  run.hp = Math.min(run.hp, stats.maxHp)
  const world: World = {
    run,
    kit: kitWith(run.blade, run.realms),
    stats,
    plan,
    phase: 'fight',
    phaseT: 0,
    tick: 0,
    hold: 0,
    stretch: 0,
    wave: -1,
    player: createPlayer(STAGE * 0.3, run.gauge),
    foes: [],
    shots: [],
    zones: [],
    clones: [],
    gifts: [],
    events: [],
    nextKey: 1,
    held: 0,
    pressed: {},
    combo: run.combo,
    comboT: 0,
    slips: 0,
    extras,
    from: null,
    casts: 0,
    by: null,
    rallied: false,
    sent: 0,
    tapped: { button: 0, at: -99 },
    tookDamage: false,
  }
  world.comboT = comboLasts(world)
  world.gifts = world.plan.stretches.flatMap(({ gifts }, i) => gifts.map(({ x, y, kind }) => ({ key: world.nextKey++, kind, x: x + i * world.plan.wide, y, t: 0 })))
  if (has(world, 'first-breath') && run.blade === 'magatsumi') run.pool = Math.max(run.pool, Math.round(card(world, 'first-breath') * 20_000))
  else if (has(world, 'first-breath')) world.player.gauge = Math.max(Math.min(100, card(world, 'first-breath') * 100), world.player.gauge)
  if (world.plan.boss) {
    world.phase = 'intro'
    world.wave = 0
    world.foes = []
    Object.assign(addFoe(world, world.plan.boss, world.plan.wide * 0.62), { state: 'intro', face: -1 })
  }
  return world
}

const go = (w: World, phase: Phase) => {
  w.phase = phase
  w.phaseT = 0
}

/** Those who fight from afar. They appear within reach, and the others run in from just out of view. */
const ranged: readonly FoeId[] = ['bow', 'seeker', 'mage', 'banner']

const sendWave = (w: World) => {
  const { left, right } = bounds(w)
  const { rng } = w.run
  const p = w.player
  const wave = w.plan.stretches[w.stretch]!.waves[w.wave]!
  const free = w.plan.stretches[w.stretch]!.ledges.map((ledge) => ({ ...ledge, x: ledge.x + left })).filter(({ x, y }) => y < 230 && Math.abs(x - p.x) > 200 && Math.abs(x - p.x) < 640)
  w.sent = wave.length
  /** The wanted side, or the other one where the field ends. */
  const beside = (way: number, far: number) => {
    const x = p.x + way * far
    return x > left + 50 && x < right - 50 ? x : clamp(p.x - way * far, left + 50, right - 50)
  }
  wave.forEach(({ id, traits }, i) => {
    // Most come from ahead, and some from behind once there are enough to spare
    const way = i % 3 === 2 ? -1 : 1
    if (ranged.includes(id)) {
      const ledge = id !== 'banner' ? free.shift() : undefined
      if (ledge) addFoe(w, id, ledge.x, traits, ledge.y)
      else addFoe(w, id, beside(way, 330 + roll(rng) * 90), traits)
    } else addFoe(w, id, beside(way, STAGE / 2 + (foes[id].name ? -160 : 10 + i * 34)), traits)
  })
}

const levelBonus = (w: World) => {
  const { level } = w.run
  const base = 200 + level * 40 + (isBossLevel(level) ? 500 : 0)
  return Math.round(base * (w.tookDamage ? 1 : 1.5))
}

const direct = (w: World) => {
  w.phaseT++
  if (w.player.state === 'dead') {
    if (w.phase !== 'over') {
      go(w, 'over')
      // The fight goes on behind the result, but no longer counts
      w.run = structuredClone(w.run)
    }
    return
  }
  if (w.phase === 'intro') {
    const lasts = w.plan.boss === 'shadow' ? SHADOW_INTRO : INTRO
    if (w.phaseT < lasts && !(w.phaseT > 24 && w.held & SKIPS)) return
    go(w, 'fight')
    for (const foe of w.foes) Object.assign(foe, { state: 'walk', t: 0, rest: 30 })
    const his = w.run.meets ? w.foes.find(({ id }) => id === 'shadow') : undefined
    if (his) {
      his.phase = w.run.meets! - 1
      rise(w, his)
    }
    return
  }
  const stretch = w.plan.stretches[w.stretch]!
  // Nobody to fight here, only a way through
  if (w.plan.kind === 'meadow' && w.phase === 'fight') go(w, 'open')
  // The next wave doesn't wait for the last few
  const few = w.wave + 1 < stretch.waves.length && w.wave >= 0 ? Math.floor(w.sent * 0.25) : 0
  if (w.phase === 'fight' && living(w).length <= few && w.phaseT > BREATH) {
    if (w.wave + 1 < stretch.waves.length) {
      w.wave++
      w.phaseT = 0
      sendWave(w)
    } else {
      // Only a boss's fall ends a level by itself. Every other one is left on foot
      go(w, w.plan.boss ? 'clear' : 'open')
      w.shots = w.shots.filter((shot) => shot.mine)
    }
  } else if (w.phase === 'open' && w.stretch + 1 === w.plan.stretches.length) {
    if (w.player.x > exitOf(w.plan) - (w.plan.kind === 'normal' ? DRAWN : 0)) go(w, 'clear')
  } else if (w.phase === 'open' && w.player.x > (w.stretch + 1) * w.plan.wide + 90) {
    w.stretch++
    w.wave = -1
    go(w, 'fight')
  } else if (w.phase === 'clear' && w.phaseT > (w.plan.boss ? FALLEN : entering(w) ? ENTERS : THROUGH)) {
    earn(w, levelBonus(w))
    w.run.combo = w.combo
    // Its price is paid before the next level
    if (blackFire(w)) burnOut(w)
    w.run.hp = Math.min(w.stats.maxHp, w.run.hp + w.stats.maxHp * w.stats.mend)
    w.run.gauge = w.player.gauge
    go(w, 'won')
  }
}

/** Ticks before a boss's arena has another gift. */
const GIFT_REST = 1300

/** Hands over what the player touches, up on the ledges. */
const findGifts = (w: World) => {
  const p = w.player
  for (const gift of w.gifts) {
    // It waits out its rest unseen
    if (gift.t < 0) gift.t++
    if (gift.t < 0 || p.state === 'dead' || Math.abs(p.x - gift.x) > 34 || Math.abs(p.y - gift.y) > 50) continue
    if (gift.kind === 'heal') heal(w, w.stats.maxHp * 0.16)
    else if (gift.kind === 'gauge') charge(w, 40)
    else p.zeal = Math.max(p.zeal, 600)
    emit(w, { type: 'burst', kind: 'gift', x: gift.x, y: gift.y + 40, face: 1, r: ['heal', 'gauge', 'might'].indexOf(gift.kind) })
    gift.t = w.plan.boss ? -GIFT_REST : -Infinity
  }
  w.gifts = w.gifts.filter(({ t }) => t !== -Infinity)
}

/** From a cut through the screen until what it does, only whoever made it moves, and only to put the sword away. For The Peerless One's
    it begins with the moment he gathers himself, so that nobody gets away from it. True while that lasts. */
const stilled = (w: World) => {
  const { player: p } = w
  if (p.state === 'dead') return false
  if (p.state === 'sever' && p.t >= ECLOSION.cuts && p.t < ECLOSION.lands - 1) {
    p.t++
    return true
  }
  const foe = w.foes.find(cutting)
  if (!foe) return false
  if (foe.state === 'windup' && foe.t < foe.moves[foe.move]!.windup - 1) {
    if (++foe.t === RIFT_WINDS) emit(w, { type: 'burst', kind: 'slash', x: foe.x, y: foe.y + 60, face: foe.face, r: 1 })
  }
  // The last of it is his own to do, before anyone else gets to move
  else moveFoes(w)
  return true
}

/** One tick. `held` is the buttons held down now. */
export const step = (w: World, held: number) => {
  w.events = []
  if (entering(w)) held = RIGHT
  for (const button of BUTTONS) {
    if (held & button && !(w.held & button)) w.pressed[button] = 0
    else w.pressed[button] = (w.pressed[button] ?? 99) + (w.hold > 0 ? 0 : 1)
  }
  w.held = held
  if (w.phase === 'won') return
  if (w.hold > 0) {
    w.hold--
    return
  }
  w.tick++
  w.run.ticks++
  if (w.phase === 'fight' && stilled(w)) return
  // It only runs out while there is someone to hit
  if (w.combo > 0 && w.phase === 'fight' && w.foes.some((foe) => foe.state !== 'arrive' && foe.state !== 'rise') && --w.comboT <= 0) loseCombo(w)
  if (w.phase === 'intro') {
    direct(w)
    return
  }
  movePlayer(w)
  sustain(w)
  moveClones(w)
  moveFoes(w)
  moveShots(w)
  findGifts(w)
  direct(w)
}

/** The cards on offer. They stay the same until one is taken, whatever is asked in between. */
export const offer = (run: Run) => {
  if (!run.hand) {
    run.hand = offerCards(run.rng, run, isBossLevel(run.level))
    run.rerolls = Array.from({ length: HAND }, () => 0)
    run.gone = []
  }
  return run.hand
}

/** Deals one of the places again. False if that isn't possible any more. */
export const reroll = (run: Run, at: number) => {
  if (!run.hand?.[at] || run.rerolls[at]! >= REROLLS) return false
  run.rerolls[at]!++
  const next = dealAgain(run.rng, run, isBossLevel(run.level), run.hand, at, run.gone)
  run.gone.push(run.hand[at])
  run.hand[at] = next
  return true
}

/** How many copies of an ability card the run holds. */
export const copiesOf = (run: Run, id: TechniqueCardId) => (run.techniques.includes(id) ? (run.stacks[id] ?? 1) : 0)
/** Whether this one needs another to make room for it. */
export const needsRoom = (run: Run, card: Card | null) => card?.type === 'technique' && !run.techniques.includes(card.id) && run.techniques.length >= MAX_TECHNIQUES

/** Takes one of the cards that were dealt, or none. */
export const takeCard = (run: Run, card: Card | null, replace?: number) => {
  run.cards = Math.max(0, run.cards - 1)
  run.hand = null
  const before = statsOf(run).maxHp
  if (card?.type === 'stat') run.stats[card.id]++
  if (card?.type === 'technique') {
    if (run.techniques.includes(card.id)) run.stacks[card.id] = Math.min(CARD_CAP, copiesOf(run, card.id) + 1)
    else if (run.techniques.length < MAX_TECHNIQUES) run.techniques.push(card.id)
    else if (replace !== undefined && replace < run.techniques.length) {
      delete run.stacks[run.techniques[replace]!]
      run.techniques[replace] = card.id
    } else return
    run.latest = card.id
  }
  if (card?.type === 'realm') run.realms.push(card.id)
  // New health comes filled
  run.hp += statsOf(run).maxHp - before
}

/** Moves on to the next level. */
export const nextLevel = (run: Run) => {
  run.level++
}
