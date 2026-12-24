import type { Blade } from '../../../content/sections.ts'
import { deriveStats, extrasOf, MAX_TECHNIQUES, noStats, offerCards, type Card } from '../rules/cards.ts'
import { CARD_CAP, SKILL_CAP } from '../rules/growth.ts'
import { isBossLevel, planLevel, STAGE } from '../rules/levels.ts'
import { forgedGift } from '../rules/forged.ts'
import { foes, type FoeId } from '../rules/foes.ts'
import { kitWith, type Slot } from '../rules/realms.ts'
import { roll } from '../rules/rng.ts'
import { burnOut, sustain } from './abilities.ts'
import { blackFire, bounds, card, clamp, comboLasts, earn, has, living, loseCombo } from './combat.ts'
import { addFoe, moveFoes, moveShots } from './foes.ts'
import { createPlayer, movePlayer } from './player.ts'
import { DASH, JUMP, LEFT, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, type Phase, type Run, type World } from './types.ts'

export const TICK = 1 / 60
/** Ticks before the next wave may come. */
const BREATH = 14
const BUTTONS = [JUMP, SLASH, PRIMARY, SECONDARY, SPECIAL, DASH, PARRY, LEFT, RIGHT]
/** Ticks a boss's introduction takes, and the longer one of the Shadow. Any button but the directions cuts it short. */
export const INTRO = 190
export const SHADOW_INTRO = 330
const SKIPS = JUMP | SLASH | PRIMARY | SECONDARY | SPECIAL | DASH | PARRY

export const startRun = (blade: Blade, seed: number, forged = false): Run => {
  const stats = { ...noStats(), ...(forged && forgedGift[blade].stats) }
  return {
    v: 2, blade, seed, forged, rng: { state: seed | 0 }, level: 1, hp: deriveStats(stats).maxHp, gauge: 0,
    stats, techniques: forged ? [forgedGift[blade].card] : [], trained: {}, realms: [], skills: [1, 1, 1],
    grade: 1, exp: 0, points: 0, cards: 0, score: 0, beaten: 0, bosses: 0, damage: 0, combo: 0, bestCombo: 0, ticks: 0,
  }
}

/** Sets up the run's current level. Changes the run as it is played. */
export const createWorld = (run: Run): World => {
  const extras = extrasOf(run.techniques, run.trained)
  const stats = deriveStats(run.stats, run.grade, extras)
  run.hp = Math.min(run.hp, stats.maxHp)
  const world: World = {
    run,
    kit: kitWith(run.blade, run.realms),
    stats,
    plan: planLevel(run.rng, run.level),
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
    events: [],
    nextKey: 1,
    held: 0,
    pressed: {},
    combo: run.combo,
    comboT: 0,
    slips: 0,
    extras,
    from: null,
    rallied: false,
    sent: 0,
    tapped: { button: 0, at: -99 },
    tookDamage: false,
  }
  world.comboT = comboLasts(world)
  if (has(world, 'first-breath')) world.player.gauge = Math.max(Math.min(100, card(world, 'first-breath') * 100), world.player.gauge)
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
  const free = w.plan.stretches[w.stretch]!.ledges.map((ledge) => ({ ...ledge, x: ledge.x + left })).filter(({ x, y }) => y < 130 && Math.abs(x - p.x) > 220 && Math.abs(x - p.x) < 620)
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
      const ledge = id === 'bow' ? free.shift() : undefined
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
    return
  }
  const stretch = w.plan.stretches[w.stretch]!
  // Nobody to fight here, only a way through
  if (w.plan.kind === 'meadow') {
    if (w.phase === 'fight') go(w, 'open')
    if (w.phase === 'open' && w.player.x > w.plan.wide - 150) go(w, 'clear')
  }
  // The next wave doesn't wait for the last few
  const few = w.wave + 1 < stretch.waves.length && w.wave >= 0 ? Math.floor(w.sent * 0.25) : 0
  if (w.phase === 'fight' && living(w).length <= few && w.phaseT > BREATH) {
    if (w.wave + 1 < stretch.waves.length) {
      w.wave++
      w.phaseT = 0
      sendWave(w)
    } else if (w.stretch + 1 < w.plan.stretches.length) go(w, 'open')
    else {
      go(w, 'clear')
      w.shots = w.shots.filter((shot) => shot.mine)
    }
  } else if (w.phase === 'open' && w.plan.kind !== 'meadow' && w.player.x > (w.stretch + 1) * w.plan.wide + 90) {
    w.stretch++
    w.wave = -1
    go(w, 'fight')
  } else if (w.phase === 'clear' && w.phaseT > 75) {
    earn(w, levelBonus(w))
    w.run.combo = w.combo
    // Its price is paid before the next level
    if (blackFire(w)) burnOut(w)
    w.run.hp = Math.min(w.stats.maxHp, w.run.hp + w.stats.maxHp * w.stats.mend)
    w.run.gauge = w.player.gauge
    go(w, 'won')
  }
}

/** One tick. `held` is the buttons held down now. */
export const step = (w: World, held: number) => {
  w.events = []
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
  // It only runs out while there is someone to hit
  if (w.combo > 0 && w.phase === 'fight' && w.foes.some((foe) => foe.state !== 'arrive' && foe.state !== 'rise') && --w.comboT <= 0) loseCombo(w)
  if (w.phase === 'intro') {
    direct(w)
    return
  }
  movePlayer(w)
  sustain(w)
  moveFoes(w)
  moveShots(w)
  direct(w)
}

/** Takes one of the cards that were dealt, or none. */
export const takeCard = (run: Run, card: Card | null, replace?: number) => {
  run.cards = Math.max(0, run.cards - 1)
  if (card?.type === 'stat') {
    const before = deriveStats(run.stats, run.grade).maxHp
    run.stats[card.id]++
    run.hp += deriveStats(run.stats, run.grade).maxHp - before
  }
  if (card?.type === 'technique') {
    if (run.techniques.length < MAX_TECHNIQUES) run.techniques.push(card.id)
    else if (replace !== undefined && replace < run.techniques.length) {
      // What it was trained with isn't lost
      const old = run.techniques[replace]!
      run.points += (run.trained[old] ?? 1) - 1
      delete run.trained[old]
      run.techniques[replace] = card.id
    }
  }
  if (card?.type === 'realm') run.realms.push(card.id)
}

/** Places to train: the blade's three techniques, then the ability cards held. */
export const levelOf = (run: Run, at: number) => (at < 3 ? run.skills[at as Slot] : (run.trained[run.techniques[at - 3]!] ?? 1))
export const canTrain = (run: Run, at: number) => run.points > 0 && at >= 0 && at < 3 + run.techniques.length && levelOf(run, at) < (at < 3 ? SKILL_CAP : CARD_CAP)

/** Spends a point on one of them. False if that isn't possible. */
export const train = (run: Run, at: number) => {
  if (!canTrain(run, at)) return false
  run.points--
  if (at < 3) run.skills[at as Slot]++
  else run.trained[run.techniques[at - 3]!] = levelOf(run, at) + 1
  return true
}

/** Moves on to the next level. */
export const nextLevel = (run: Run) => {
  run.level++
}

export const offer = (run: Run) => offerCards(run.rng, run, isBossLevel(run.level))
