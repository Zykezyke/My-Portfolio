import type { Slot } from '../rules/realms.ts'
import { cast, unleash } from './abilities.ts'
import { dashed, slashed } from './passives.ts'
import { skillCooldown } from '../rules/growth.ts'
import { rankOf } from '../rules/combo.ts'
import { addShot, afflict, blackFire, breathing, bounds, card, clamp, emit, flow, has, hurtFoe, imbued, living, realm, shock, small, touches, varied } from './combat.ts'
import { DASH, DOWN, JUMP, LEFT, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, UP, type Aim, type Facing, type Player, type World } from './types.ts'

const RUN = 4.7
const JUMP_SPEED = 12.6
const GRAVITY = 0.62
const DASH_TICKS = 12
const DASH_SPEED = 15
const DASH_REST = 40
/** How long an early press still counts. */
const BUFFER = 9
const COYOTE = 6
/** How soon the second of two taps has to follow to start a sprint, and how much faster that is. */
export const DOUBLE_TAP = 15
const SPRINT = 1.65
/** Bouncing up off whatever a downward slash hits. */
const POGO = 10.8
/** Share of the difference made up each tick when changing speed on the ground: a short push off, and a quick stop. */
const PICK_UP = 0.45
const SETTLE = 0.6
/** The most a boost speeds up the feet. Any faster and the player only bounces between the edges. */
const TOP_PACE = 3
/** Falling Star's radius. */
const SHAKE = 135

/** The three slashes: when they start and stop hitting, when they end, and what they do. */
export const slashes = [
  { from: 4, to: 8, next: 11, end: 20, reach: 98, damage: 10, push: 3, lift: 0, step: 3 },
  { from: 4, to: 8, next: 12, end: 21, reach: 102, damage: 11, push: 3, lift: 0, step: 3 },
  { from: 8, to: 13, next: 22, end: 30, reach: 124, damage: 20, push: 9, lift: 6, step: 6 },
] as const
/** Slashes aimed another way than ahead. Straight up, straight down in the air, and low on both sides at once. */
export const aimedSlashes = {
  up: { from: 4, to: 10, end: 20, reach: 112, damage: 12, push: 1, lift: 10 },
  down: { from: 3, to: 13, end: 20, reach: 96, damage: 12, push: 1, lift: -6 },
  sweep: { from: 5, to: 9, end: 23, reach: 92, damage: 9, push: 6, lift: 5 },
} as const
const aims = { up: 'up', down: 'down', sweep: 'low' } as const satisfies Record<keyof typeof aimedSlashes, Aim>
const airSlash = { from: 3, to: 10, end: 20, reach: 98, damage: 11, push: 3, lift: 3 } as const

export const createPlayer = (x: number, gauge: number): Player => ({
  x, y: 0, vx: 0, vy: 0, face: 1,
  gauge, state: 'free', t: 0, step: 0, struck: [],
  cooldowns: [0, 0], safe: 0, dashes: 0, dashRest: 0, airJumps: 0, bounced: false, sprint: 0, dragged: 0, zeal: 0, counted: 0, coyote: 0,
  guard: 0, absorbed: 0, cloak: 0, pollen: 0, flames: 0, slowed: 0, echo: 0, sparks: 0,
  parryRest: 0, riposte: 0, will: false, imbue: 0, coil: 0, flock: 0, hush: 0, dance: 0, rounds: 0, ashes: false,
  rime: 0, crows: 0, night: 0, burrow: 0, venom: 0, mask: 0, share: 0,
  rain: 0, shoal: [], stored: 0, boost: 0, might: 1, mending: 0, wake: 0, wind: 0, survived: 0,
})

const enter = (p: Player, state: Player['state'], step = 0) => {
  p.state = state
  p.t = 0
  p.step = step
  p.struck = []
}

const wants = (w: World, button: number) => (w.pressed[button] ?? 99) <= BUFFER
const take = (w: World, button: number) => {
  w.pressed[button] = 99
}

const tryAbility = (w: World) => {
  const p = w.player
  for (const [slot, button] of [[2, SPECIAL], [0, PRIMARY], [1, SECONDARY]] as const) {
    if (!wants(w, button)) continue
    // What Divine Protection kept comes first
    if (slot === 1 && p.stored > 0 && p.guard === 0) {
      take(w, button)
      unleash(w)
      return true
    }
    if (slot === 2 ? p.gauge < 100 : p.cooldowns[slot] > 0) continue
    take(w, button)
    if (slot === 2) p.gauge = 0
    else p.cooldowns[slot] = Math.round(w.kit.abilities[slot].cooldown * w.stats.cooldown * skillCooldown(w.run.skills[slot]) * (slot === 1 ? 1 - card(w, 'open-sleeve') : 1))
    enter(p, 'cast', slot)
    return true
  }
  return false
}

const tryDash = (w: World) => {
  const p = w.player
  if (!wants(w, DASH) || p.dashes >= (has(w, 'second-step') ? 2 : 1)) return false
  take(w, DASH)
  const way = (w.held & RIGHT ? 1 : 0) - (w.held & LEFT ? 1 : 0)
  if (way) p.face = way as Facing
  p.dashes++
  p.dashRest = Math.round(DASH_REST * (1 - card(w, 'second-step')))
  if (!w.kit.abilities[1].realm) p.guard = 0
  if (has(w, 'long-shadow')) addShot(w, { kind: 'wave', mine: true, x: p.x, y: p.y + 48, vx: p.face * 2, w: 60, h: 46, damage: card(w, 'long-shadow'), wait: 20, life: 12, pierce: true })
  if (imbued(w, 'kuregumo')) emit(w, { type: 'burst', kind: 'bolt', x: p.x, y: p.y, face: p.face, r: 30 })
  enter(p, 'dash')
  p.safe = Math.max(p.safe, DASH_TICKS + 3)
  dashed(w)
  shock(w)
  emit(w, { type: 'dash', x: p.x, y: p.y })
  return true
}

/** Pressing it parries for a moment. Holding it on blocks. */
const tryBlock = (w: World) => {
  const p = w.player
  if (!(w.held & PARRY)) return false
  const fresh = wants(w, PARRY) && p.parryRest === 0
  take(w, PARRY)
  const way = (w.held & RIGHT ? 1 : 0) - (w.held & LEFT ? 1 : 0)
  if (way) p.face = way as Facing
  enter(p, 'block', fresh ? 1 : 0)
  return true
}

const tryJump = (w: World, grounded: boolean) => {
  const p = w.player
  if (!wants(w, JUMP)) return false
  if (!grounded && p.coyote > COYOTE) {
    if (p.airJumps >= (has(w, 'sky-step') ? 2 : 1)) return false
    p.airJumps++
  }
  take(w, JUMP)
  p.vy = JUMP_SPEED
  p.bounced = false
  p.y += 0.1
  p.coyote = 99
  if (p.state !== 'free') enter(p, 'free')
  emit(w, { type: 'jump', x: p.x, y: p.y })
  return true
}

/** Pressing it slashes. Holding it carries on slashing. */
const trySlash = (w: World, grounded: boolean, step = 0, held = true) => {
  if (!wants(w, SLASH) && !(held && w.held & SLASH)) return false
  take(w, SLASH)
  const p = w.player
  // Turn with the held direction, so a combo can be aimed
  const way = (w.held & RIGHT ? 1 : 0) - (w.held & LEFT ? 1 : 0)
  if (way) p.face = way as Facing
  if (w.held & UP) enter(p, 'up')
  else if (w.held & DOWN) enter(p, grounded ? 'sweep' : has(w, 'falling-star') ? 'plunge' : 'down')
  else enter(p, grounded ? 'slash' : 'air', step)
  return true
}

/** The area a slash covers: its middle, and half its width and height. */
const covers = (p: Player, aim: Aim, far: number) => {
  switch (aim) {
    case 'up':
      return { x: p.x + p.face * 8, y: p.y + 70 + far / 2, w: 62, h: far / 2 + 14 }
    case 'down':
      return { x: p.x + p.face * 4, y: p.y + 24 - far / 2, w: 50, h: far / 2 + 14 }
    case 'low':
      return { x: p.x, y: p.y + 18, w: far, h: 26 }
    case 'side':
      return { x: p.x + (p.face * far) / 2 - p.face * 8, y: p.y + 46, w: far / 2 + 8, h: 52 }
  }
}

const swing = (w: World, { reach, damage, push, lift, from: low, to: high }: { reach: number; damage: number; push: number; lift: number; from: number; to: number }, aim: Aim = 'side') => {
  const p = w.player
  const running = p.sprint !== 0 && aim === 'side'
  const far = reach * w.kit.reach * (1 + card(w, 'long-cut') + 0.08 * small(w, 'reach')) * (imbued(w, 'kuregumo') ? 1.35 : 1) * (running ? 1.2 : 1)
  if (p.t === low) {
    emit(w, { type: 'slash', step: p.state === 'air' ? 3 : p.state === 'slash' ? p.step : 0, aim, x: p.x, y: p.y, face: p.face, reach: far })
    const flying = { mine: true, x: p.x + p.face * 40, y: p.y + 48, vx: p.face * 12, pierce: true } as const
    if (imbued(w, 'enten')) addShot(w, { ...flying, kind: 'fish', w: 28, h: 40, damage: 12, life: 40, from: 0 })
    if (has(w, 'fever-pitch') && rankOf(w.combo) >= 3) addShot(w, { ...flying, kind: 'wave', w: 20, h: 40, damage: card(w, 'fever-pitch'), life: 34 })
    slashed(w)
    if (imbued(w, 'koyoi')) {
      const x = p.x + p.face * 70
      const black = varied(w, 'koyoi', 0)
      const r = black ? 150 : 95
      // Never the last of it
      if (black) w.run.hp = Math.max(1, w.run.hp - w.stats.maxHp * 0.01)
      emit(w, { type: 'burst', kind: 'lily', x, y: p.y + 48, face: p.face, r })
      w.from = 0
      for (const foe of living(w)) if (touches(foe, x, p.y + 48, r, 80)) hurtFoe(w, foe, { damage: black ? 27 : 13, push: p.face * 2 })
      w.from = null
    }
  }
  if (p.t < low || p.t > high) return
  const area = covers(p, aim, far)
  let bounced = false
  for (const foe of living(w)) {
    if (p.struck.includes(foe.key) || !touches(foe, area.x, area.y, area.w, area.h)) continue
    p.struck.push(foe.key)
    const way = aim === 'low' ? Math.sign(foe.x - p.x) || 1 : p.face
    if (!hurtFoe(w, foe, { damage: damage * (running ? 1.3 : 1), push: way * push, lift, slash: true, last: p.state === 'slash' && p.step === 2 })) continue
    bounced = true
    w.hold = Math.max(w.hold, damage >= 18 ? 6 : 3)
  }
  // Spirits come apart at the edge of a blade
  for (const shot of w.shots) {
    if (shot.mine || shot.kind !== 'wisp' || shot.wait > 0 || shot.life <= 0 || Math.abs(shot.x - area.x) > area.w + shot.w || Math.abs(shot.y - area.y) > area.h + shot.h) continue
    shot.life = 0
    bounced = true
    emit(w, { type: 'burst', kind: 'spark', x: shot.x, y: shot.y, face: p.face, r: 10 })
  }
  if (aim !== 'down' || !bounced) return
  // Off whatever it hit, with everything a landing gives back
  p.vy = POGO
  p.bounced = true
  p.airJumps = 0
  p.dashes = 0
  p.t = high + 1
  emit(w, { type: 'pogo', x: p.x, y: p.y })
}

/** A second tap the same way starts a sprint, which lasts for as long as that way is held. */
const trySprint = (w: World) => {
  const p = w.player
  for (const [button, way] of [[LEFT, -1], [RIGHT, 1]] as const) {
    if (w.pressed[button] !== 0 || w.tapped.button !== button || w.tick - w.tapped.at > DOUBLE_TAP) continue
    p.sprint = way
    emit(w, { type: 'sprint', x: p.x, y: p.y })
  }
  for (const button of [LEFT, RIGHT]) if (w.pressed[button] === 0) w.tapped = { button, at: w.tick }
}

export const movePlayer = (w: World) => {
  const p = w.player
  const { left, right } = bounds(w)
  const grounded = p.y <= 0 || standing(w)
  const speed = RUN * w.stats.speed * w.kit.speed * (p.cloak > 0 ? 1.35 : p.pollen > 0 ? (varied(w, 'koyoi', 1) ? 1.4 : realm(w, 'koyoi', 1) ? 1.3 : 1.18) : imbued(w, 'kuregumo') ? 1.4 : imbued(w, 'kumeyuri') ? 1.2 : 1) * (p.boost > 0 ? Math.min(p.might, TOP_PACE) : 1) * (blackFire(w) ? 1.3 : 1) * (p.slowed > 0 ? 0.45 : 1) * flow(w)
  const way = (w.held & RIGHT ? 1 : 0) - (w.held & LEFT ? 1 : 0)

  trySprint(w)
  if (way !== p.sprint) p.sprint = 0
  const pace = speed * (p.sprint ? SPRINT : 1)

  p.t++
  if (p.safe > 0) p.safe--
  if (p.slowed > 0) p.slowed--
  const recovers = p.cloak > 0 ? (realm(w, 'enten', 2) ? 2 : varied(w, 'enten', 2) ? 5 : 1) : blackFire(w) ? 2 : breathing(w) ? 1.5 : 1
  p.cooldowns[0] = Math.max(0, p.cooldowns[0] - recovers * flow(w) * (p.boost > 0 ? p.might : 1))
  // A shield still up doesn't recover, and what it swallowed doesn't bring it back sooner
  if (p.guard === 0 && p.stored === 0 && p.rime === 0) p.cooldowns[1] = Math.max(0, p.cooldowns[1] - recovers * flow(w))
  if (p.parryRest > 0) p.parryRest--
  if (p.riposte > 0) p.riposte--
  if (p.wind > 0) p.wind--
  if (p.dashRest > 0 && --p.dashRest === 0) p.dashes = 0
  if (grounded) {
    p.coyote = 0
    p.airJumps = 0
    p.bounced = false
  } else p.coyote++

  let gravity = true
  switch (p.state) {
    case 'free': {
      const want = way * pace
      p.vx += (want - p.vx) * (way ? PICK_UP : SETTLE)
      if (Math.abs(want - p.vx) < 0.1) p.vx = want
      if (way) p.face = way as Facing
      if (!tryDash(w) && !tryBlock(w) && !tryAbility(w) && !trySlash(w, grounded)) tryJump(w, grounded)
      break
    }
    case 'slash': {
      const s = slashes[p.step]!
      p.vx = p.t < s.to ? p.face * s.step * (p.sprint ? 2.4 : 1) : p.vx * 0.7
      const cut = () => {
        swing(w, s)
        if (p.t === s.to && p.step === 2 && has(w, 'third-wave')) addShot(w, { kind: 'wave', mine: true, x: p.x + p.face * 50, y: p.y + 48, vx: p.face * 10, w: 20, h: 40, damage: card(w, 'third-wave'), life: 40, pierce: true })
      }
      cut()
      // Lightning in the sword, or a boost: two ticks of the slash for every one that passes
      if ((imbued(w, 'kuregumo') || p.boost > 0) && p.t < s.next) {
        p.t++
        cut()
      }
      // Getting out of danger works before the cut lands too, just not in the middle of it
      if ((p.t < s.from || p.t > s.to) && (tryDash(w) || tryBlock(w))) break
      if (p.t > s.to && (tryAbility(w) || tryJump(w, grounded))) break
      if (p.t >= s.next && trySlash(w, grounded, (p.step + 1) % 3)) break
      if (p.t >= s.end || (p.t >= s.next && way)) enter(p, 'free')
      break
    }
    case 'air':
      p.vx = way * pace
      swing(w, airSlash)
      if (p.t > airSlash.to && (tryDash(w) || tryBlock(w) || tryAbility(w) || tryJump(w, grounded))) break
      if (grounded || p.t >= airSlash.end) enter(p, 'free')
      break
    case 'up':
    case 'down':
    case 'sweep': {
      const s = aimedSlashes[p.state]
      p.vx = grounded ? p.vx * 0.7 : way * pace
      swing(w, s, aims[p.state])
      // Quick to follow up, whichever way is held next
      if (p.t > s.to && (tryDash(w) || tryBlock(w) || tryAbility(w) || tryJump(w, grounded) || (p.t > s.to + 4 && trySlash(w, grounded)))) break
      if (p.t >= s.end || (p.state === 'down' && grounded)) enter(p, 'free')
      break
    }
    case 'plunge':
      p.vx = p.face * 3
      p.vy = p.t < 6 ? 0 : -19
      if (!grounded) break
      emit(w, { type: 'burst', kind: 'plunge', x: p.x, y: p.y, face: p.face, r: SHAKE })
      for (const foe of living(w)) if (touches(foe, p.x, p.y + 30, SHAKE, 60)) hurtFoe(w, foe, { damage: card(w, 'falling-star'), push: Math.sign(foe.x - p.x) * 5, lift: 7, slash: true })
      w.hold = Math.max(w.hold, 5)
      enter(p, 'free')
      break
    case 'cast': {
      const { windup, lasts } = w.kit.abilities[p.step as 0 | 1 | 2]
      p.vx = grounded ? p.vx * 0.6 : way * speed * 0.6
      if (p.t < windup) gravity = grounded
      if (p.t === windup) cast(w, p.step as Slot)
      if (p.step === 2) p.safe = Math.max(p.safe, 2)
      if (p.t > windup + 4 && tryDash(w)) break
      if (p.t >= lasts) enter(p, 'free')
      break
    }
    case 'block':
      p.vx = grounded ? p.vx * 0.75 : way * speed * 0.5
      if (tryDash(w) || trySlash(w, grounded, 0, false) || tryAbility(w)) break
      if (!(w.held & PARRY) && p.t >= 8) {
        // A missed parry has to be paid for, so tapping it all the time doesn't work
        if (p.riposte === 0) p.parryRest = 22
        enter(p, 'free')
      }
      break
    case 'dash':
      p.vx = p.face * DASH_SPEED * (imbued(w, 'kuregumo') ? 1.45 : 1)
      p.vy = 0
      gravity = false
      if (has(w, 'ghost-step') || imbued(w, 'kuregumo'))
        for (const foe of living(w))
          if (!p.struck.includes(foe.key) && touches(foe, p.x, p.y + 45, 26, 45)) {
            p.struck.push(foe.key)
            hurtFoe(w, foe, { damage: card(w, 'ghost-step') + (imbued(w, 'kuregumo') ? (varied(w, 'kuregumo', 0) ? 38 : 22) : 0), push: p.face * 2 })
            if (!imbued(w, 'kuregumo')) continue
            afflict(foe, 'stunned', varied(w, 'kuregumo', 0) ? 140 : 80)
            emit(w, { type: 'burst', kind: 'bolt', x: foe.x, y: foe.y, face: p.face, r: 40 })
          }
      if (p.t >= DASH_TICKS) {
        p.vx = p.face * pace
        enter(p, 'free')
      }
      break
    case 'hurt':
      if (p.dragged > 0) {
        p.dragged--
        p.vx = p.face * 22
      } else p.vx *= 0.92
      if (p.t >= 18) enter(p, 'free')
      break
    case 'dead':
      p.vx *= 0.9
  }

  const before = p.y
  p.x = clamp(p.x + p.vx, left + 24, right - 24)
  if (gravity) {
    // A short press makes a short jump
    const cut = p.vy > 3 && !(w.held & JUMP) && p.state === 'free' && !p.bounced ? 2.2 : 1
    // A moment of float at the top while the button is held, to aim from
    const float = w.held & JUMP && Math.abs(p.vy) < 1.6 ? 0.6 : 1
    p.vy = Math.max(p.vy - GRAVITY * cut * float, -20)
    p.y += p.vy
  }
  if (p.vy <= 0) {
    const ledge = ledgeUnder(w, p.x, before)
    if (ledge !== null && p.y <= ledge) {
      p.y = ledge
      p.vy = 0
    }
  }
  if (p.y <= 0) {
    p.y = 0
    p.vy = 0
  }
}

/** The highest ledge at x that is at or below `y`. Ledges are only solid from above. */
export const ledgeUnder = (w: World, x: number, y: number) => {
  let found: number | null = null
  const stretches = w.phase === 'open' ? [w.stretch, w.stretch + 1] : [w.stretch]
  for (const i of stretches)
    for (const ledge of w.plan.stretches[i]?.ledges ?? [])
      if (Math.abs(x - ledge.x - i * w.plan.wide) <= ledge.w / 2 + 8 && ledge.y <= y + 0.01 && (found === null || ledge.y > found)) found = ledge.y
  return found
}
const standing = (w: World) => w.player.vy <= 0 && ledgeUnder(w, w.player.x, w.player.y) === w.player.y
