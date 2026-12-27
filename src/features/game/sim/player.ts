import type { Slot } from '../rules/realms.ts'
import { cast, closeGarden, recall, sever, unleash } from './abilities.ts'
import { UNITED } from '../rules/realms.ts'
import { dashed, slashed, charged, lifted, QUILLS, shed, singe, stretch } from './passives.ts'
import { BREAKS, chargeOf, FLURRY, LEAST, REND, STRIKE } from '../rules/charge.ts'
import { AIMS, HANGS, HOLDS, PAST, popOf, QUICKENS, RISES_AGAIN } from '../rules/juggle.ts'
import { PARRY as TIMING, POISE } from '../rules/parry.ts'
import { gaugeOf, slashGrowth, slashLevel } from '../rules/growth.ts'
import { rankOf } from '../rules/combo.ts'
import { ASCENDED, castTimes, ECLOSION, GARDEN_REST, INKS } from '../rules/pool.ts'
import { addShot, afflict, ascended, blackFire, breathing, bounds, card, clamp, crossed, emit, flow, floorAt, grove, has, hurtFoe, imbued, ledgeUnder, living, parryLasts, realm, restOf, small, tall, tiredness, touches, united, varied, wide, zap } from './combat.ts'
import { DASH, DOWN, JUMP, LEFT, PARRY, PRIMARY, RIGHT, SECONDARY, SLASH, SPECIAL, UP, type Aim, type Facing, type Foe, type Player, type World } from './types.ts'

const RUN = 5
const JUMP_SPEED = 14.4
const AIR_JUMP = 13
const GRAVITY = 0.62
/** A dash: how long and how fast it goes, the ticks after it in which nothing can hurt yet, and how many fit in before it has to recover.
    Palebloom's is over sooner, may start in the middle of a cut or a technique, and leads into the next one after `chains` ticks. */
const DODGES = { ticks: 12, speed: 15, safe: 3, most: 1, chains: Infinity } as const
const FLITS = { ticks: 10, speed: 18, safe: 12, most: 3, chains: 6 } as const
const nimble = (w: World) => w.run.blade === 'koyoi'
const dodgeOf = (w: World) => (nimble(w) ? FLITS : DODGES)
const DASH_REST = 40
/** How long an early press still counts. */
const BUFFER = 9
const COYOTE = 7
/** How soon the second of two taps has to follow to start a sprint, and how much faster that is. */
export const DOUBLE_TAP = 15
const SPRINT = 1.6
/** How hard a rising slash throws the player up, from the ground and once more in the air. */
const RISE = 12.4
const AIR_RISE = 9
/** A slide: how fast it starts, what it loses each tick, how long it can last, and the running it takes. */
const SLIDE = { speed: 13.5, slows: 0.27, ticks: 34, after: 18 } as const
/** Share of the difference made up each tick when changing speed: setting off, turning round and stopping on the
    ground, steering in the air, and what the air alone takes off. */
const GRIP = { go: 0.24, turn: 0.36, stop: 0.28, air: 0.15, drift: 0.03 } as const
/** The most a boost speeds up the feet. Any faster and the player only bounces between the edges. */
const TOP_PACE = 2.2
/** A slam: damage and reach when it lands, what each step of the fall adds, and the most it can. */
const SLAM = { damage: 12, reach: 92, perFall: 0.07, most: 22 } as const

/** The share of its usual speed that is left while it charges. */
const GATHER_PACE = 0.78

/** The cut out of a charge: ticks until it sets off, how far ahead it cuts, and ticks after it arrives until the next thing can
    follow, a slash can, and it is over. */
export const DRAW = { off: 3, ahead: 62, next: 5, again: 9, rests: 20 } as const
/** Magatsumi's final form cuts twice: ticks after it arrives until the second cut takes everything on the way. */
export const REND_AFTER = 7
/** Each cut of a flurry: how far it reaches behind, ahead and up, how hard it pushes, and how hard the last one does.
    The dash before it stops `room` before whoever is in the way, so every cut lands, and going down `above` the ground. */
export const RUSH = { behind: 40, ahead: 112, tall: 60, push: 2, throws: 9, lift: 7, room: 54, above: 76 } as const

/** The three slashes: when they start and stop hitting, when they end, and what they do. */
export const slashes = [
  { from: 4, to: 8, next: 11, end: 20, reach: 98, damage: 10, push: 3, lift: 0, step: 3 },
  { from: 4, to: 8, next: 12, end: 21, reach: 102, damage: 11, push: 3, lift: 0, step: 3 },
  { from: 8, to: 13, next: 22, end: 30, reach: 124, damage: 20, push: 9, lift: 6, step: 6 },
] as const
/** Slashes aimed another way than ahead. Rising with the player, down with a slam, and low on both sides at once. */
export const aimedSlashes = {
  up: { from: 3, to: 13, end: 22, reach: 112, damage: 13, push: 1, lift: 12 },
  /** The same with both feet on the ground, which throws enemies up. It reaches as far as the last of the three slashes. */
  launch: { from: 4, to: 10, next: 14, end: 24, reach: 124, damage: 12, push: 1, lift: 12 },
  plunge: { from: 5, to: 999, end: 999, reach: 84, damage: 11, push: 1, lift: -6 },
  sweep: { from: 5, to: 9, end: 23, reach: 92, damage: 9, push: 6, lift: 5 },
} as const
const aims = { up: 'up', launch: 'up', plunge: 'down', sweep: 'low' } as const satisfies Record<keyof typeof aimedSlashes, Aim>
/** The three slashes in the air: ahead, back up, and a heavy one over the head. */
export const airSlashes = [
  { from: 3, to: 8, next: 11, end: 18, reach: 100, damage: 10, push: 2, lift: 3 },
  { from: 3, to: 8, next: 12, end: 19, reach: 102, damage: 10, push: 2, lift: 3 },
  { from: 6, to: 12, next: 19, end: 26, reach: 116, damage: 17, push: 4, lift: 4 },
] as const
/** Magatsumi's fully grown, on the ground: straight ahead, quick and hard, each one a long step after whoever it throws back. */
export const finalSlashes = [
  { from: 3, to: 7, next: 9, end: 17, reach: 112, damage: 12, push: 3, lift: 0, step: 6 },
  { from: 3, to: 7, next: 9, end: 17, reach: 116, damage: 13, push: 3, lift: 0, step: 6.5 },
  { from: 5, to: 10, next: 16, end: 24, reach: 146, damage: 24, push: 8, lift: 6, step: 10 },
] as const
export const slashesOf = (w: Pick<World, 'run'>) => (ascended(w) ? finalSlashes : slashes)
/** Every slash in the air carries the player this much further ahead each tick, after whoever it knocks back. Koyoi's short blade needs more of it. */
const FOLLOWS = { usual: 2.5, koyoi: 3.4 } as const
/** How much further every swing reaches for someone in the air, sideways, and up and down. */
const STRETCH = { x: 16, y: 46 } as const

export const createPlayer = (x: number, gauge: number): Player => ({
  x, y: 0, vx: 0, vy: 0, face: 1,
  gauge, state: 'free', t: 0, step: 0, struck: [],
  cooldowns: [0, 0], safe: 0, dashes: 0, dashRest: 0, airJumps: 0, risen: false, ran: 0, drop: 0, above: 0, follow: 0, followT: 0, aerial: 0, spare: 0, sprint: 0, dragged: 0, zeal: 0, counted: 0, coyote: 0,
  guard: 0, fed: [], cloak: 0, pollen: 0, flames: 0, slowed: 0, echo: 0, sparks: 0,
  parryRest: 0, riposte: 0, poise: 0, poiseT: 0, borrowed: 0, flit: 0, will: false, imbue: 0, coil: 0, grudge: 0, burst: 0, flock: 0, glaze: 0, plumes: [], plumesT: 0, flown: { hit: 0, of: 0 }, swooped: 0, volleys: [0, 0, 0], veil: 0, hush: 0, dance: 0, rounds: 0, ashes: false,
  rime: 0, night: 0, venom: 0, mask: 0, share: 0,
  rain: 0, stored: 0, boost: 0, might: 1, mending: 0, spared: 0, wake: 0, quills: 0, plucks: 0, spent: 0,
  gardenRest: 0, tier: 0, reborn: false, countered: 0,
  beat: 0, charge: 0, force: 0, travel: 0, outX: 0, outY: 0, aimX: 1, aimY: 0, lock: null, lunge: 0, began: 0,
  rising: 0, hang: 0, elan: 0, elanT: 0, quick: 'no',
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

/** The techniques that wait for a hit, Scarlet Maw and Rime. The player braces for these, and casts all others at full pace. */
const braces = (w: World, slot: Slot) => slot === 1 && (w.run.blade === 'enten' || varied(w, 'kuregumo', 1))

const tryAbility = (w: World) => {
  const p = w.player
  for (const [slot, button] of [[2, SPECIAL], [0, PRIMARY], [1, SECONDARY]] as const) {
    if (!wants(w, button)) continue
    // The feathers are out already: back they come, whatever the player goes on doing
    if (slot === 0 && p.plumes.some(({ back }) => !back)) {
      take(w, button)
      recall(w)
      continue
    }
    // What Divine Protection kept comes first
    if (slot === 1 && p.stored > 0 && p.guard === 0) {
      take(w, button)
      unleash(w)
      return true
    }
    const garden = slot === 2 && w.run.blade === 'magatsumi'
    if (garden) {
      // Fully grown, it is always open, and something else takes its place
      if (ascended(w)) {
        take(w, button)
        if (w.phase !== 'fight' || w.run.sever > 0 || w.run.pool < ECLOSION.costs || w.foes.some(({ state }) => state === 'rise')) continue
        w.run.pool -= ECLOSION.costs
        w.run.sever = ECLOSION.rests
        enter(p, 'sever')
        emit(w, { type: 'burst', kind: 'wings', x: p.x, y: p.y + 60, face: p.face, r: 0 })
        return true
      }
      if (p.gardenRest > 0 || w.run.pool === 0) continue
      if (w.run.open) {
        take(w, button)
        closeGarden(w)
        continue
      }
    } else if (slot === 2 ? p.gauge < gaugeOf(w.run.blade) : p.cooldowns[slot] > 0) continue
    take(w, button)
    if (garden) p.gardenRest = GARDEN_REST
    else if (slot === 2) p.gauge = gaugeOf(w.run.blade) < 100 ? p.gauge - gaugeOf(w.run.blade) : 0
    else p.cooldowns[slot] = restOf(w, slot)
    enter(p, 'cast', slot)
    return true
  }
  return false
}

/** Awakened Skybreak's lightning, which is in the feet as well. Dark Current's is only in the sword. */
const electric = (w: World) => imbued(w, 'kuregumo') && !varied(w, 'kuregumo', 0)

const tryDash = (w: World, grounded = false) => {
  const p = w.player
  if (!wants(w, DASH) || p.dashes >= dodgeOf(w).most + (has(w, 'second-step') ? 1 : 0)) return false
  const { ticks, safe } = dodgeOf(w)
  take(w, DASH)
  const low = grounded && (p.state === 'crouch' || (w.held & DOWN) > 0)
  const way = (w.held & RIGHT ? 1 : 0) - (w.held & LEFT ? 1 : 0)
  if (way) p.face = way as Facing
  p.dashes++
  p.dashRest = Math.round(DASH_REST * (1 - card(w, 'second-step')) * (electric(w) ? 0.5 : 1))
  if (!w.kit.abilities[1].realm) p.guard = 0
  if (electric(w)) emit(w, { type: 'burst', kind: 'bolt', x: p.x, y: p.y, face: p.face, r: 30 })
  if (nimble(w)) p.flit = ticks + safe
  if (low) {
    // Under whatever comes, and further than a dash
    enter(p, 'slide', 1)
    p.safe = Math.max(p.safe, DODGES.ticks, p.flit)
    dashed(w)
    emit(w, { type: 'slide', x: p.x, y: p.y })
    return true
  }
  enter(p, 'dash')
  p.safe = Math.max(p.safe, ticks + safe)
  dashed(w)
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
  const again = !grounded && p.coyote > COYOTE
  p.vy = (again ? AIR_JUMP : JUMP_SPEED) * lifted(w)
  p.risen = false
  p.y += 0.1
  p.coyote = 99
  // Strength gathered so far comes along
  if (p.state !== 'free' && p.state !== 'charge') enter(p, 'free')
  emit(w, { type: 'jump', x: p.x, y: p.y, big: again })
  return true
}

/** Holding the button on after a slash puts the sword away and gathers strength. */
const tryCharge = (w: World) => {
  const p = w.player
  if (!(w.held & SLASH) || wants(w, SLASH)) return false
  enter(p, 'charge')
  p.charge = 0
  emit(w, { type: 'charge', x: p.x, y: p.y })
  return true
}

/** From how far away a charged cut goes for someone in the air, and what being on the side nobody steers to counts for. */
const LOCKS = { reach: 460, aside: 260 } as const
/** Where the middle of someone is, from the middle of the player. */
const from = (p: Player, foe: Foe) => {
  const [x, y] = [foe.x - p.x, foe.y + tall(foe) / 2 - p.y - 46]
  return { x, y, far: Math.sqrt(x * x + y * y) }
}
/** Which way a charged cut is aimed by what is held right now. Down only counts with room below, or on a ledge. */
export const aimOf = (w: World) => {
  const p = w.player
  const x = (w.held & RIGHT ? 1 : 0) - (w.held & LEFT ? 1 : 0)
  const y = (w.held & UP ? 1 : 0) - (w.held & DOWN && p.y > 0 ? 1 : 0)
  // Both at once is halfway between them
  const long = x && y ? Math.SQRT1_2 : 1
  return { x: x * long, y: y * long }
}
/** Whoever a charged cut would go straight at if it were let go now: the nearest enemy in the air, if they are about where it is aimed. */
export const lockOf = (w: World) => {
  const p = w.player
  const aim = aimOf(w)
  let best: { foe: Foe; far: number } | null = null
  for (const foe of living(w)) {
    if (foe.state !== 'aloft') continue
    const { x, y, far } = from(p, foe)
    const counts = far + (p.face * x < 0 ? LOCKS.aside : 0)
    if ((aim.x || aim.y) && far > 60 && x * aim.x + y * aim.y < far * (aim.y ? AIMS.steep : AIMS.level)) continue
    if (far <= LOCKS.reach && (!best || counts < best.far)) best = { foe, far: counts }
  }
  return best?.foe
}

/** Lets go of what was gathered. */
const release = (w: World) => {
  const p = w.player
  const { style, ticks, near, far } = chargeOf(w.run.blade, slashLevel(w.run.grade), w.run.evo)
  const lock = lockOf(w)
  const aim = aimOf(w)
  if (aim.x) p.face = aim.x < 0 ? -1 : 1
  p.force = Math.min(1, p.charge / ticks)
  shed(w)
  p.travel = (near + (far - near) * p.force) * (1 + QUILLS.reach * p.spent)
  p.outX = p.x
  p.outY = p.y
  p.aimX = aim.y ? aim.x : p.face
  p.aimY = aim.y
  p.lock = lock?.key ?? null
  if (lock) {
    const to = from(p, lock)
    if (to.far > 8) [p.aimX, p.aimY] = [to.x / to.far, to.y / to.far]
    if (Math.abs(to.x) > 4) p.face = to.x < 0 ? -1 : 1
    p.travel = to.far + PAST
  }
  // Not out of sight, and not into the ground
  if (p.aimY > 0) p.travel = Math.min(p.travel, Math.max(60, (AIMS.top - p.y) / p.aimY))
  if (p.aimY < 0) p.drop = 9
  p.began = 0
  // Downwards, the thrusts come from as high above the ground as above an enemy
  if (style === 'flurry' && p.aimY < 0) p.travel = Math.max(1, Math.min(p.travel, (p.y - RUSH.above) / -p.aimY))
  p.lunge = style === 'flurry' ? p.travel : 0
  if (p.quick === 'ready') p.quick = 'used'
  enter(p, 'draw')
  p.vx = p.vy = 0
  p.safe = Math.max(p.safe, DRAW.off + 1)
  emit(w, { type: 'draw', style, x: p.x, y: p.y, face: p.face, force: p.force, far: p.travel, aimX: p.aimX, aimY: p.aimY, quills: p.spent })
}

/** Throws the player up along with a rising slash. */
const lift = (p: Player, speed: number) => {
  p.vy = speed
  p.y += 0.1
  p.risen = true
  p.coyote = 99
}

/** Pressing it slashes. */
const trySlash = (w: World, grounded: boolean, step = w.player.followT > 0 ? w.player.follow : 0) => {
  if (!wants(w, SLASH)) return false
  take(w, SLASH)
  const p = w.player
  // Turn with the held direction, so a combo can be aimed
  const way = (w.held & RIGHT ? 1 : 0) - (w.held & LEFT ? 1 : 0)
  if (way) p.face = way as Facing
  if (w.held & UP && (grounded || !p.risen)) {
    // With both feet on the ground, unless jump is held too: then the player leaves it with the blade. Again right after, it only goes up after them
    const planted = grounded && p.rising === 0
    enter(p, 'up', planted ? 1 : 0)
    if (planted) p.rising = RISES_AGAIN
    if (!planted) lift(p, grounded ? RISE : Math.max(p.vy, AIR_RISE))
    else if (w.held & JUMP) {
      take(w, JUMP)
      lift(p, RISE)
    }
    emit(w, { type: 'launch', x: p.x, y: p.y })
  } else if (w.held & DOWN) {
    enter(p, grounded ? 'sweep' : 'plunge')
    p.above = p.y
  } else enter(p, grounded ? 'slash' : 'air', grounded ? step : p.followT > 0 ? p.aerial : 0)
  return true
}

/** How far behind the player the upward slash still catches anyone. */
const BEHIND = 56
/** The area a slash covers: its middle, and half its width and height. */
const covers = (p: Player, aim: Aim, far: number) => {
  switch (aim) {
    case 'up':
      // From the ground it reaches as far ahead as the last slash of a combo, and a little behind
      if (p.step === 1) return { x: p.x + (p.face * (far - BEHIND)) / 2, y: p.y + 70 + far / 2, w: (far + BEHIND) / 2, h: far / 2 + 14 }
      return { x: p.x + p.face * 8, y: p.y + 70 + far / 2, w: 62, h: far / 2 + 14 }
    case 'down':
      return { x: p.x + p.face * 4, y: p.y + 24 - far / 2, w: 50, h: far / 2 + 14 }
    case 'low':
      return { x: p.x, y: p.y + 18, w: far, h: 26 }
    case 'side':
      return { x: p.x + (p.face * far) / 2 - p.face * 8, y: p.y + 46, w: far / 2 + 8, h: 52 }
  }
}

/** Everything that flies off a slash, or blooms along it. */
const throwOff = (w: World) => {
  const p = w.player
  const flying = { mine: true, x: p.x + p.face * 40, y: p.y + 48, vx: p.face * 12, pierce: true } as const
  if (imbued(w, 'enten')) addShot(w, { ...flying, kind: 'fish', w: 28, h: 40, damage: 14 * (1 + 0.1 * rankOf(w.combo)), life: 40, from: 0 })
  if (has(w, 'fever-pitch') && rankOf(w.combo) >= 3) addShot(w, { ...flying, kind: 'wave', w: 20, h: 40, damage: card(w, 'fever-pitch'), life: 34 })
  slashed(w)
  if (!imbued(w, 'koyoi')) return
  const x = p.x + p.face * 70
  const share = united(w) ? UNITED.share : 1
  const r = 140 + 10 * w.run.skills[0]
  // Never the last of it
  w.run.hp = Math.max(1, w.run.hp - w.stats.maxHp * 0.003 * share)
  emit(w, { type: 'burst', kind: 'lily', x, y: p.y + 48, face: p.face, r })
  w.from = 0
  for (const foe of living(w)) if (touches(foe, x, p.y + 48, r, 80)) hurtFoe(w, foe, { damage: 56 * share, push: p.face * 2 })
  w.from = null
}

/** Awakened Skybreak: whoever a dash passes through is shocked. */
const shocked = (w: World, foe: Foe) => {
  zap(w, foe)
  afflict(foe, 'stunned', 80)
  emit(w, { type: 'burst', kind: 'bolt', x: foe.x, y: foe.y, face: w.player.face, r: 40 })
}

/** Full enough, a charged attack breaks ordinary arrows and spirits. What bosses and rare enemies shoot goes through. */
const sunder = (w: World, x: number, y: number, halfW: number, halfH: number) => {
  if (w.player.force < BREAKS) return
  for (const shot of w.shots) {
    if (shot.mine || shot.grand || (shot.kind !== 'arrow' && shot.kind !== 'wisp') || shot.wait > 0 || shot.life <= 0 || Math.abs(shot.x - x) > halfW + shot.w || Math.abs(shot.y - y) > halfH + shot.h) continue
    shot.life = 0
    emit(w, { type: 'burst', kind: 'snap', x: shot.x, y: shot.y, face: w.player.face, r: 20 })
  }
}

/** Moves the player along the line of a charged cut. Aimed down, it goes through ledges, and along the ground once it gets there. Whether it can go on. */
const along = (p: Player, far: number) => {
  p.vx = p.aimX * far
  p.y = Math.max(0, p.y + p.aimY * far)
  if (p.aimY >= 0 || p.y > 0) return true
  p.aimY = 0
  p.aimX = Math.sign(p.aimX)
  return p.aimX !== 0
}

/** The cut out of a charge, on the tick it covers `along` units more. */
const strike = (w: World, far: number, again = false) => {
  const p = w.player
  const { power } = chargeOf(w.run.blade, slashLevel(w.run.grade), w.run.evo)
  const [x, y] = again ? [p.outX, p.outY] : [p.x, p.y]
  const a = { x: x - p.aimX * 26, y: y + 46 - p.aimY * 26 }
  const b = { x: p.x + p.aimX * (far + DRAW.ahead), y: p.y + 46 + p.aimY * (far + DRAW.ahead) }
  sunder(w, (a.x + b.x) / 2, (a.y + b.y) / 2, Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2 + 60)
  for (const foe of living(w)) {
    if (p.struck.includes(foe.key) || !crossed(foe, a, b, p.aimY)) continue
    // In full, no shield is enough
    if (p.force === 1) foe.shield = Math.min(foe.shield, 2)
    if (!hurtFoe(w, foe, { damage: STRIKE * (1 + (power - 1) * p.force) * (ascended(w) ? REND[again ? 1 : 0] : 1), push: p.face * 5, lift: 5, slash: true, drawn: true, last: true })) continue
    w.hold = Math.max(w.hold, p.struck.length ? 2 : p.force === 1 ? 8 : 5)
    p.struck.push(foe.key)
    singe(w, foe)
    if (p.force === 1 && w.run.blade === 'kumeyuri') afflict(foe, 'drunk', 240)
    if (electric(w)) shocked(w, foe)
  }
}

/** How far away along the line of a charged cut everyone on it stands. */
const onTheWay = (w: World, far: number) => {
  const p = w.player
  const [a, b] = [{ x: p.x, y: p.y + 46 }, { x: p.x + p.aimX * far, y: p.y + 46 + p.aimY * far }]
  return living(w)
    .filter((foe) => foe.state !== 'intro' && foe.state !== 'rise' && crossed(foe, a, b, p.aimY))
    .map((foe) => ({ key: foe.key, away: (foe.x - p.x) * p.aimX + (foe.y + tall(foe) / 2 - p.y - 46) * p.aimY, half: wide(foe) }))
    .filter(({ away, half }) => away > -half && away <= far)
}
/** How far a charged cut goes: just past the last enemy on its way, or all of it with nobody there. */
const carries = (w: World) => {
  const met = onTheWay(w, w.player.travel)
  return met.length ? Math.max(...met.map(({ away, half }) => away + half + PAST)) : w.player.travel
}

/** The dash before a flurry, up to the first enemy on its way. */
const close = (w: World) => {
  const p = w.player
  const { speed } = chargeOf(w.run.blade, 0)
  // Past everyone else, if it is after someone in the air
  const room = Math.min(p.lunge, ...onTheWay(w, p.lunge + RUSH.room + 60).filter(({ key }) => p.lock === null || key === p.lock).map(({ away, half }) => away - half - RUSH.room))
  const far = Math.max(0, Math.min(room, speed))
  p.safe = Math.max(p.safe, 4)
  const goes = along(p, far)
  p.lunge -= far
  p.step = p.t
  if (room > speed && goes) return
  p.lunge = 0
  p.began = p.t + 1
}

/** The flurry out of a charge: cut after cut, stepping after whoever is there. */
const rush = (w: World) => {
  const p = w.player
  const { power } = chargeOf(w.run.blade, slashLevel(w.run.grade), w.run.evo)
  const { cuts, every, shares, steps } = FLURRY
  const t = p.t - p.began
  p.safe = Math.max(p.safe, 4)
  // Keeps its point on whoever it went for
  const lock = p.lock === null ? undefined : living(w).find((foe) => foe.key === p.lock && foe.state === 'aloft')
  if (lock) {
    const to = from(p, lock)
    if (to.far > 20) [p.aimX, p.aimY] = [to.x / to.far, to.y / to.far]
    if (Math.abs(to.x) > 4) p.face = to.x < 0 ? -1 : 1
  }
  if (t === 0) throwOff(w)
  if (t % every === 0) {
    const n = t / every
    const last = n === cuts - 1
    // The first of them does the most
    const damage = STRIKE * (1 + (power - 1) * p.force) * shares[n]!
    const a = { x: p.x - p.aimX * RUSH.behind, y: p.y + 46 - p.aimY * RUSH.behind }
    const b = { x: p.x + p.aimX * RUSH.ahead, y: p.y + 46 + p.aimY * RUSH.ahead }
    emit(w, { type: 'cut', n, x: p.x, y: p.y, face: p.face, reach: RUSH.ahead, aimX: p.aimX, aimY: p.aimY })
    sunder(w, (a.x + b.x) / 2, (a.y + b.y) / 2, Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2 + RUSH.tall)
    for (const foe of living(w)) {
      if (!crossed(foe, a, b, p.aimY, RUSH.tall)) continue
      // In full, no shield outlasts the first cut
      if (p.force === 1) foe.shield = Math.min(foe.shield, 1)
      if (!hurtFoe(w, foe, { damage, push: p.face * (last ? RUSH.throws : RUSH.push), lift: last ? RUSH.lift : 0, slash: true, drawn: true, last, light: !last })) continue
      w.hold = Math.max(w.hold, last ? 5 : 1)
      if (last && electric(w)) shocked(w, foe)
    }
  }
  const met = onTheWay(w, 120).some(({ away, half }) => away > 0 && away < half + RUSH.room)
  p.vx = met ? 0 : p.aimX * steps
  // Up after them, but never down any further
  if (!met && p.aimY > 0) p.y += p.aimY * steps
  p.step = p.t
  if (t < cuts * every - 1) return
  p.travel = 0
  if (p.y > 0) p.vy = HOLDS
  // Counts from where it arrives
  p.step = p.t + 1
}

const swing = (w: World, { reach, damage, push, lift, from: low, to: high }: { reach: number; damage: number; push: number; lift: number; from: number; to: number }, aim: Aim = 'side', launch = false) => {
  const p = w.player
  const running = p.sprint !== 0 && aim === 'side'
  const far = reach * w.kit.reach * (1 + card(w, 'long-cut') + 0.08 * small(w, 'reach')) * (electric(w) ? 1.35 : 1) * (running ? 1.2 : 1)
  if (p.t === low) {
    emit(w, { type: 'slash', step: p.state === 'air' ? 3 + p.step : p.state === 'slash' || p.state === 'up' ? p.step : 0, aim, x: p.x, y: p.y, face: p.face, reach: far })
    throwOff(w)
  }
  if (p.t < low || p.t > high) return
  const area = covers(p, aim, far)
  for (const foe of living(w)) {
    const aloft = foe.state === 'aloft'
    if (p.struck.includes(foe.key) || !touches(foe, area.x, area.y, area.w + (aloft ? STRETCH.x : 0), area.h + (aloft ? STRETCH.y : 0))) continue
    p.struck.push(foe.key)
    // Both stay up there for as long as the blows go on
    if (aloft && p.coyote > 0 && aim !== 'down') {
      const share = popOf(tiredness(foe)) / popOf(0)
      p.vy = Math.max(p.vy, HOLDS * share)
      p.hang = Math.max(p.hang, Math.round(HANGS.ticks * share))
    }
    const way = aim === 'low' ? Math.sign(foe.x - p.x) || 1 : p.face
    if (!hurtFoe(w, foe, { damage: damage * grown(w) * (running ? 1.3 : 1), push: way * push, lift, slash: true, launch, last: (p.state === 'slash' || p.state === 'air') && p.step === 2 })) continue
    w.hold = Math.max(w.hold, damage >= 18 ? 7 : aim === 'side' ? 4 : 3)
  }
  // Spirits come apart at the edge of a blade
  for (const shot of w.shots) {
    if (shot.mine || shot.kind !== 'wisp' || shot.wait > 0 || shot.life <= 0 || Math.abs(shot.x - area.x) > area.w + shot.w || Math.abs(shot.y - area.y) > area.h + shot.h) continue
    shot.life = 0
    emit(w, { type: 'burst', kind: 'spark', x: shot.x, y: shot.y, face: p.face, r: 10 })
  }
}

/** How much harder normal attacks hit at their level. */
export const grown = (w: World) => (slashGrowth(slashLevel(w.run.grade)) / 100) * (w.run.blade === 'magatsumi' ? INKS[w.run.evo] : 1)
/** How many ticks of a slash pass in this one, which goes by the level of the normal attack. */
const beats = (w: World) => {
  const p = w.player
  p.beat += slashGrowth(slashLevel(w.run.grade))
  const passed = Math.floor(p.beat / 100)
  p.beat -= passed * 100
  return passed
}

/** Whether this tick of a slash passes twice, besides: always with lightning in the sword, golden pollen, torn scales or a boost, and two in five in the final form. Under the pollen of a black lily, every other one. */
export const hastened = (w: World) => imbued(w, 'kuregumo') || (grove(w) && (!united(w) || w.tick % 2 === 0)) || w.player.boost > 0 || (w.player.cloak > 0 && varied(w, 'enten', 2)) || (ascended(w) && w.tick % 5 < 2)

/** How much a tick of holding adds to a charge. */
export const gathersBy = (w: World) => (hastened(w) ? 2 : 1) * (w.player.quick === 'ready' ? QUICKENS.times : 1) * (w.player.quills === QUILLS.most ? QUILLS.gathers : 1)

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

/** Changes speed towards `want`, gently enough to feel the weight and quickly enough to obey. */
const steer = (p: Player, want: number, grounded: boolean) => {
  // Speed that was earned by a slide or a dash is carried through the air
  const carried = !grounded && want * p.vx > 0 && Math.abs(p.vx) > Math.abs(want)
  const grip = grounded ? (want === 0 ? GRIP.stop : want * p.vx < 0 ? GRIP.turn : GRIP.go) : want === 0 || carried ? GRIP.drift : GRIP.air
  p.vx += (want - p.vx) * grip
  if (Math.abs(want - p.vx) < 0.08) p.vx = want
}

/** Down in the air: a slam. Too close to the ground, it waits for the landing instead. */
const trySlam = (w: World, grounded: boolean) => {
  const p = w.player
  if (grounded || !wants(w, DOWN) || p.y - floorAt(w, p.x, p.y) < 46) return false
  take(w, DOWN)
  enter(p, 'plunge')
  p.above = p.y
  return true
}

/** Down on the ground: through a ledge, into a slide at a run, or into a crouch. */
const tryDown = (w: World, grounded: boolean) => {
  const p = w.player
  if (!grounded || !(w.held & DOWN)) return false
  if (wants(w, DOWN) && p.y > 0) {
    take(w, DOWN)
    Object.assign(p, { drop: 9, vy: -3, y: p.y - 0.5, coyote: 99 })
    if (p.state !== 'free') enter(p, 'free')
    return true
  }
  if (p.state === 'crouch') return false
  if (p.ran >= SLIDE.after || (p.sprint && Math.abs(p.vx) > RUN)) {
    p.face = p.vx < 0 ? -1 : 1
    enter(p, 'slide')
    emit(w, { type: 'slide', x: p.x, y: p.y })
  } else enter(p, 'crouch')
  return true
}

/** The end of a slam: the ground shakes, the more the longer the fall was. */
const crash = (w: World) => {
  const p = w.player
  const fell = Math.min(SLAM.most, Math.max(0, p.above - p.y) * SLAM.perFall)
  const reach = SLAM.reach * w.kit.reach + fell * 2.4 + (has(w, 'falling-star') ? 45 : 0)
  emit(w, { type: 'burst', kind: 'plunge', x: p.x, y: p.y, face: p.face, r: reach })
  if (has(w, 'falling-star')) emit(w, { type: 'burst', kind: 'star', x: p.x, y: p.y, face: p.face, r: reach })
  for (const foe of living(w))
    // Those in the air are shaken up as well, unless the blade has just met them on the way down
    if (foe.state === 'aloft' ? !p.struck.includes(foe.key) && touches(foe, p.x, p.y + 60, reach, 150) : touches(foe, p.x, p.y + 24, reach, 46)) hurtFoe(w, foe, { damage: SLAM.damage * grown(w) + fell + card(w, 'falling-star'), push: Math.sign(foe.x - p.x) * 6, lift: 8, slash: true })
  w.hold = Math.max(w.hold, 5)
}

export const movePlayer = (w: World) => {
  const p = w.player
  const { left, right } = bounds(w)
  const grounded = p.y <= 0 || standing(w)
  const speed = RUN * w.stats.speed * w.kit.speed * (p.cloak > 0 ? 1.35 : p.pollen > 0 ? (united(w) ? 1.2 : varied(w, 'koyoi', 1) ? 1.4 : realm(w, 'koyoi', 1) ? 1.3 : 1.18) : electric(w) ? 1.4 : imbued(w, 'kumeyuri') ? 1.2 : 1) * (p.boost > 0 ? Math.min(p.might, TOP_PACE) : 1) * (blackFire(w) ? 1.3 : ascended(w) ? ASCENDED.speed : 1) * (p.slowed > 0 ? 0.45 : 1) * (1 + POISE.speed * p.poise) * flow(w)
  const way = (w.held & RIGHT ? 1 : 0) - (w.held & LEFT ? 1 : 0)

  trySprint(w)
  if (way !== p.sprint) p.sprint = 0
  const pace = speed * (p.sprint ? SPRINT : 1)

  p.t++
  if (p.safe > 0) p.safe--
  if (p.drop > 0) p.drop--
  if (p.slowed > 0) p.slowed--
  if (p.followT > 0) p.followT--
  p.ran = grounded && way !== 0 && way * p.vx > speed * 0.8 ? p.ran + 1 : p.state === 'slide' ? p.ran : 0
  const recovers = p.cloak > 0 ? (realm(w, 'enten', 2) ? 2 : varied(w, 'enten', 2) ? 4 : 1) : blackFire(w) ? 2 : breathing(w) ? (varied(w, 'koyoi', 1) ? 2 : 1.5) : 1
  if (united(w)) p.cooldowns = [restOf(w, 0), restOf(w, 1)]
  else p.cooldowns[0] = Math.max(0, p.cooldowns[0] - recovers * flow(w) * (p.boost > 0 ? p.might : 1))
  // A shield still up doesn't recover, and what it swallowed doesn't bring it back sooner
  if (p.guard === 0 && p.stored === 0 && p.rime === 0 && !united(w)) p.cooldowns[1] = Math.max(0, p.cooldowns[1] - recovers * flow(w))
  if (p.parryRest > 0) p.parryRest--
  if (p.rising > 0) p.rising--
  if (p.hang > 0) p.hang--
  if (p.elanT > 0 && --p.elanT === 0) Object.assign(p, { elan: 0, quick: 'no' })
  if (p.riposte > 0) p.riposte--
  if (p.borrowed > 0) p.borrowed--
  if (p.flit > 0) p.flit--
  if (p.poiseT > 0 && --p.poiseT === 0) p.poise = 0
  if (p.countered > 0) p.countered--
  if (p.gardenRest > 0) p.gardenRest--
  if (p.dashRest > 0 && --p.dashRest === 0) p.dashes = 0
  if (grounded) {
    p.coyote = 0
    p.airJumps = 0
    p.aerial = 0
    p.risen = false
    p.hang = 0
  } else p.coyote++

  let gravity = true
  switch (p.state) {
    case 'free':
      steer(p, way * pace, grounded)
      if (way) p.face = way as Facing
      if (!tryDash(w, grounded) && !tryBlock(w) && !tryAbility(w) && !trySlash(w, grounded) && !tryJump(w, grounded) && !trySlam(w, grounded) && !tryDown(w, grounded)) tryCharge(w)
      break
    case 'crouch':
      p.vx *= 0.78
      if (way) p.face = way as Facing
      if (tryDash(w, grounded) || tryBlock(w) || tryAbility(w) || trySlash(w, grounded) || tryJump(w, grounded) || tryDown(w, grounded) || tryCharge(w)) break
      if (!(w.held & DOWN) || !grounded) enter(p, 'free')
      break
    case 'slide':
      p.vx = p.face * Math.max(0, SLIDE.speed - p.t * SLIDE.slows) * Math.max(1, Math.min(1.35, speed / RUN))
      // Takes the feet from under whoever is in the way
      for (const foe of living(w))
        if (!p.struck.includes(foe.key) && touches(foe, p.x + p.face * 14, p.y + 16, 24, 16)) {
          p.struck.push(foe.key)
          hurtFoe(w, foe, { damage: 6 + card(w, 'ghost-step'), push: p.face * 2, lift: 7 })
        }
      if (!grounded) {
        enter(p, 'free')
        break
      }
      if (p.t > 4 && (trySlash(w, grounded, 0) || tryJump(w, grounded) || tryAbility(w))) break
      if (p.t > 12 && tryBlock(w)) break
      if (p.t >= SLIDE.ticks || way === -p.face || (p.t > 10 && !(w.held & DOWN) && p.step === 0)) enter(p, w.held & DOWN ? 'crouch' : 'free')
      break
    case 'slash': {
      const s = slashesOf(w)[p.step]!
      // The feet carry on under the blade. Standing still, each cut takes a step
      if (way) steer(p, way * pace * (p.step === 2 ? 0.7 : 0.88), grounded)
      else if (p.t < s.to) p.vx += (p.face * s.step - p.vx) * 0.5
      else p.vx *= 0.8
      const cut = () => {
        swing(w, s)
        if (p.t === s.to && p.step === 2 && has(w, 'third-wave')) addShot(w, { kind: 'wave', mine: true, x: p.x + p.face * 50, y: p.y + 48, vx: p.face * 10, w: 20, h: 40, damage: card(w, 'third-wave'), life: 40, pierce: true })
      }
      p.t--
      for (let i = beats(w); i > 0; i--) {
        p.t++
        cut()
      }
      // Lightning in the sword, or a boost: two ticks of the slash for every one that passes
      if (hastened(w) && p.t < s.next) {
        p.t++
        cut()
      }
      p.follow = (p.step + 1) % 3
      p.followT = 24
      // Getting away works before the cut lands too, just not in the middle of it
      if (nimble(w) && tryDash(w, grounded)) break
      if ((p.t < s.from || p.t > s.to) && (tryDash(w, grounded) || tryBlock(w) || tryJump(w, grounded))) break
      if (p.t > s.to && tryAbility(w)) break
      if (p.t >= s.next && (trySlash(w, grounded, p.follow) || tryCharge(w))) break
      if (p.t >= s.end || (p.t >= s.next && way)) enter(p, 'free')
      break
    }
    case 'air': {
      const s = airSlashes[p.step]!
      steer(p, p.t < s.to && way !== -p.face ? p.face * Math.max(pace * Math.abs(way), w.run.blade === 'koyoi' ? FOLLOWS.koyoi : FOLLOWS.usual) : way * pace, grounded)
      // Hangs for the length of the cut
      if (p.t < s.to && p.vy < -2) p.vy = -2
      p.t--
      for (let i = beats(w); i > 0; i--) {
        p.t++
        swing(w, s)
      }
      if (ascended(w) && hastened(w)) {
        p.t++
        swing(w, s)
      }
      p.aerial = (p.step + 1) % 3
      p.followT = 24
      if (nimble(w) && tryDash(w)) break
      if (p.t > s.to && (tryDash(w) || tryBlock(w) || tryAbility(w) || tryJump(w, grounded) || trySlam(w, grounded))) break
      if (p.t >= s.next && (trySlash(w, grounded) || tryCharge(w))) break
      if (grounded || p.t >= s.end) enter(p, 'free')
      break
    }
    case 'up':
    case 'sweep': {
      // Which of the two slashes upwards it is was settled as it began
      const planted = p.state === 'up' && p.step === 1
      const kind = planted ? 'launch' : p.state
      const s = aimedSlashes[kind]
      const next = planted ? aimedSlashes.launch.next : s.to + 4
      steer(p, way * pace * (grounded ? (p.state === 'sweep' ? 0.45 : planted ? 0.6 : 1) : 1), p.state === 'sweep' && Math.abs(p.vx) > pace ? false : grounded)
      // Jumping in the middle of it takes the player up along with the enemy
      if (planted && grounded && p.t <= s.to && wants(w, JUMP)) {
        take(w, JUMP)
        lift(p, RISE)
      }
      p.t--
      for (let i = beats(w); i > 0; i--) {
        p.t++
        swing(w, s, aims[kind], planted)
      }
      if (ascended(w) && hastened(w)) {
        p.t++
        swing(w, s, aims[kind], planted)
      }
      // Quick to follow up, whichever way is held next
      if (nimble(w) && tryDash(w, grounded)) break
      if (p.t > s.to && (tryDash(w, grounded) || tryBlock(w) || tryAbility(w) || tryJump(w, grounded) || trySlam(w, grounded) || (p.t >= next && (trySlash(w, grounded) || tryCharge(w))))) break
      if (p.t >= s.end || (p.state === 'up' && !planted && grounded && p.t > 4)) enter(p, 'free')
      break
    }
    case 'plunge':
      steer(p, way * speed * 0.7, false)
      p.vy = p.t < aimedSlashes.plunge.from ? 1 : -21
      swing(w, aimedSlashes.plunge, 'down')
      if (tryDash(w) || tryAbility(w)) break
      if (!grounded || p.t < aimedSlashes.plunge.from) break
      crash(w)
      enter(p, 'free')
      break
    case 'cast': {
      const { windup, lasts } = castTimes(w.run, w.kit, p.step as Slot)
      if (braces(w, p.step as Slot)) {
        steer(p, way * speed * 0.6, grounded)
        if (p.t < windup) gravity = grounded
      } else steer(p, way * pace, grounded)
      if (p.t === windup) cast(w, p.step as Slot)
      if (p.step === 2 && w.run.blade !== 'magatsumi') p.safe = Math.max(p.safe, 2)
      // A technique that is on its way is still paid for, so it has to have been cast
      if (nimble(w) && p.t > windup && tryDash(w, grounded)) break
      if (p.t > windup + 4 && (tryDash(w, grounded) || tryJump(w, grounded))) break
      if (p.t >= lasts) enter(p, 'free')
      break
    }
    case 'sever':
      p.vx = p.vy = 0
      gravity = false
      p.safe = Math.max(p.safe, 20)
      if (p.t === ECLOSION.cuts) emit(w, { type: 'burst', kind: 'slash', x: p.x, y: p.y + 50, face: p.face, r: 0 })
      if (p.t === ECLOSION.lands) sever(w)
      if (p.t >= ECLOSION.lasts) enter(p, 'free')
      break
    case 'block':
      steer(p, way * speed * 0.35, grounded)
      if (tryDash(w, grounded) || trySlash(w, grounded, 0) || tryAbility(w) || tryJump(w, grounded)) break
      // A tap is as good as holding it: the whole time to parry counts either way
      if (!(w.held & PARRY) && p.t >= (p.step === 1 && p.riposte === 0 ? parryLasts(w) : 8)) {
        // A missed parry has to be paid for, so tapping it all the time doesn't work
        if (p.riposte === 0) p.parryRest = TIMING.rests
        enter(p, 'free')
      }
      break
    case 'dash':
      p.vx = p.face * dodgeOf(w).speed * (electric(w) ? 1.45 : 1)
      p.vy = 0
      gravity = false
      if (has(w, 'ghost-step') || electric(w))
        for (const foe of living(w))
          if (!p.struck.includes(foe.key) && touches(foe, p.x, p.y + 45, 26, 45)) {
            p.struck.push(foe.key)
            if (has(w, 'ghost-step')) emit(w, { type: 'burst', kind: 'ghost', x: foe.x, y: foe.y + tall(foe) / 2, face: p.face, r: 0 })
            hurtFoe(w, foe, { damage: card(w, 'ghost-step') + (electric(w) ? 22 : 0), push: p.face * 2 })
            if (!electric(w)) continue
            shocked(w, foe)
          }
      // Straight on into a slash or a jump, once it has covered some ground
      if (p.t >= dodgeOf(w).chains && tryDash(w, grounded)) break
      if (p.t >= dodgeOf(w).ticks - 3 && (trySlash(w, grounded, 0) || tryJump(w, grounded))) break
      if (p.t >= dodgeOf(w).ticks) {
        p.vx = p.face * Math.max(pace, 8)
        enter(p, 'free')
      }
      break
    case 'charge': {
      // A little slower on the feet, and free to dodge
      steer(p, way * speed * GATHER_PACE, grounded)
      if (way) p.face = way as Facing
      const { ticks } = chargeOf(w.run.blade, slashLevel(w.run.grade), w.run.evo)
      const before = p.charge
      p.charge = Math.min(ticks, p.charge + gathersBy(w))
      if (before < ticks && p.charge === ticks) emit(w, { type: 'charged', x: p.x, y: p.y })
      if (tryDash(w, grounded) || tryBlock(w) || tryAbility(w)) break
      if (w.held & SLASH) tryJump(w, grounded)
      else if (p.charge < LEAST) enter(p, 'free')
      else release(w)
      break
    }
    case 'draw': {
      p.vx = p.vy = 0
      gravity = p.travel === 0
      if (p.t < DRAW.off) break
      if (p.travel > 0 && chargeOf(w.run.blade, 0).style === 'flurry') {
        if (p.began === 0) close(w)
        else rush(w)
        break
      }
      if (p.travel > 0) {
        const { speed: pace } = chargeOf(w.run.blade, slashLevel(w.run.grade), w.run.evo)
        // Whoever it has locked onto is as far as it goes
        if (p.t === DRAW.off && p.lock === null) p.travel = carries(w)
        const far = Math.min(p.travel, pace)
        p.safe = Math.max(p.safe, 4)
        if (p.t === DRAW.off) throwOff(w)
        strike(w, far)
        p.travel = along(p, far) ? p.travel - far : 0
        if (p.travel <= 0 && p.y > 0) p.vy = HOLDS
        // Counts from where it arrives
        if (p.travel > 0) p.step = p.t
        else p.step = p.t + 1
        break
      }
      // It is a dash, too
      if (p.t === p.step) {
        dashed(w, { x: p.outX, y: p.outY })
        if (p.force === 1) charged(w)
        // Ready to go on with whoever it was
        const lock = p.lock === null ? undefined : living(w).find(({ key }) => key === p.lock)
        if (lock) p.hang = Math.max(p.hang, HANGS.ticks)
      }
      if (p.t === p.step + DRAW.next && p.lock !== null && !way) {
        const lock = living(w).find(({ key }) => key === p.lock)
        if (lock) p.face = lock.x < p.x ? -1 : 1
      }
      const twice = ascended(w)
      const rested = p.t - p.step
      if (twice && rested === REND_AFTER) {
        p.struck = []
        emit(w, { type: 'burst', kind: 'rend', x: p.outX, y: p.outY, face: p.face, r: p.force, toX: p.x, toY: p.y })
        strike(w, 0, true)
      }
      if (rested >= (twice ? REND_AFTER + 2 : DRAW.next) && (tryDash(w, grounded) || tryBlock(w) || tryAbility(w) || tryJump(w, grounded))) break
      if (rested >= DRAW.again && trySlash(w, grounded, 0)) break
      if (rested >= DRAW.rests + (twice ? 6 : 0)) enter(p, 'free')
      break
    }
    case 'hurt':
      if (p.dragged > 0) {
        p.dragged--
        p.vx = p.face * 22
      } else p.vx *= 0.92
      if (p.t >= 16) enter(p, 'free')
      break
    case 'dead':
      p.vx *= 0.9
  }

  const before = p.y
  p.x = clamp(p.x + p.vx, left + 24, right - 24)
  if (p.state === 'dash' || p.state === 'slide') stretch(w)
  if (gravity) {
    // A short press makes a short jump
    const cut = p.vy > 3 && !(w.held & JUMP) && p.state === 'free' && !p.risen ? 2.2 : 1
    // A moment of float at the top while the button is held, to aim from
    const float = w.held & JUMP && Math.abs(p.vy) < 1.8 ? 0.55 : 1
    p.vy = Math.max(p.vy - GRAVITY * cut * float * (p.hang > 0 && p.state !== 'plunge' ? HANGS.weight : 1), -21)
    p.y += p.vy
  }
  if (p.vy <= 0 && p.drop === 0) {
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

const standing = (w: World) => w.player.vy <= 0 && w.player.drop === 0 && ledgeUnder(w, w.player.x, w.player.y) === w.player.y
