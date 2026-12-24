import type { Blade } from '../../../content/sections.ts'
import { deriveStats, MAX_TECHNIQUES, noStats, offerCards, type Card } from '../rules/cards.ts'
import { levelKind, planLevel, STAGE } from '../rules/levels.ts'
import { forgedGift } from '../rules/forged.ts'
import { kitWith } from '../rules/realms.ts'
import { burnOut, sustain } from './abilities.ts'
import { blackFire, has, living } from './combat.ts'
import { addFoe, moveFoes, moveShots } from './foes.ts'
import { createPlayer, movePlayer } from './player.ts'
import { DASH, JUMP, PARRY, PRIMARY, SECONDARY, SLASH, SPECIAL, type Phase, type Run, type World } from './types.ts'

export const TICK = 1 / 60
/** Ticks before the next wave may come. */
const BREATH = 14
const BUTTONS = [JUMP, SLASH, PRIMARY, SECONDARY, SPECIAL, DASH, PARRY]

export const startRun = (blade: Blade, seed: number, forged = false): Run => {
  const stats = { ...noStats(), ...(forged && forgedGift[blade].stats) }
  return {
    v: 1, blade, seed, forged, rng: { state: seed | 0 }, level: 1, hp: deriveStats(stats).maxHp, gauge: 0,
    stats, techniques: forged ? [forgedGift[blade].card] : [], realms: [], score: 0, beaten: 0, bestCombo: 0, ticks: 0,
  }
}

/** Sets up the run's current level. Changes the run as it is played. */
export const createWorld = (run: Run): World => {
  const stats = deriveStats(run.stats)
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
    combo: 0,
    comboT: 0,
    tookDamage: false,
  }
  if (has(world, 'first-breath')) world.player.gauge = Math.max(50, world.player.gauge)
  return world
}

const go = (w: World, phase: Phase) => {
  w.phase = phase
  w.phaseT = 0
}

const sendWave = (w: World) => {
  const base = w.stretch * STAGE
  const stretch = w.plan.stretches[w.stretch]!
  if (w.plan.boss) {
    addFoe(w, w.plan.boss, base + STAGE + 50)
    return
  }
  const free = [...stretch.ledges]
  for (const [i, { id, traits }] of stretch.waves[w.wave]!.entries()) {
    // Archers take the high ground when there is some
    const ledge = id === 'bow' ? free.shift() : undefined
    if (ledge) addFoe(w, id, base + ledge.x, traits, ledge.y)
    else addFoe(w, id, (i % 3 === 2 && w.stretch + w.wave > 0) || (w.wave > 0 && i % 2) ? base - 40 - i * 55 : base + STAGE + 40 + i * 55, traits)
  }
}

const levelBonus = (w: World) => {
  const { level } = w.run
  const kind = levelKind(level)
  const base = 200 + level * 40 + (kind === 'normal' ? 0 : 500)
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
  const stretch = w.plan.stretches[w.stretch]!
  if (w.phase === 'fight' && living(w).length === 0 && w.phaseT > BREATH) {
    if (w.wave + 1 < stretch.waves.length) {
      w.wave++
      w.phaseT = 0
      sendWave(w)
    } else if (w.stretch + 1 < w.plan.stretches.length) go(w, 'open')
    else {
      go(w, 'clear')
      w.shots = w.shots.filter((shot) => shot.mine)
    }
  } else if (w.phase === 'open' && w.player.x > (w.stretch + 1) * STAGE + 90) {
    w.stretch++
    w.wave = -1
    go(w, 'fight')
  } else if (w.phase === 'clear' && w.phaseT > 75) {
    w.run.score += levelBonus(w)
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
  if (w.comboT > 0 && --w.comboT === 0) w.combo = 0
  movePlayer(w)
  sustain(w)
  moveFoes(w)
  moveShots(w)
  direct(w)
}

/** Finishes the level: applies the chosen card and moves the run on. */
export const nextLevel = (run: Run, card: Card | null, replace?: number) => {
  if (card?.type === 'stat') {
    const before = deriveStats(run.stats).maxHp
    run.stats[card.id]++
    run.hp += deriveStats(run.stats).maxHp - before
  }
  if (card?.type === 'technique') {
    if (run.techniques.length < MAX_TECHNIQUES) run.techniques.push(card.id)
    else if (replace !== undefined && replace < run.techniques.length) run.techniques[replace] = card.id
  }
  if (card?.type === 'realm') run.realms.push(card.id)
  run.level++
}

export const offer = (run: Run) => offerCards(run.rng, run, levelKind(run.level) !== 'normal')
