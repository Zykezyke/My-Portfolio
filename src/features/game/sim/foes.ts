import { bosses, CLAIMS, foes, FURY, phasesOf, RIFT, RIFT_WINDS, type BossId, type FoeId, type Move, type Trait } from '../rules/foes.ts'
import { difficulties, RIVALRY } from '../rules/difficulty.ts'
import { BOSS_SLOWS, HANGS, LAUNCH, RARE, RECOVERS } from '../rules/juggle.ts'
import { attackers, pace, toughness } from '../rules/levels.ts'
import { DARTS, NEEDLES, WINGS } from '../rules/pool.ts'
import { between, draw, roll } from '../rules/rng.ts'
import { turned, wave } from '../rules/steady.ts'
import { bloom, BLOOMS, TIDE_WARNS } from './abilities.ts'
import { INKED, slice } from './passives.ts'
import { addShot, addZone, afflict, alive, bounds, CHARRED, chill, claiming, clamp, cleave, emit, final, FIRM, floorAt, fury, heal, HEATS, height, hostile, hurtFoe, hurtPlayer, hushed, ice, ledgeUnder, living, might, PETALS, realm, rifting, scatter, tall, touches, towards, varied, weakest, wide, ZAPS } from './combat.ts'
import { statuses, type Facing, type Foe, type Shot, type Status, type World } from './types.ts'

const GRAVITY = 0.62

/** What the dragonflies do to whoever they pierce, besides hurting them. */
const pierced = (w: World, foe: Foe, { stage = 0 }: Shot) => {
  const p = w.player
  const needle = realm(w, 'magatsumi', 0) ? NEEDLES[stage] : null
  const wings = varied(w, 'magatsumi', 0) ? WINGS[stage] : null
  if (needle) afflict(foe, 'cracked', needle.cracks)
  if (wings || stage >= 2) afflict(foe, 'stunned', wings?.stuns ?? 40)
  if (wings?.gathers && foe.perch === null && !foe.type.still) foe.vx = clamp((p.x - foe.x) * 0.11, -40, 40) * (foe.boss ? 0.3 : 1)
  const besides = needle?.besides ?? wings?.besides ?? (stage === 3 ? DARTS : null)
  if (!besides) return
  if (besides.blinds) afflict(foe, 'blinded', besides.blinds)
  if (besides.slows) afflict(foe, 'slowed', besides.slows)
  if (besides.heals) heal(w, w.stats.maxHp * besides.heals)
  p.cooldowns[1] = Math.max(0, p.cooldowns[1] - besides.sooner)
}
const FLINCH = 22
const ARRIVE = 14
/** How fast they run in. */
const COMES = 8.5
/** How much faster than their usual walk everyone moves. Bosses gain less, being quick enough to keep up. */
const HASTE = 1.55
const BOSS_HASTE = 1.25
/** Further from the player than this, they run. */
const FAR = 520
/** Ticks between two moves of a boss's string, and how long it walks before it gives one up. */
const BEAT = 7
const PATIENCE = 46
/** Ticks a boss takes to stand up again. */
const RISE = 80
/** Ticks the ground stays deadly. */
const TIDE_LASTS = 70
/** The Peerless One takes his time over it, but for the last one, which goes straight into his cut. */
export const risesFor = (foe: Foe) => (final(foe) ? CLAIMS.cuts : foe.id === 'shadow' ? 130 : RISE)

const isBoss = (id: FoeId | BossId): id is BossId => id in bosses

/** Once it has shown everything on its fifth hundredth level, the Shadow only grows stronger, each time it comes. */
const shadowMight = ({ run }: World) => (1 + Math.max(0, Math.floor((run.level - 500) / 50)) * 0.12) * (RIVALRY[run.difficulty]?.[run.blade] ?? 1)

export const addFoe = (w: World, id: FoeId | BossId, x: number, traits: readonly Trait[] = [], perch: number | null = null, seals: number | null = null) => {
  const boss = isBoss(id)
  const type = boss ? bosses[id] : foes[id]
  const tough = toughness(w.run.level)
  const hard = difficulties[w.run.difficulty]
  // Bosses come back many levels later, so they grow a little faster than the rest
  const maxHp = Math.round(type.hp * tough.hp * (boss ? hard.boss : hard.hp) * (id === 'shadow' ? shadowMight(w) : 1))
  const foe: Foe = {
    key: w.nextKey++, id, boss, type, moves: boss ? phasesOf(id, w.run.level)[0]!.moves : type.moves, stray: 0, astray: 0,
    x, y: perch ?? 0, vx: 0, vy: 0, face: x < w.player.x ? 1 : -1,
    hp: maxHp, maxHp, strength: tough.damage * (boss ? hard.bossDamage : hard.damage) * (id === 'shadow' ? 0.62 * shadowMight(w) : boss ? 0.95 : 1), traits, ward: traits.includes('warded') ? 3 : 0,
    state: 'arrive', t: 0, move: 0, rest: Math.round(between(w.run.rng, 12, 48)), shaken: 0, struck: false, perch, settles: 0, climb: 0, leaps: 0, drop: 0, brace: 0, juggled: 0, lifted: [0, 0, 0], hung: 0, planted: 0, worn: [], heat: HEATS.usual, lilies: 0, sown: 0, petals: 0, petalsT: 0, fuse: 0, doom: 0, braced: 0, opening: false, open: false,
    shield: type.shield ?? 0, seals, phase: 0, sealed: 0, line: [], bag: [], last: -1,
    status: Object.fromEntries(statuses.map((s) => [s, 0])) as Record<Status, number>,
  }
  w.foes.push(foe)
  emit(w, { type: 'arrive', x, y: foe.y, key: foe.key, big: boss || type.name !== undefined })
  return foe
}

/** From how far away the player's copies draw an enemy, and how much closer than they are they seem to it. */
const LURES = { reach: 620, closer: 0.65 } as const
/** Whom an enemy goes for: the player, or a copy of them that is closer. Bosses are never fooled. */
const preyOf = (w: World, foe: Foe) => {
  let prey: typeof w.player = w.player
  // Blinded, they still have a rough idea of where the player is
  if (foe.boss) return foe.status.blinded > 0 ? { ...prey, x: clamp(prey.x + foe.astray, bounds(w).left + 30, bounds(w).right - 30), vx: 0 } : prey
  let near = Math.abs(prey.x - foe.x)
  for (const { x, y, face, wait } of w.clones) {
    const far = Math.abs(x - foe.x)
    if (wait > 0 || far > LURES.reach || far * LURES.closer >= near) continue
    near = far * LURES.closer
    prey = { ...w.player, x, y, face, vx: 0 }
  }
  return prey
}

/** How far off a blinded boss's idea of where the player is can be, and how often it gets a new one while it walks. */
export const ASTRAY = { least: 60, most: 240, every: 50 } as const
const mistake = (w: World, foe: Foe) => {
  foe.astray = between(w.run.rng, ASTRAY.least, ASTRAY.most) * (roll(w.run.rng) < 0.5 ? -1 : 1)
}

const begin = (w: World, foe: Foe, move: number) => {
  if (!foe.moves[move]) return
  // Every attack goes to a new guess
  if (foe.boss && foe.status.blinded > 0) mistake(w, foe)
  foe.move = move
  foe.state = 'windup'
  foe.t = 0
  foe.struck = false
  foe.face = foe.stray || (preyOf(w, foe).x < foe.x ? -1 : 1)
  emit(w, { type: 'warn', x: foe.x, y: foe.y + tall(foe), key: foe.key })
}

/** His cut through the screen. */
const cut = (w: World, foe: Foe) => begin(w, foe, foe.moves.findIndex(({ kind }) => kind === 'rift'))

/** How much harder drunk enemies hit each other than they would the player. */
const BRAWLS = 1.8
/** Everything in an area gets hit: the player, and with a drunk attacker, its own friends too. */
const strikeArea = (w: World, foe: Foe, x: number, y: number, halfW: number, halfH: number, damage: number) => {
  const p = w.player
  if (!foe.struck && Math.abs(p.x - x) < halfW + 16 && p.y < y + halfH && p.y + height(p) > y - halfH) foe.struck = hurtPlayer(w, damage * might(w, foe), foe.x, foe)
  if (foe.status.drunk > 0 && foe.t === 1)
    for (const other of living(w)) if (other !== foe && touches(other, x, y, halfW, halfH)) hurtFoe(w, other, { damage: damage * might(w, foe) * BRAWLS, push: foe.face * 6, stray: true })
}

const quakes = (w: World, foe: Foe, damage: number, speed: number, count: number) => {
  const quake = (way: number, wait = 0) =>
    addShot(w, { kind: 'quake', mine: false, x: foe.x + way * (wide(foe) + 20), y: floorAt(w, foe.x, foe.y) + 20, vx: way * speed, w: 20, h: 20, damage: damage * might(w, foe), wait, life: 120 + wait })
  quake(foe.face)
  if (count >= 2) quake(-foe.face)
  if (count >= 3) quake(foe.face, 30)
}

/** The moment a move takes effect. */
const release = (w: World, foe: Foe, move: Move) => {
  const { rng } = w.run
  // Blinded, it takes a guess at where the player is. Bosses know better, see `preyOf`
  const p = foe.status.blinded > 0 && !foe.boss ? { ...w.player, x: clamp(foe.x + (foe.stray || foe.face) * between(rng, 60, 420), bounds(w).left + 30, bounds(w).right - 30), y: 0, vx: 0 } : preyOf(w, foe)
  const { left, right } = bounds(w)
  const damage = move.damage * might(w, foe)
  const count = move.count ?? 1
  switch (move.kind) {
    case 'shoot': {
      const y = foe.y + tall(foe) * 0.62
      const dx = foe.stray ? foe.stray * 300 : p.x - foe.x
      const dy = foe.stray ? 0 : p.y + 45 - y
      const far = Math.sqrt(dx * dx + dy * dy) || 1
      // Drunk ones can't shoot straight
      const sway = foe.status.drunk > 0 ? between(rng, -0.5, 0.5) : 0
      for (let i = 0; i < count; i++) {
        const aim = turned(dx / far, dy / far, sway + (i - (count - 1) / 2) * 0.24)
        addShot(w, { kind: 'arrow', mine: false, x: foe.x + foe.face * wide(foe), y, vx: aim.x * move.speed!, vy: aim.y * move.speed!, w: 12, h: 8, damage })
      }
      break
    }
    case 'lob':
      for (let i = 0; i < count; i++) {
        const time = 52 + i * 12
        const y = tall(foe)
        const to = p.x + (i - (count - 1) / 2) * 110
        addShot(w, { kind: 'lantern', mine: false, x: foe.x, y, vx: (to - foe.x) / time, vy: (0.3 * time * time * 0.5 - y) / time, gravity: 0.3, w: 18, h: 18, damage, life: 160 })
      }
      break
    case 'rain':
      for (let i = 0; i < count; i++) {
        const x = i === 0 ? p.x : clamp(p.x + between(rng, -380, 380), left + 30, right - 30)
        addShot(w, { kind: 'drop', mine: false, x, y: 520, vy: -13, w: 24, h: 26, damage, wait: 34 + i * 7, life: 120 })
      }
      break
    case 'wave':
      quakes(w, foe, move.damage, move.speed!, count)
      break
    case 'web':
      for (let i = 0; i < count; i++) addZone(w, { kind: 'snare', x: clamp(p.x + (i - 1) * 200, left + 60, right - 60), y: floorAt(w, clamp(p.x + (i - 1) * 200, left + 60, right - 60), p.y), w: 70, h: 20, life: 300, damage: 0 })
      break
    case 'blink': {
      emit(w, { type: 'blink', x: foe.x, y: foe.y + 45, key: foe.key })
      foe.x = clamp(p.x - p.face * 80, left + 40, right - 40)
      foe.face = p.x < foe.x ? -1 : 1
      emit(w, { type: 'blink', x: foe.x, y: foe.y + 45, key: foe.key })
      break
    }
    case 'call': {
      const room = Math.max(0, 5 - living(w).length)
      const who = move.who ?? ['blade', 'blade', 'bow']
      for (let i = 0; i < Math.min(count, room); i++) addFoe(w, who[Math.floor(roll(rng) * who.length)]!, i % 2 ? left - 40 : right + 40)
      break
    }
    case 'wisp':
      for (let i = 0; i < count; i++) {
        const way = turned(foe.face, 0.3, (i - (count - 1) / 2) * 0.7)
        addShot(w, { kind: 'wisp', mine: false, x: foe.x + foe.face * wide(foe), y: foe.y + tall(foe) * 0.8, vx: way.x * move.speed!, vy: way.y * move.speed!, w: 13, h: 13, damage, life: 330, wait: i * 9 })
      }
      break
    case 'sigil':
      for (let i = 0; i < count; i++) {
        // The first is always right where the player stands
        const x = clamp(p.x + (i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 150 + p.vx * 14), left + 40, right - 40)
        addShot(w, { kind: foe.id === 'shadow' ? 'barb' : 'drop', mine: false, x, y: floorAt(w, x, p.y) + 24, w: 56, h: 64, damage, wait: 40 + i * 5, life: 5, pierce: true })
      }
      break
    case 'drum':
      for (let i = 0; i < count; i++)
        for (const way of [-1, 1]) addShot(w, { kind: 'quake', mine: false, x: foe.x + way * (wide(foe) + 20), y: floorAt(w, foe.x, foe.y) + 20, vx: way * move.speed!, w: 20, h: 20, damage, wait: i * 30, life: 170 + i * 30 })
      break
    case 'cheer':
      emit(w, { type: 'burst', kind: 'rally', x: foe.x, y: foe.y + tall(foe), face: foe.face, r: 300 })
      for (const other of living(w)) if (other !== foe && !other.boss) other.ward = Math.max(other.ward, 1)
      break
    case 'hop':
      foe.vy = 6.2
      foe.y += 0.1
      foe.vx = -foe.face * 10
      break
    case 'pull': {
      const p = w.player
      const reach = Math.abs(p.x - foe.x)
      emit(w, { type: 'burst', kind: 'pull', x: foe.x + foe.face * 20, y: foe.y + 60, face: foe.face, r: move.reach!, toX: foe.x + foe.face * move.reach!, toY: foe.y + 50 })
      if ((p.x - foe.x) * foe.face < 0 || reach > move.reach! || p.y > 84) break
      if (hurtPlayer(w, damage, foe.x, foe) && foe.state === 'strike' && p.state === 'hurt') {
        p.dragged = Math.max(1, Math.round((reach - 70) / 22))
        p.face = p.x < foe.x ? 1 : -1
        // Or the drag would keep the next blow off
        p.safe = p.dragged + 4
      }
      break
    }
    case 'split': {
      // Nobody can tell which place is the real one's
      const spots = [-1, 1, 2].slice(0, count + 1).map((i) => clamp(p.x + i * 170, left + 50, right - 50))
      const own = Math.floor(roll(rng) * spots.length)
      const room = 12 - living(w).length
      emit(w, { type: 'blink', x: foe.x, y: foe.y + 45, key: foe.key })
      spots.forEach((x, i) => {
        emit(w, { type: 'blink', x, y: 45 })
        if (i === own) foe.x = x
        else if (i < room) Object.assign(addFoe(w, move.who![0]!, x), { state: 'walk' })
      })
      foe.face = p.x < foe.x ? -1 : 1
      break
    }
    case 'needle':
      for (let i = 0; i < count; i++) addShot(w, { kind: 'needle', mine: false, x: foe.x + foe.face * wide(foe), y: [40, 118][i % 2]!, vx: foe.face * move.speed!, w: 26, h: 15, damage, wait: i * 16, life: 110 })
      break
    case 'storm':
      for (let i = 0; i < count; i++) {
        const way = i % 2 ? 1 : -1
        addShot(w, { kind: 'needle', mine: false, x: clamp(p.x - way * 560, left - 60, right + 60), y: [36, 36, 122, 122][i % 4]!, vx: way * move.speed!, w: 26, h: 15, damage, wait: 14 + Math.floor(i / 2) * 26, life: 120 })
      }
      break
    case 'swarm':
      emit(w, { type: 'burst', kind: 'swarm', x: foe.x, y: foe.y + 50, face: foe.face, r: 90 })
      for (let i = 0; i < count; i++) {
        // An even fan from one side over the top to the other
        const k = i / (count - 1)
        const x = 1 - 2 * k
        const y = Math.sqrt(Math.max(0, 1 - x * x))
        addShot(w, { kind: 'barb', mine: false, x: foe.x + x * 40, y: foe.y + 44 + y * 30, vx: x * move.speed!, vy: y * move.speed! + 0.6, gravity: 0.1, w: 20, h: 18, damage, life: 130 })
      }
      break
    case 'garden':
      addZone(w, { kind: 'garden', x: clamp(p.x, left + 180, right - 180), y: floorAt(w, clamp(p.x, left + 180, right - 180), p.y), w: 210, h: 70, life: 330, damage })
      break
    case 'gale':
      for (let i = 0; i < count; i++) addShot(w, { kind: 'crescent', mine: false, x: foe.x + foe.face * 40, y: i % 2 ? 150 : 34, vx: foe.face * move.speed!, w: 26, h: i % 2 ? 78 : 40, damage, wait: i * 34, life: 170, pierce: true })
      break
    case 'coil':
      // Just high enough to crouch under, and low enough to jump over
      for (let i = 0; i < count; i++) for (const way of [-1, 1]) addShot(w, { kind: 'shear', mine: false, x: foe.x + way * 50, y: foe.y + 67, vx: way * move.speed!, w: 34, h: 16, damage, wait: i * 36, life: 170, pierce: true })
      break
    case 'crimson': {
      addShot(w, { kind: 'redwing', mine: false, x: foe.x + foe.face * 40, y: 40, vx: foe.face * move.speed!, w: 46, h: 28, damage, life: 160, pierce: true })
      addShot(w, { kind: 'redwing', mine: false, x: clamp(p.x + foe.face * 760, left - 120, right + 120), y: 122, vx: -foe.face * move.speed!, w: 46, h: 38, damage, wait: 58, life: 160, pierce: true })
      break
    }
    case 'rift':
      cleave(w, foe)
      Object.assign(foe, { doom: RIFT.every, braced: foe.hp, opening: false })
      break
    case 'harvest': {
      // Safe only in the gaps, which are always within reach
      const gap = 170
      emit(w, { type: 'burst', kind: 'harvest', x: (left + right) / 2, y: 0, face: 1, r: (right - left) / 2 })
      const safe = Array.from({ length: count }, (_, i) => left + ((right - left) * (i + between(rng, 0.25, 0.75))) / count)
      for (const x of safe) addZone(w, { kind: 'haven', x, y: 0, w: gap / 2, h: 110, life: 70, damage: 0 })
      for (let x = left + 40; x < right; x += 80) if (!safe.some((at) => Math.abs(at - x) < gap / 2)) addShot(w, { kind: 'barb', mine: false, x, y: 90, w: 40, h: 110, damage, wait: 64, life: 6, pierce: true })
      break
    }
    case 'tide':
      addZone(w, { kind: 'tide', x: (left + right) / 2, y: 0, w: (right - left) / 2, h: 30, life: TIDE_WARNS + TIDE_LASTS, damage })
      for (const ledge of w.plan.stretches[w.stretch]!.ledges) if (ledge.y < 130) addZone(w, { kind: 'haven', x: left + ledge.x, y: ledge.y, w: ledge.w / 2, h: 90, life: TIDE_WARNS + TIDE_LASTS, damage: 0 })
      break
    case 'leap': {
      // Lands where the player is now, up on a ledge too
      foe.vy = (GRAVITY * move.active) / 2 + (floorAt(w, p.x, p.y) - foe.y) / move.active
      foe.vx = (clamp(p.x, left + 50, right - 50) - foe.x) / move.active
      foe.y += 0.1
    }
  }
}

/** Whether it has solid ground under it. */
const rests = (w: World, foe: Foe) => foe.y <= 0 || (foe.vy === 0 && ledgeUnder(w, foe.x, foe.y) === foe.y)

const strike = (w: World, foe: Foe, move: Move) => {
  const { left, right } = bounds(w)
  if (foe.t === 1) {
    const first = w.nextKey
    release(w, foe, move)
    if (move.with !== undefined) release(w, foe, foe.moves[move.with]!)
    if (foe.status.blinded > 0 || preyOf(w, foe) !== w.player) for (const shot of w.shots) if (!shot.mine && shot.key >= first) shot.blind = true
    // What a drunk one lets go of doesn't care whom it meets
    if (foe.status.drunk > 0) for (const shot of w.shots) if (!shot.mine && shot.key >= first) shot.wild = foe.key
  }
  let done = foe.t >= move.active
  if (move.kind === 'hop' && rests(w, foe) && foe.t > 4) done = true
  if (move.kind === 'cut') {
    const reach = move.reach!
    strikeArea(w, foe, foe.x + (foe.face * reach) / 2, foe.y + tall(foe) / 2, reach / 2, tall(foe) / 2, move.damage)
  } else if (move.kind === 'rush') {
    foe.vx = foe.face * move.speed!
    strikeArea(w, foe, foe.x + foe.face * 20, foe.y + tall(foe) / 2, wide(foe) + 26, tall(foe) / 2, move.damage)
    if (foe.x <= left + 45 || foe.x >= right - 45) done = true
  } else if (move.kind === 'leap') {
    done = rests(w, foe) && foe.t > 4
    if (done) {
      emit(w, { type: 'burst', kind: 'land', x: foe.x, y: foe.y, face: foe.face, r: 110 })
      strikeArea(w, foe, foe.x, foe.y + 20, wide(foe) + 60, 24, move.damage)
      quakes(w, foe, move.damage * 0.7, 5, 2)
    }
  }
  // Parried
  if (foe.state !== 'strike') return
  if (!done) return
  foe.vx = 0
  // A stance nobody walked into just ends
  if (move.then !== undefined && move.kind !== 'stance' && foe.status.frozen === 0) begin(w, foe, move.then)
  else {
    foe.state = 'recover'
    foe.t = 0
  }
}

/** Drunk ones go for the player or for whoever stands nearest, or just swing at nothing, and don't wait for their turn. */
const flail = (w: World, foe: Foe) => {
  const { rng } = w.run
  const near = living(w).filter((other) => other !== foe && other.state !== 'arrive' && !other.type.still && Math.abs(other.x - foe.x) < 260).sort((a, b) => Math.abs(a.x - foe.x) - Math.abs(b.x - foe.x))[0]
  const luck = roll(rng)
  const way = luck < 0.6 && near ? near.x - foe.x : luck < 0.8 ? w.player.x - foe.x : roll(rng) - 0.5
  const wild = foe.moves.flatMap(({ kind }, i) => (kind === 'call' || kind === 'cheer' ? [] : [i]))
  if (!wild.length) return
  foe.stray = way < 0 ? -1 : 1
  begin(w, foe, wild[Math.floor(roll(rng) * wild.length)]!)
}

/** Blinded ones strike out at wherever they think the player is. Bosses aim badly instead. */
const grope = (w: World, foe: Foe) => {
  const { rng } = w.run
  const known = foe.moves.flatMap(({ kind }, i) => (kind === 'call' || kind === 'cheer' ? [] : [i]))
  if (!known.length) return
  foe.stray = roll(rng) < 0.5 ? -1 : 1
  begin(w, foe, known[Math.floor(roll(rng) * known.length)]!)
}

const choose = (w: World, foe: Foe, distance: number) => {
  if (foe.status.drunk > 0 && !foe.type.still) return flail(w, foe)
  const busy = w.foes.filter((other) => !other.type.still && (other.state === 'windup' || other.state === 'strike')).length
  if (busy >= attackers(w.run.level) + difficulties[w.run.difficulty].attackers && !foe.type.still) return
  if (foe.status.blinded > 0) return grope(w, foe)
  const fits = foe.moves.flatMap((move, i) => (distance >= move.from && distance <= move.to ? [i] : []))
  if (!fits.length) return
  // Avoid repeating the last one, so patterns stay readable but not identical
  const fresh = fits.length > 1 ? fits.filter((i) => i !== foe.move) : fits
  begin(w, foe, fresh[Math.floor(roll(w.run.rng) * fresh.length)]!)
}

const phaseOf = (w: World, foe: Foe) => phasesOf(foe.id as BossId, w.run.level)[foe.phase]!

/**
 * Bosses play strings of moves. Every string stays the same, so it can be learned, but their order
 * is shuffled: each comes up once before any comes back, and never twice in a row.
 */
const follow = (w: World, foe: Foe, distance: number) => {
  if (!foe.line.length) {
    const { sets, late } = phaseOf(w, foe)
    const open = foe.hp < foe.maxHp / 2 ? [...sets, ...late] : sets
    // One that heals back over half its health forgets its late strings
    foe.bag = foe.bag.filter((i) => i < open.length)
    if (!foe.bag.length) {
      foe.bag = draw(w.run.rng, open.map((_, i) => i), open.length)
      if (foe.bag[0] === foe.last && foe.bag.length > 1) foe.bag.push(foe.bag.shift()!)
    }
    foe.last = foe.bag.shift()!
    foe.line = [...open[foe.last]!]
    foe.t = 0
  }
  const { from, to } = foe.moves[foe.line[0]!]!
  if (distance >= from && distance <= to) begin(w, foe, foe.line.shift()!)
  else if (foe.t > PATIENCE) foe.line.shift()
}

/** Calls the helpers that keep a boss from being hurt, once its health is low enough. */
const seal = (w: World, foe: Foe) => {
  const next = phaseOf(w, foe).seals[foe.sealed]
  if (!next || foe.hp > foe.maxHp * next.at || foe.status.stunned > 0) return
  foe.sealed++
  const { left, right } = bounds(w)
  next.who.forEach((id, i) => {
    const x = next.who.length === 1 ? 0.5 : i / (next.who.length - 1)
    addFoe(w, id, left + 150 + (right - left - 300) * x, [], null, foe.key)
  })
  Object.assign(foe, { line: [], rest: 50 })
  emit(w, { type: 'burst', kind: 'seal', x: foe.x, y: foe.y + tall(foe) / 2, face: foe.face, r: 180 })
}

/** Lets a beaten boss get up for its next phase. False if it has none left. */
export const rise = (w: World, foe: Foe) => {
  const next = phasesOf(foe.id as BossId, w.run.level)[foe.phase + 1]
  if (!next) return false
  foe.phase++
  foe.maxHp = Math.round(bosses[foe.id as BossId].hp * toughness(w.run.level).hp * difficulties[w.run.difficulty].boss * next.hp * (foe.id === 'shadow' ? shadowMight(w) : 1) * (final(foe) ? difficulties[w.run.difficulty].last.hp : 1))
  // It fills while it stands up
  Object.assign(foe, { hp: 1, moves: next.moves, move: 0, state: 'rise', t: 0, vx: 0, line: [], bag: [], last: -1, sealed: 0, shaken: 0 })
  for (const s of statuses) foe.status[s] = 0
  w.shots = w.shots.filter((shot) => shot.mine)
  w.zones = w.zones.filter((zone) => !hostile(zone))
  w.hold = 14
  for (const other of living(w)) if (other !== foe) Object.assign(other, { state: 'dead', t: 0 })
  emit(w, { type: 'burst', kind: 'rise', x: foe.x, y: foe.y + tall(foe) / 2, face: foe.face, r: 260 })
  return true
}

/** Bosses lose their patience when little of them is left. */
const angry = (foe: Foe) => foe.boss && foe.hp < foe.maxHp * 0.35
/** What is left of their windups and pauses then. The Peerless One's last phase begins slowly instead, and speeds up all along with what he loses. */
const temper = (w: World, foe: Foe, left: number) => (final(foe) ? difficulties[w.run.difficulty].last.rest * (1 - FURY.haste * fury(foe)) : angry(foe) ? left : 1)

/** How far through its phases a boss is, from 0 to 1. Every time it calls for help counts as one, too. */
const progress = (w: World, foe: Foe) => {
  const phases = phasesOf(foe.id as BossId, w.run.level)
  const steps = (list: typeof phases) => list.reduce((sum, { seals }) => sum + 1 + seals.length, 0)
  return Math.min(1, (steps(phases.slice(0, foe.phase)) + foe.sealed) / Math.max(1, steps(phases) - 1))
}
/** Bosses on the harder settings take their time at first, and less with each phase. */
const calmness = (w: World, foe: Foe) => (foe.boss ? 1 + (difficulties[w.run.difficulty].calm - 1) * (1 - progress(w, foe)) : 1)

/** What its windups are multiplied by. */
export const haste = (w: World, foe: Foe) => foe.moves[foe.move]?.kind === 'rift' ? 1 : (foe.traits.includes('swift') ? 0.72 : 1) * (foe.boss ? (final(foe) ? 1 - 0.2 * fury(foe) : angry(foe) ? 0.85 : 1) : pace(w.run.level).windup) * difficulties[w.run.difficulty].windup * calmness(w, foe)

/** Goes after a player who stays on another height: up onto their ledge, or down through its own. */
const climb = (w: World, foe: Foe, distance: number) => {
  const p = preyOf(w, foe)
  if (foe.perch !== null || foe.type.still || !rests(w, foe)) return false
  const above = floorAt(w, p.x, p.y) - foe.y
  if (Math.abs(above) < 30 || distance > 380) {
    foe.climb = 0
    return false
  }
  if (++foe.climb < (above > 0 ? 34 : 16)) return false
  foe.climb = 0
  if (above < 0) {
    foe.drop = 10
    return true
  }
  // Too high for one jump: only as far as the ledge on the way
  const high = Math.min(above, 150) + 26
  foe.vy = Math.sqrt(2 * GRAVITY * high)
  foe.y += 0.1
  const airs = foe.vy / GRAVITY + 8
  foe.leaps = clamp((p.x - foe.x) / airs, -9, 9)
  emit(w, { type: 'leap', x: foe.x, y: foe.y, key: foe.key })
  return true
}

/** In the air, thrown there by a slash: it can do nothing until it has come down, and not much right after. */
const tumble = (w: World, foe: Foe) => {
  const { left, right } = bounds(w)
  // Moonless Night holds everyone but a boss where they are
  if (w.player.night > 0 && !foe.boss) return
  foe.t++
  const before = foe.y
  foe.x = clamp(foe.x + foe.vx, left + 30, right - 30)
  foe.vx *= 0.92
  foe.vy = Math.max(foe.vy - LAUNCH.falls * (foe.hung > 0 ? HANGS.weight : 1), -LAUNCH.fastest)
  if (foe.hung > 0) foe.hung--
  foe.y += foe.vy
  const floor = floorAt(w, foe.x, before)
  if (foe.vy > 0 || foe.y > floor) return
  emit(w, { type: 'fell', n: foe.juggled, x: foe.x, y: floor, key: foe.key })
  Object.assign(foe, { y: floor, vx: 0, vy: 0, state: 'land', t: 0, shaken: 0, planted: foe.type.name && !foe.boss ? RARE.plants : 0 })
}

/** Awakened Golden Gaze slows everything of the enemies' by a third. */
const lags = (w: World) => w.player.hush > 0 && w.tick % 3 === 0

/** What keeps someone from doing anything, or slows it. */
const HOLDS = ['frozen', 'stunned', 'slowed', 'drenched', 'zapped', 'drunk', 'blinded'] as const satisfies readonly Status[]

const moveFoe = (w: World, foe: Foe) => {
  if (foe.boss && foe.status.blinded > 0 && (foe.astray === 0 || (foe.state === 'walk' && foe.t % ASTRAY.every === ASTRAY.every - 1))) mistake(w, foe)
  const p = preyOf(w, foe)
  const { status, type } = foe
  const { left, right } = bounds(w)
  if (status.burning > 0 && status.burning % 30 === 0) hurtFoe(w, foe, { damage: foe.heat, quiet: true, ail: true })
  if (status.charred > 0 && status.charred % 30 === 0) hurtFoe(w, foe, { damage: CHARRED.damage, quiet: true, ail: true })
  const jolted = status.zapped > 0 && status.zapped % ZAPS.every === 0
  if (jolted && alive(foe)) {
    emit(w, { type: 'burst', kind: 'zap', x: foe.x, y: foe.y + tall(foe) / 2, face: foe.face, r: 30 })
    hurtFoe(w, foe, { damage: ZAPS.damage * (status.drenched > 0 ? ZAPS.drenched : 1), quiet: true, ail: true })
  }
  if (!alive(foe)) return
  // A boss recovers more slowly in the air
  const slowly = foe.boss && foe.state === 'aloft' && w.tick % BOSS_SLOWS > 0
  for (const s of statuses) if (status[s] > 0 && !(slowly && s === 'stunned')) status[s]--
  if (status.blinded === 0) foe.astray = 0
  if (status.burning === 0) foe.heat = HEATS.usual
  if (foe.lilies > 0 && --foe.lilies === BLOOMS.rests) bloom(w, foe)
  if (foe.petalsT > 0 && --foe.petalsT === 0) foe.petals = 0
  if (foe.fuse > 0 && --foe.fuse === 0) scatter(w, foe)
  if (!alive(foe)) return
  if (foe.settles > 0) foe.settles--
  if (foe.planted > 0) foe.planted--
  if (foe.doom > 0 && w.phase === 'fight' && p.state !== 'dead' && --foe.doom === 0) {
    // Whatever holds him, he breaks out of it
    Object.assign(foe, { y: floorAt(w, foe.x, foe.y), vx: 0, vy: 0, line: [] })
    cut(w, foe)
  }
  if (rifting(foe)) for (const s of HOLDS) status[s] = 0
  if (jolted) status.stunned = Math.max(status.stunned, ZAPS.halts)
  if (status.stunned === 0) foe.open = false
  if (foe.state === 'aloft') return tumble(w, foe)
  if (status.frozen > 0 || status.stunned > 0) {
    foe.vx = 0
    if (foe.y > 0 && foe.perch === null) foe.y = Math.max(floorAt(w, foe.x, foe.y), foe.y - 8)
    return
  }
  // Slowed ones skip ticks, so everything they do takes longer
  if ((status.slowed > 0 || status.drenched > 0) && w.tick % 5 < 2 && foe.state !== 'flinch') return
  if (lags(w) && foe.state !== 'flinch' && !claiming(foe)) return
  if (foe.shaken > 0) foe.shaken = Math.max(0, foe.shaken - type.poise / 240)
  if (foe.rest > 0) foe.rest--
  if (foe.drop > 0) foe.drop--
  if (foe.brace > 0 && w.tick % (foe.boss ? 420 : 110) === 0) foe.brace--
  foe.t++
  const distance = Math.abs(p.x - foe.x)

  switch (foe.state) {
    case 'intro':
      return
    case 'rise':
      foe.vx = 0
      foe.hp = Math.max(1, Math.round((foe.maxHp * Math.min(foe.t, risesFor(foe))) / risesFor(foe)))
      if (foe.t >= risesFor(foe)) {
        foe.state = 'walk'
        foe.t = 0
        foe.rest = 20
        // The blade is in his own hand at last, and that is the first thing he does with it
        if (final(foe)) {
          Object.assign(foe, { braced: foe.maxHp, opening: true })
          cut(w, foe)
        }
      }
      break
    case 'arrive':
      foe.vx = foe.x < left + 60 ? COMES : foe.x > right - 60 ? -COMES : 0
      if (foe.t >= ARRIVE && foe.vx === 0) {
        foe.state = 'walk'
        foe.t = 0
      }
      break
    case 'walk': {
      // Blinded, it wanders about, and changes its mind now and then
      const blind = status.blinded > 0 && !foe.boss
      if (!blind) foe.stray = 0
      else if (!foe.stray || foe.t % 70 === 0) foe.stray = roll(w.run.rng) < 0.5 ? -1 : 1
      const face: Facing = foe.stray || (p.x < foe.x ? -1 : 1)
      foe.face = face
      // Bosses close in for the next move of their string
      const next = foe.boss && foe.line.length ? foe.moves[foe.line[0]!]! : null
      const gap = distance - (next && next.to < type.keeps ? next.to * 0.8 : type.keeps)
      if (foe.boss) seal(w, foe)
      // He gathers himself for it
      if (foe.doom > 0 && foe.doom <= RIFT.calm) foe.rest = Math.max(foe.rest, 2)
      const wish = blind ? face * 0.5 : Math.abs(gap) < 14 ? 0 : gap > 0 ? face : -face * 0.7
      const hurry = (foe.boss ? BOSS_HASTE : HASTE * pace(w.run.level).speed) * (w.rallied && !type.rallies ? 1.2 : 1) * (distance > FAR ? 1.7 : 1)
      foe.vx = foe.perch !== null || type.still ? 0 : foe.leaps && !rests(w, foe) ? foe.leaps : wish * type.speed * hurry
      if (rests(w, foe)) foe.leaps = 0
      // Nobody holds a ledge forever
      if (foe.perch !== null && foe.t > 900) foe.perch = null
      // Drunk ones weave about
      if (climb(w, foe, distance)) {
        if (foe.leaps) foe.vx = foe.leaps
        break
      }
      if (status.drunk > 0) foe.vx += wave(w.tick * 0.09 + foe.key) * 1.6
      if (foe.rest === 0 && rests(w, foe) && w.phase === 'fight' && p.state !== 'dead') (foe.boss ? follow : choose)(w, foe, distance)
      break
    }
    case 'windup': {
      const move = foe.moves[foe.move]!
      foe.vx = 0
      if (move.kind === 'rift' && foe.t === RIFT_WINDS) emit(w, { type: 'burst', kind: 'slash', x: foe.x, y: foe.y + 60, face: foe.face, r: 1 })
      if (foe.t >= move.windup * haste(w, foe)) {
        foe.state = 'strike'
        foe.t = 0
        emit(w, { type: 'strike', x: foe.x, y: foe.y, key: foe.key })
      }
      break
    }
    case 'strike':
      strike(w, foe, foe.moves[foe.move]!)
      break
    case 'recover':
      foe.vx = 0
      if (foe.t >= foe.moves[foe.move]!.recover * (final(foe) ? temper(w, foe, 1) : 1)) {
        foe.state = 'walk'
        foe.t = 0
        foe.rest = foe.boss && foe.line.length ? Math.round((final(foe) ? 3 : 1) * BEAT * temper(w, foe, 1)) : foe.status.drunk > 0 && !foe.boss ? 12 : Math.round(type.rest * between(w.run.rng, 0.7, 1.3) * Math.max(0.6, 1 - w.run.level * 0.004) * difficulties[w.run.difficulty].rest * temper(w, foe, 0.6) * calmness(w, foe))
      }
      break
    case 'land':
      // Gets back up, and right on with it
      foe.vx = 0
      if (foe.t >= RECOVERS) Object.assign(foe, { state: 'walk', t: 0, rest: 0 })
      break
    case 'flinch':
      foe.vx *= 0.9
      if (foe.t >= FLINCH && rests(w, foe)) {
        foe.state = 'walk'
        foe.t = 0
        foe.rest = foe.brace >= FIRM ? 0 : Math.max(foe.rest, 18)
      }
  }

  foe.x += foe.vx
  if (foe.state !== 'arrive') foe.x = clamp(foe.x, left + 30, right - 30)
  // Whoever is no longer over their ledge, after vanishing from it for one, comes down instead of hanging there
  if (foe.perch !== null && foe.state !== 'arrive' && ledgeUnder(w, foe.x, foe.y) !== foe.y) foe.perch = null
  if (foe.perch === null) {
    const before = foe.y
    foe.vy -= GRAVITY
    foe.y += foe.vy
    const floor = foe.vy <= 0 && foe.drop === 0 ? floorAt(w, foe.x, before) : 0
    if (foe.y <= floor) {
      foe.y = floor
      foe.vy = 0
    }
  }
}

export const moveFoes = (w: World) => {
  if (hushed(w)) return
  w.rallied = w.foes.some((foe) => foe.type.rallies && alive(foe) && foe.state !== 'arrive')
  // Helpers can arrive during the loop; they start moving next tick
  for (const foe of [...w.foes]) {
    w.by = foe.key
    if (alive(foe)) moveFoe(w, foe)
    else {
      foe.t++
      // Beaten in the air, it still comes down
      if (foe.y <= 0 || foe.perch !== null || foe.type.still) continue
      foe.vy = Math.max(foe.vy - LAUNCH.falls, -LAUNCH.fastest)
      foe.y = Math.max(floorAt(w, foe.x, foe.y), foe.y + foe.vy)
    }
  }
  w.by = null
  // Standing apart keeps a crowd readable
  const standing = w.foes.filter((foe) => foe.state === 'walk' && foe.perch === null && !foe.type.still && foe.status.frozen === 0 && foe.status.stunned === 0)
  for (const [i, a] of standing.entries())
    for (const b of standing.slice(i + 1)) {
      const gap = b.x - a.x
      const room = (wide(a) + wide(b)) * 1.1
      if (Math.abs(gap) >= room) continue
      const push = gap >= 0 ? 0.6 : -0.6
      a.x -= push
      b.x += push
    }
  w.foes = w.foes.filter((foe) => alive(foe) || foe.t < 45)
}

/** Turns a spirit a little towards the player, always at the same speed. */
const home = (w: World, shot: Shot) => {
  const p = w.player
  // Nearly out of life, it just flies on
  if (shot.life < 60) return
  const side = shot.vx * (p.y + 48 - shot.y) - shot.vy * (p.x - shot.x)
  const speed = Math.sqrt(shot.vx * shot.vx + shot.vy * shot.vy) || 1
  const way = turned(shot.vx, shot.vy, side > 0 ? 0.042 : -0.042)
  const now = Math.sqrt(way.x * way.x + way.y * way.y) || 1
  shot.vx = (way.x / now) * speed
  shot.vy = (way.y / now) * speed
}

/** A petal turns towards whom it is meant for, or whoever has the least health left once they are gone. */
const seek = (w: World, shot: Shot) => {
  if (!living(w).some(({ key }) => key === shot.seeks)) shot.seeks = weakest(w, shot.x)?.key ?? -1
  if (shot.seeks === undefined || shot.seeks === -1 || shot.life > 118) return
  const way = towards(w, shot.x, shot.y, { key: shot.seeks, x: shot.x, y: shot.y })
  shot.vx += (way.x * 17 - shot.vx) * 0.16
  shot.vy += (way.y * 17 - shot.vy) * 0.16
}

/** What a drunk enemy let go of hits the others, each once. Says whether it hit anyone just now. */
const strays = (w: World, shot: Shot) => {
  let hit = false
  for (const foe of living(w)) {
    if (foe.key === shot.wild || shot.struck.includes(foe.key) || !touches(foe, shot.x, shot.y, shot.w, shot.h)) continue
    // The player's own place in this list is 0
    shot.struck.push(foe.key)
    hit = hurtFoe(w, foe, { damage: shot.damage * BRAWLS, push: Math.sign(shot.vx) * 5, stray: true }) || hit
  }
  return hit
}

/** How high above Frostlock's ice the cold still stops what flies. */
const CHILLS = 190

/** Half the height of the centipede that runs along the ground. */
export const CRAWLS = 16

export const moveShots = (w: World) => {
  const p = w.player
  const { left, right } = bounds(w)
  // What ice can catch. Looked up again only when something was sent, since a long row of spikes going through everything is slow
  let hostileShots: Shot[] = []
  let known = -1
  const catchable = () => {
    if (known !== w.shots.length) [hostileShots, known] = [w.shots.filter((one) => !one.mine), w.shots.length]
    return hostileShots
  }
  for (const shot of [...w.shots]) {
    // Under the owl's eyes, enemy shots miss every third tick, and in its night they don't move at all
    if (!shot.mine && (p.night > 0 || hushed(w) || lags(w))) continue
    if (shot.wait > 0) {
      shot.wait--
      continue
    }
    if (shot.iced) {
      if (--shot.iced > 0) continue
      shot.life = 0
      emit(w, { type: 'burst', kind: 'shatter', x: shot.x, y: shot.y, face: 1, r: 26 })
      continue
    }
    w.from = shot.from
    if (shot.kind === 'shadow') {
      shot.life = 0
      slice(w, shot)
      continue
    }
    if (shot.kind === 'wisp' && !shot.mine && !shot.blind) home(w, shot)
    if (shot.seeks !== undefined) seek(w, shot)
    shot.life--
    shot.vy -= shot.gravity
    shot.x += shot.vx
    shot.y += shot.vy
    // What runs along the ground runs off the end of a ledge, too, and the centipede climbs down its side
    if (shot.kind === 'crawler') {
      const floor = floorAt(w, shot.x, shot.y - CRAWLS) + CRAWLS
      const falls = shot.y > floor
      if (falls) shot.x -= shot.vx
      const under = falls ? floorAt(w, shot.x + shot.vx, shot.y - CRAWLS) + CRAWLS : floor
      shot.y = falls ? Math.max(under, shot.y - 12) : floor
      if (falls && shot.y === under) shot.x += shot.vx
    }
    const rides = shot.kind === 'quake' ? 20 : shot.kind === 'flood' ? 80 : 0
    if (rides) shot.y = Math.max(floorAt(w, shot.x, shot.y - rides) + rides, shot.y - 14)
    // A goldfish of the shoal only does something once it bursts
    if (shot.kind === 'shoal') {
      if (shot.life <= 0) {
        emit(w, { type: 'burst', kind: 'shoal', x: shot.x, y: shot.y, face: shot.vx < 0 ? -1 : 1, r: shot.w })
        for (const foe of living(w)) {
          if (!touches(foe, shot.x, shot.y, shot.w, shot.h)) continue
          afflict(foe, 'blinded', 150)
          afflict(foe, 'marked', 360)
          hurtFoe(w, foe, { damage: shot.damage, push: Math.sign(foe.x - shot.x) * 2, lift: 2, volley: shot.volley })
        }
      }
      continue
    }
    // Ice that is only there to be seen
    if (shot.mine && shot.kind === 'spike' && shot.damage === 0) continue
    if (shot.mine) {
      if (shot.kind === 'spike') for (const other of catchable()) if (Math.abs(other.x - shot.x) < shot.w + 12 && other.y > shot.y - 60 && other.y < shot.y + CHILLS) ice(other)
      for (const foe of living(w)) {
        if (shot.life <= 0 || shot.struck.includes(foe.key) || !touches(foe, shot.x, shot.y, shot.w, shot.h)) continue
        shot.struck.push(foe.key)
        const way = shot.vx ? Math.sign(shot.vx) : Math.sign(foe.x - p.x)
        const wet = foe.status.soaked > 0
        if (shot.kind === 'dragonfly' && shot.stage !== 0) foe.ward = 0
        hurtFoe(w, foe, { damage: shot.damage, push: way * (shot.kind === 'flood' ? 11 : 4), lift: shot.kind === 'flood' ? 6 : 2, volley: shot.volley })
        if (shot.kind === 'spike') chill(w, foe, wet ? 170 : 105)
        if (shot.kind === 'dragonfly') pierced(w, foe, shot)
        if (shot.kind === 'fish') afflict(foe, 'slowed', INKED)
        if (shot.kind === 'petal' && alive(foe)) Object.assign(foe, { petals: foe.petals + (shot.bunch ?? 1), petalsT: PETALS.lasts })
        if (shot.kind === 'flood') afflict(foe, 'drenched', 540)
        if (!shot.pierce) shot.life = 0
      }
      // A flying slash also cuts arrows out of the air
      if (shot.kind === 'fish' || shot.kind === 'return' || shot.kind === 'flood')
        for (const other of w.shots) if (!other.mine && other.wait === 0 && (other.kind === 'arrow' || other.kind === 'wisp') && Math.abs(other.x - shot.x) < shot.w + 12 && Math.abs(other.y - shot.y) < shot.h) other.life = 0
    } else if (shot.wild !== undefined && strays(w, shot)) {
      if (!shot.pierce) shot.life = 0
    } else if (Math.abs(p.x - shot.x) < shot.w + 14 && p.y < shot.y + shot.h && p.y + height(p) > shot.y - shot.h && !shot.struck.includes(0)) {
      const met = hurtPlayer(w, shot.damage, shot.x, shot)
      // Unless it was parried and is on its way back
      if (met && !shot.mine) {
        shot.struck.push(0)
        if (!shot.pierce) shot.life = 0
      }
    }
    const floor = shot.mine || shot.vy >= 0 ? 0 : floorAt(w, shot.x, shot.y - shot.vy)
    if (shot.y < floor && shot.vy < 0 && (shot.gravity > 0 || shot.kind === 'drop' || shot.kind === 'arrow')) {
      shot.life = 0
      if (shot.kind === 'lantern' || shot.kind === 'drop') {
        emit(w, { type: 'burst', kind: 'cinder', x: shot.x, y: floor, face: 1, r: 56 })
        if (Math.abs(p.x - shot.x) < 52 && p.y < floor + 44 && p.y > floor - 20) hurtPlayer(w, shot.damage, shot.x, shot)
      }
    }
    if (shot.x < left - 260 || shot.x > right + 260) shot.life = 0
  }
  w.from = null
  w.shots = w.shots.filter((shot) => shot.life > 0)
}
