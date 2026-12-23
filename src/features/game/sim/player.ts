import { cast, mukade } from './abilities'
import { STAGE } from '../rules/levels'
import { bounds, clamp, emit, has, hurtFoe, living, touches } from './combat'
import { DASH, JUMP, LEFT, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, type Facing, type Player, type World } from './types'

const RUN = 4.7
const JUMP_SPEED = 12.6
const GRAVITY = 0.62
const DASH_TICKS = 12
const DASH_SPEED = 15
const DASH_REST = 40
/** How long an early press still counts. */
const BUFFER = 9
const COYOTE = 6
/** Falling Star's radius. */
const SHAKE = 135

/** The three slashes: when they start and stop hitting, when they end, and what they do. */
export const slashes = [
  { from: 4, to: 8, next: 11, end: 20, reach: 98, damage: 10, push: 3, lift: 0, step: 3 },
  { from: 4, to: 8, next: 12, end: 21, reach: 102, damage: 11, push: 3, lift: 0, step: 3 },
  { from: 8, to: 13, next: 22, end: 30, reach: 124, damage: 20, push: 9, lift: 6, step: 6 },
] as const
const airSlash = { from: 3, to: 10, end: 20, reach: 98, damage: 11 } as const

export const createPlayer = (x: number, gauge: number): Player => ({
  x, y: 0, vx: 0, vy: 0, face: 1,
  gauge, state: 'free', t: 0, step: 0, struck: [],
  cooldowns: [0, 0], safe: 0, dashes: 0, dashRest: 0, airJumps: 0, coyote: 0,
  guard: 0, absorbed: 0, cloak: 0, flames: 0, slowed: 0, echo: 0, sparks: 0,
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
    if (slot === 2 ? p.gauge < 100 : p.cooldowns[slot] > 0) continue
    take(w, button)
    if (slot === 2) p.gauge = 0
    else p.cooldowns[slot] = Math.round(w.kit.abilities[slot].cooldown * w.stats.cooldown)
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
  p.dashRest = DASH_REST
  p.guard = 0
  enter(p, 'dash')
  p.safe = Math.max(p.safe, DASH_TICKS + 3)
  emit(w, { type: 'dash', x: p.x, y: p.y })
  return true
}

const tryJump = (w: World, grounded: boolean) => {
  const p = w.player
  if (!wants(w, JUMP)) return false
  if (!grounded && p.coyote > COYOTE) {
    if (p.airJumps >= (has(w, 'sky-step') ? 1 : 0)) return false
    p.airJumps++
  }
  take(w, JUMP)
  p.vy = JUMP_SPEED
  p.y += 0.1
  p.coyote = 99
  if (p.state !== 'free') enter(p, 'free')
  emit(w, { type: 'jump', x: p.x, y: p.y })
  return true
}

const trySlash = (w: World, grounded: boolean, step = 0) => {
  if (!wants(w, SLASH)) return false
  take(w, SLASH)
  const p = w.player
  // Turn with the held direction, so a combo can be aimed
  const way = (w.held & RIGHT ? 1 : 0) - (w.held & LEFT ? 1 : 0)
  if (way) p.face = way as Facing
  if (!grounded && has(w, 'falling-star')) enter(p, 'plunge')
  else enter(p, grounded ? 'slash' : 'air', step)
  return true
}

const swing = (w: World, reach: number, damage: number, push: number, lift: number, low: number, high: number) => {
  const p = w.player
  const far = reach * w.kit.reach * (has(w, 'long-cut') ? 1.25 : 1)
  if (p.t === low) emit(w, { type: 'slash', step: p.state === 'air' ? 3 : p.step, x: p.x, y: p.y, face: p.face, reach: far })
  if (p.t < low || p.t > high) return
  for (const foe of living(w)) {
    if (p.struck.includes(foe.key) || !touches(foe, p.x + (p.face * far) / 2 - p.face * 8, p.y + 46, far / 2 + 8, 52)) continue
    p.struck.push(foe.key)
    if (hurtFoe(w, foe, { damage, push: p.face * push, lift, slash: true })) w.hold = Math.max(w.hold, damage >= 18 ? 6 : 3)
  }
}

export const movePlayer = (w: World) => {
  const p = w.player
  const { left, right } = bounds(w)
  const grounded = p.y <= 0 || standing(w)
  const speed = RUN * w.stats.speed * w.kit.speed * (p.cloak > 0 ? 1.35 : 1) * (p.slowed > 0 ? 0.45 : 1)
  const way = (w.held & RIGHT ? 1 : 0) - (w.held & LEFT ? 1 : 0)

  p.t++
  if (p.safe > 0) p.safe--
  if (p.slowed > 0) p.slowed--
  for (const i of [0, 1] as const) if (p.cooldowns[i] > 0) p.cooldowns[i]--
  if (p.dashRest > 0 && --p.dashRest === 0) p.dashes = 0
  if (grounded) {
    p.coyote = 0
    p.airJumps = 0
  } else p.coyote++

  let gravity = true
  switch (p.state) {
    case 'free':
      p.vx = way * speed
      if (way) p.face = way as Facing
      if (!tryDash(w) && !tryAbility(w) && !trySlash(w, grounded)) tryJump(w, grounded)
      break
    case 'slash': {
      const s = slashes[p.step]!
      p.vx = p.t < s.to ? p.face * s.step : p.vx * 0.7
      swing(w, s.reach, s.damage, s.push, s.lift, s.from, s.to)
      if (p.t === s.to && p.step === 2 && has(w, 'third-wave'))
        w.shots.push({ key: w.nextKey++, kind: 'wave', mine: true, x: p.x + p.face * 50, y: p.y + 48, vx: p.face * 10, vy: 0, w: 20, h: 40, gravity: 0, damage: 12, life: 40, wait: 0, pierce: true, struck: [] })
      if (p.t > s.to && (tryDash(w) || tryAbility(w) || tryJump(w, grounded))) break
      if (p.t >= s.next && trySlash(w, grounded, (p.step + 1) % 3)) break
      if (p.t >= s.end || (p.t >= s.next && way)) enter(p, 'free')
      break
    }
    case 'air':
      p.vx = way * speed
      swing(w, airSlash.reach, airSlash.damage, 3, 3, airSlash.from, airSlash.to)
      if (p.t > airSlash.to && (tryDash(w) || tryAbility(w) || tryJump(w, grounded))) break
      if (grounded || p.t >= airSlash.end) enter(p, 'free')
      break
    case 'plunge':
      p.vx = p.face * 3
      p.vy = p.t < 6 ? 0 : -19
      if (!grounded) break
      emit(w, { type: 'burst', kind: 'plunge', x: p.x, y: p.y, face: p.face, r: SHAKE })
      for (const foe of living(w)) if (touches(foe, p.x, p.y + 30, SHAKE, 60)) hurtFoe(w, foe, { damage: 22, push: Math.sign(foe.x - p.x) * 5, lift: 7, slash: true })
      w.hold = Math.max(w.hold, 5)
      enter(p, 'free')
      break
    case 'cast': {
      const { windup, lasts } = w.kit.abilities[p.step as 0 | 1 | 2]
      p.vx = grounded ? p.vx * 0.6 : way * speed * 0.6
      if (p.t < windup) gravity = grounded
      if (p.t === windup) cast(w, p.step)
      if (w.run.blade === 'magatsumi' && p.step === 2 && (p.t === windup + 11 || p.t === windup + 22)) mukade(w)
      if (p.step === 2) p.safe = Math.max(p.safe, 2)
      if (p.t > windup + 4 && tryDash(w)) break
      if (p.t >= lasts) enter(p, 'free')
      break
    }
    case 'dash':
      p.vx = p.face * DASH_SPEED
      p.vy = 0
      gravity = false
      if (has(w, 'ghost-step'))
        for (const foe of living(w))
          if (!p.struck.includes(foe.key) && touches(foe, p.x, p.y + 45, 26, 45)) {
            p.struck.push(foe.key)
            hurtFoe(w, foe, { damage: 13, push: p.face * 2 })
          }
      if (p.t >= DASH_TICKS) {
        p.vx = p.face * speed
        enter(p, 'free')
      }
      break
    case 'hurt':
      p.vx *= 0.92
      if (p.t >= 18) enter(p, 'free')
      break
    case 'dead':
      p.vx *= 0.9
  }

  const before = p.y
  p.x = clamp(p.x + p.vx, left + 24, right - 24)
  if (gravity) {
    // A short press makes a short jump
    const cut = p.vy > 3 && !(w.held & JUMP) && p.state === 'free' ? 2.2 : 1
    p.vy = Math.max(p.vy - GRAVITY * cut, -20)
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
      if (Math.abs(x - ledge.x - i * STAGE) <= ledge.w / 2 + 8 && ledge.y <= y + 0.01 && (found === null || ledge.y > found)) found = ledge.y
  return found
}
const standing = (w: World) => w.player.vy <= 0 && ledgeUnder(w, w.player.x, w.player.y) === w.player.y
