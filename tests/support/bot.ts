import type { Blade } from '../../src/content/sections'
import { MAX_TECHNIQUES } from '../../src/features/game/rules/cards'
import { alive } from '../../src/features/game/sim/combat'
import { DASH, JUMP, LEFT, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, type World } from '../../src/features/game/sim/types'
import { createWorld, nextLevel, offer, startRun, step } from '../../src/features/game/sim/world'
import { record, startTape, turnTape } from '../../src/features/game/sim/tape'

/** Plays plainly: walks up, slashes, uses techniques when ready, and dodges some attacks. `skill` is 0 to 1. */
export const botInput = (w: World, skill: number) => {
  const p = w.player
  // Taps have to be let go again before they count as a new press
  const tap = w.tick % 6 < 3
  if (w.phase === 'open') return RIGHT
  const foe = w.foes.filter((f) => alive(f) && f.state !== 'arrive').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]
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
  // A full jump, to reach a ledge
  if (foe.y > 60 && Math.abs(d) < 120) held |= w.tick % 45 < 25 ? JUMP : 0
  if (tap && Math.abs(d) < 105) held |= SLASH
  if (tap && Math.abs(d) < 300) {
    if (p.gauge >= 100) held |= SPECIAL
    else if (p.stored > 0) held |= SECONDARY
    else if (p.cooldowns[0] === 0) held |= PRIMARY
    else if (p.cooldowns[1] === 0) held |= SECONDARY
  }
  return held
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
    const pick = run.level % 3
    const card = offer(run)[pick]!
    const replaced = card.type === 'technique' && run.techniques.length === MAX_TECHNIQUES ? 1 : undefined
    run = structuredClone(run)
    nextLevel(run, card, replaced)
    tape = turnTape(tape, pick, replaced)
  }
}
