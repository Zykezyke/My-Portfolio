import type { Blade } from '../../src/content/sections'
import type { Difficulty } from '../../src/features/game/rules/difficulty'
import { chargeOf } from '../../src/features/game/rules/charge'
import { gaugeOf, slashLevel } from '../../src/features/game/rules/growth'
import { alive, isSealed, living } from '../../src/features/game/sim/combat'
import { DASH, DOWN, JUMP, LEFT, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, UP, type Foe, type Run, type World } from '../../src/features/game/sim/types'
import { haste } from '../../src/features/game/sim/foes'
import { createWorld, needsRoom, nextLevel, offer, reroll, startRun, step, takeCard } from '../../src/features/game/sim/world'
import { record, startTape, turnTape, type Deed } from '../../src/features/game/sim/tape'

/** Plays plainly: walks up, slashes, uses techniques when ready, and dodges some attacks. `skill` is 0 to 1, and `charges` has it use charged attacks as well: now and then, or `mostly`, whenever no technique is ready. `juggles` is the share of the chances it takes to throw an enemy up and keep it there. With a `lead` it sees attacks coming that many ticks sooner, and from everyone instead of only from whoever is nearest, to make up for a delay in what it presses, as a practiced player does. */
export const botInput = (w: World, skill: number, charges: boolean | 'mostly' = false, juggles = 0, lead = 0) => {
  const p = w.player
  // Taps have to be let go again before they count as a new press
  const tap = w.tick % 6 < 3
  // Two taps, then held: a sprint
  if (w.phase === 'open') return w.phaseT < 3 || w.phaseT > 6 ? RIGHT : 0
  // Up a ledge before the ground turns deadly, and there until it is over
  const tide = w.zones.find((zone) => zone.kind === 'tide')
  if (tide) {
    if (p.y > 40) return tap ? SLASH : 0
    const near = w.zones.filter((zone) => zone.kind === 'haven').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]
    if (near) return (Math.abs(near.x - p.x) < near.w * 0.8 ? (w.tick % 45 < 28 ? JUMP : 0) : 0) | (near.x > p.x + 20 ? RIGHT : near.x < p.x - 20 ? LEFT : 0)
  }
  const foe = w.foes.filter((f) => alive(f) && f.state !== 'arrive' && !isSealed(w, f)).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]
  if (!foe) return 0
  const d = foe.x - p.x
  let held = 0
  const alert = (key: number) => ((key * 7919 + Math.floor(w.tick / 90)) % 100) / 100 < skill
  const strikes = (one: Foe) => {
    const move = one.moves[one.move]
    return one.state === 'windup' && move && move.kind !== 'lob' && one.t > move.windup * haste(w, one) - 9 - lead && Math.abs(one.x - p.x) < (move.reach ?? 160) + 30 && alert(one.key)
  }
  const danger =
    (lead ? living(w).some(strikes) : strikes(foe)) ||
    w.shots.some((s) => !s.mine && s.wait === 0 && Math.abs(s.x + s.vx * (8 + lead) - p.x) < 40 && s.y < 100 && alert(s.key))
  // Close enough to stand and parry, some of the time
  if (danger && Math.floor(w.tick / 90) % 2) return PARRY | (d > 0 ? RIGHT : LEFT)
  if (danger) {
    if (w.run.blade === 'koyoi' ? p.dashes < 3 && p.flit === 0 : p.dashes === 0) return DASH | (d > 0 ? LEFT : RIGHT)
    if (tap) return JUMP | (d > 0 ? LEFT : RIGHT)
  }
  // A short blade has to come closer
  const near = Math.min(1, w.kit.reach * 1.35)
  if (Math.abs(d) > 70 * near) held |= d > 0 ? RIGHT : LEFT
  else if (p.face !== Math.sign(d)) held |= d > 0 ? RIGHT : LEFT
  // Off a ledge the enemy is standing under
  if (p.y > foe.y + 100 && p.vy === 0 && Math.abs(d) < 200) return RIGHT
  // A full jump, to reach a ledge
  if (foe.y > 60 && Math.abs(d) < 120) held |= w.tick % 45 < 25 ? JUMP : 0
  // Over a shield, and up at whoever is above
  if (foe.shield > 0 && Math.abs(d) < 130 && (p.y > 0 || alert(foe.key))) held |= DOWN | (w.tick % 40 < 14 ? JUMP : 0)
  else if (foe.y > p.y + 80 && Math.abs(d) < 60) held |= UP
  // Throws up whoever stands there open to it, and keeps at them for as long as they fly
  const flying = living(w).find((one) => one.state === 'aloft' && Math.abs(one.x - p.x) < 190)
  const keen = (key: number) => ((key * 6151 + Math.floor(w.tick / 240) * 31) % 100) / 100 < juggles
  if (!danger && flying && keen(flying.key)) {
    const off = flying.x - p.x
    // A quick charge goes right after them
    if (p.quick === 'ready' && (p.state === 'charge' || flying.y > p.y + 20)) return p.state === 'charge' && p.charge >= chargeOf(w.run.blade, slashLevel(w.run.grade), w.run.evo).ticks * 0.75 ? 0 : SLASH
    const turn = Math.abs(off) > 60 * near ? (off > 0 ? RIGHT : LEFT) : p.face !== Math.sign(off) ? (off > 0 ? RIGHT : LEFT) : 0
    if (tap) return turn | SLASH | (flying.y > p.y + 50 ? UP : 0) | (p.cooldowns[0] === 0 ? PRIMARY : 0)
    return turn
  }
  const open = !foe.type.still && foe.shield === 0 && foe.state !== 'land' && p.rising === 0 && foe.y < 30 && (foe.boss ? foe.open : foe.type.name ? foe.status.stunned > 0 : foe.state !== 'windup' && foe.state !== 'strike')
  if (!danger && open && Math.abs(d) < 80 * near && keen(foe.key) && p.state !== 'charge') return UP | (tap ? SLASH : 0) | (d > 0 ? RIGHT : LEFT)
  // Out of reach, a charged attack closes the distance, some of the time
  const { ticks } = chargeOf(w.run.blade, slashLevel(w.run.grade), w.run.evo)
  if (charges === 'mostly' && !danger && foe.y < 60) {
    // A slash, then a charge out of it: in full against whoever has time to spare for it, half when someone is close to striking
    const full = !living(w).some((one) => one.state === 'windup' && Math.abs(one.x - p.x) < 260)
    if (p.state === 'charge') return p.charge < ticks * (full ? 1 : 0.5) ? held | SLASH : d > 0 ? RIGHT : LEFT
    const ready = p.cooldowns[0] === 0 || p.cooldowns[1] === 0 || p.stored > 0 || p.gauge >= gaugeOf(w.run.blade)
    if (p.state === 'slash' && p.t > 2) return ready ? held : held | SLASH
    if (p.state === 'draw' && !ready) return (d > 0 ? RIGHT : LEFT) | (tap ? SLASH : 0)
    if (!ready && Math.abs(d) > 105 * near && Math.abs(d) < 500) return held | SLASH
  }
  const drawn = p.state === 'charge' ? p.charge < Math.min(75, ticks) : Math.floor(w.tick / 240) % 8 === 1
  if (charges === true && !danger && foe.y < 60 && drawn && Math.abs(d) < 420) return held | SLASH
  if (tap && Math.abs(d) < 105 * near) held |= SLASH
  if (tap && Math.abs(d) < 300) {
    if (w.run.blade === 'magatsumi' ? (w.run.evo === 3 ? w.run.sever === 0 && w.run.pool > 100_000 && (foe.boss || living(w).length > 2) : !w.run.open && w.run.pool > 3000 && p.gardenRest === 0) : p.gauge >= gaugeOf(w.run.blade)) held |= SPECIAL
    else if (p.stored > 0) held |= SECONDARY
    else if (p.plumes.some(({ back }) => !back) ? p.plumes.every(({ left }) => left === 0) : p.cooldowns[0] === 0) held |= PRIMARY
    else if (p.cooldowns[1] === 0) held |= SECONDARY
  }
  return held
}

/** Deals with the cards after a level: takes any, and has one place dealt again now and then. */
export const settle = (run: Run) => {
  const done: Deed[] = []
  while (run.cards > 0) {
    const pick = run.level % 5
    offer(run)
    if (run.level % 2 && reroll(run, pick)) done.push(['deal', pick])
    const card = offer(run)[pick]!
    const replaced = needsRoom(run, card) ? 1 : -1
    takeCard(run, card, replaced < 0 ? undefined : replaced)
    done.push(['card', pick, replaced])
  }
  return done
}

/** Plays a whole run with the bot and returns it with its tape. */
export const playTape = (blade: Blade, seed: number, skill = 0.6, forged = false, difficulty: Difficulty = 'steady') => {
  let run = startRun(blade, seed, forged, difficulty)
  let tape = startTape(run)
  for (;;) {
    const w = createWorld(run)
    while (w.phase !== 'won' && w.phase !== 'over') {
      const held = botInput(w, skill, true)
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
