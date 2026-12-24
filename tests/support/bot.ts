import type { Blade } from '../../src/content/sections'
import { MAX_TECHNIQUES } from '../../src/features/game/rules/cards'
import { alive, isSealed } from '../../src/features/game/sim/combat'
import { DASH, DOWN, JUMP, LEFT, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, UP, type Run, type World } from '../../src/features/game/sim/types'
import { canTrain, createWorld, levelOf, nextLevel, offer, startRun, step, takeCard, train } from '../../src/features/game/sim/world'
import { record, startTape, turnTape, type Deed } from '../../src/features/game/sim/tape'

/** Plays plainly: walks up, slashes, uses techniques when ready, and dodges some attacks. `skill` is 0 to 1. */
export const botInput = (w: World, skill: number) => {
  const p = w.player
  // Taps have to be let go again before they count as a new press
  const tap = w.tick % 6 < 3
  // Two taps, then held: a sprint
  if (w.phase === 'open') return w.phaseT < 3 || w.phaseT > 6 ? RIGHT : 0
  const foe = w.foes.filter((f) => alive(f) && f.state !== 'arrive' && !isSealed(w, f)).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]
  if (!foe) return 0
  const d = foe.x - p.x
  let held = 0
  const alert = (key: number) => ((key * 7919 + Math.floor(w.tick / 90)) % 100) / 100 < skill
  const move = foe.moves[foe.move]
  const danger =
    (foe.state === 'windup' && move && move.kind !== 'lob' && foe.t > move.windup - 9 && Math.abs(d) < (move.reach ?? 160) + 30 && alert(foe.key)) ||
    w.shots.some((s) => !s.mine && s.wait === 0 && Math.abs(s.x + s.vx * 8 - p.x) < 40 && s.y < 100 && alert(s.key))
  // Close enough to stand and parry, some of the time
  if (danger && Math.floor(w.tick / 90) % 2) return PARRY | (d > 0 ? RIGHT : LEFT)
  if (danger) {
    if (p.dashes === 0) return DASH | (d > 0 ? LEFT : RIGHT)
    if (tap) return JUMP | (d > 0 ? LEFT : RIGHT)
  }
  if (Math.abs(d) > 70) held |= d > 0 ? RIGHT : LEFT
  else if (p.face !== Math.sign(d)) held |= d > 0 ? RIGHT : LEFT
  // Off a ledge the enemy is standing under
  if (p.y > foe.y + 100 && p.vy === 0 && Math.abs(d) < 200) return RIGHT
  // A full jump, to reach a ledge
  if (foe.y > 60 && Math.abs(d) < 120) held |= w.tick % 45 < 25 ? JUMP : 0
  // Over a shield, and up at whoever is above
  if (foe.shield > 0 && Math.abs(d) < 130 && (p.y > 0 || alert(foe.key))) held |= DOWN | (w.tick % 40 < 14 ? JUMP : 0)
  else if (foe.y > p.y + 80 && Math.abs(d) < 60) held |= UP
  if (tap && Math.abs(d) < 105) held |= SLASH
  if (tap && Math.abs(d) < 300) {
    if (p.gauge >= 100) held |= SPECIAL
    else if (p.stored > 0) held |= SECONDARY
    else if (p.cooldowns[0] === 0) held |= PRIMARY
    else if (p.cooldowns[1] === 0) held |= SECONDARY
  }
  return held
}

/** Deals with the cards and points after a level: any card, then points for whatever is lowest. */
export const settle = (run: Run) => {
  const done: Deed[] = []
  while (run.cards > 0) {
    const pick = run.level % 3
    const card = offer(run)[pick]!
    const replaced = card.type === 'technique' && run.techniques.length === MAX_TECHNIQUES ? 1 : -1
    takeCard(run, card, replaced < 0 ? undefined : replaced)
    done.push(['card', pick, replaced])
  }
  while (run.points > 0) {
    const places = Array.from({ length: 3 + run.techniques.length }, (_, i) => i).filter((at) => canTrain(run, at))
    if (!places.length) break
    const at = places.reduce((low, i) => (levelOf(run, i) < levelOf(run, low) ? i : low))
    train(run, at)
    done.push(['train', at])
  }
  return done
}

/** Plays a whole run with the bot and returns it with its tape. */
export const playTape = (blade: Blade, seed: number, skill = 0.6, forged = false) => {
  let run = startRun(blade, seed, forged)
  let tape = startTape(run)
  for (;;) {
    const w = createWorld(run)
    while (w.phase !== 'won' && w.phase !== 'over') {
      const held = botInput(w, skill)
      record(tape, held)
      step(w, held)
    }
    if (w.phase === 'over') return { run, tape }
    run = structuredClone(run)
    const done = settle(run)
    nextLevel(run)
    tape = turnTape(tape, done)
  }
}
