import { bosses, foes, type BossId, type FoeId, type Move, type Trait } from '../rules/foes.ts'
import { attackers, toughness } from '../rules/levels.ts'
import { between, roll } from '../rules/rng.ts'
import { turned, wave } from '../rules/steady.ts'
import { addShot, addZone, afflict, alive, bounds, clamp, emit, hurtFoe, hurtPlayer, living, PLAYER_TALL, tall, touches, wide, varied } from './combat.ts'
import { statuses, type Facing, type Foe, type Status, type World } from './types.ts'

const GRAVITY = 0.62
const FLINCH = 22
const ARRIVE = 16
/** How fast they run in. */
const COMES = 6
/** How much faster than their usual walk everyone moves. Bosses gain less, being quick enough to keep up. */
const HASTE = 1.4
const BOSS_HASTE = 1.2

export const isBoss = (id: FoeId | BossId): id is BossId => id in bosses

export const addFoe = (w: World, id: FoeId | BossId, x: number, traits: readonly Trait[] = [], perch: number | null = null) => {
  const boss = isBoss(id)
  const type = boss ? bosses[id] : foes[id]
  const tough = toughness(w.run.level)
  // Bosses come back many levels later, so they grow a little faster than the rest
  const maxHp = Math.round(type.hp * tough.hp * (boss ? 1 + w.run.level * 0.004 : 1))
  const foe: Foe = {
    key: w.nextKey++, id, boss, type, moves: type.moves,
    x, y: perch ?? 0, vx: 0, vy: 0, face: x < w.player.x ? 1 : -1,
    hp: maxHp, maxHp, strength: tough.damage, traits, ward: traits.includes('warded') ? 3 : 0,
    state: 'arrive', t: 0, move: 0, rest: Math.round(between(w.run.rng, 12, 48)), shaken: 0, struck: false, perch,
    status: Object.fromEntries(statuses.map((s) => [s, 0])) as Record<Status, number>,
  }
  w.foes.push(foe)
  emit(w, { type: 'arrive', x, y: foe.y, key: foe.key, big: boss })
}

const begin = (w: World, foe: Foe, move: number) => {
  foe.move = move
  foe.state = 'windup'
  foe.t = 0
  foe.struck = false
  foe.face = w.player.x < foe.x ? -1 : 1
  emit(w, { type: 'warn', x: foe.x, y: foe.y + tall(foe), key: foe.key })
}

/** Everything in an area gets hit: the player, and with a drunk attacker, its own friends too. */
const strikeArea = (w: World, foe: Foe, x: number, y: number, halfW: number, halfH: number, damage: number) => {
  const p = w.player
  if (!foe.struck && Math.abs(p.x - x) < halfW + 16 && p.y < y + halfH && p.y + PLAYER_TALL > y - halfH) foe.struck = hurtPlayer(w, damage * foe.strength, foe.x, foe)
  if (foe.status.drunk > 0 && foe.t === 1)
    for (const other of living(w)) if (other !== foe && touches(other, x, y, halfW, halfH)) hurtFoe(w, other, { damage: damage * foe.strength * 1.6, push: foe.face * 6, stray: true })
}

const quakes = (w: World, foe: Foe, damage: number, speed: number, count: number) => {
  const quake = (way: number, wait = 0) =>
    addShot(w, { kind: 'quake', mine: false, x: foe.x + way * (wide(foe) + 20), y: 20, vx: way * speed, w: 20, h: 20, damage: damage * foe.strength, wait, life: 120 + wait })
  quake(foe.face)
  if (count >= 2) quake(-foe.face)
  if (count >= 3) quake(foe.face, 30)
}

/** The moment a move takes effect. */
const release = (w: World, foe: Foe, move: Move) => {
  const p = w.player
  const { rng } = w.run
  const { left, right } = bounds(w)
  const damage = move.damage * foe.strength
  const count = move.count ?? 1
  switch (move.kind) {
    case 'shoot': {
      const y = foe.y + tall(foe) * 0.62
      const dx = p.x - foe.x
      const dy = p.y + 45 - y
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
      for (let i = 0; i < count; i++) addZone(w, { kind: 'snare', x: clamp(p.x + (i - 1) * 200, left + 60, right - 60), y: 0, w: 70, h: 20, life: 300, damage: 0 })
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
      for (let i = 0; i < Math.min(count, room); i++) addFoe(w, roll(rng) < 0.7 ? 'blade' : 'bow', i % 2 ? left - 40 : right + 40)
      break
    }
    case 'leap': {
      // Lands where the player is now
      foe.vy = (GRAVITY * move.active) / 2
      foe.vx = (clamp(p.x, left + 50, right - 50) - foe.x) / move.active
      foe.y += 0.1
    }
  }
}

const strike = (w: World, foe: Foe, move: Move) => {
  const { left, right } = bounds(w)
  if (foe.t === 1) release(w, foe, move)
  let done = foe.t >= move.active
  if (move.kind === 'cut') {
    const reach = move.reach!
    strikeArea(w, foe, foe.x + (foe.face * reach) / 2, foe.y + tall(foe) / 2, reach / 2, tall(foe) / 2, move.damage)
  } else if (move.kind === 'rush') {
    foe.vx = foe.face * move.speed!
    strikeArea(w, foe, foe.x + foe.face * 20, foe.y + tall(foe) / 2, wide(foe) + 26, tall(foe) / 2, move.damage)
    if (foe.x <= left + 45 || foe.x >= right - 45) done = true
  } else if (move.kind === 'leap') {
    done = foe.y <= 0 && foe.t > 4
    if (done) {
      emit(w, { type: 'burst', kind: 'land', x: foe.x, y: 0, face: foe.face, r: 110 })
      strikeArea(w, foe, foe.x, 20, wide(foe) + 60, 24, move.damage)
      quakes(w, foe, move.damage * 0.7, 5, 2)
    }
  }
  // Parried
  if (foe.state !== 'strike') return
  if (!done) return
  foe.vx = 0
  if (move.then !== undefined && foe.status.frozen === 0) begin(w, foe, move.then)
  else {
    foe.state = 'recover'
    foe.t = 0
  }
}

const choose = (w: World, foe: Foe, distance: number) => {
  const busy = w.foes.filter((other) => other.state === 'windup' || other.state === 'strike').length
  if (busy >= attackers(w.run.level) && !foe.boss) return
  const fits = foe.moves.flatMap((move, i) => (distance >= move.from && distance <= move.to ? [i] : []))
  if (!fits.length) return
  // Avoid repeating the last one, so patterns stay readable but not identical
  const fresh = fits.length > 1 ? fits.filter((i) => i !== foe.move) : fits
  begin(w, foe, fresh[Math.floor(roll(w.run.rng) * fresh.length)]!)
}

const moveFoe = (w: World, foe: Foe) => {
  const p = w.player
  const { status, type } = foe
  const { left, right } = bounds(w)
  if (status.burning > 0 && status.burning % 30 === 0) hurtFoe(w, foe, { damage: 3, quiet: true })
  if (!alive(foe)) return
  for (const s of statuses) if (status[s] > 0) status[s]--
  if (status.frozen > 0 || status.stunned > 0) {
    foe.vx = 0
    if (foe.y > 0 && foe.perch === null) foe.y = Math.max(0, foe.y - 8)
    return
  }
  // Slowed ones skip ticks, so everything they do takes longer
  if (status.slowed > 0 && w.tick % 5 < 2 && foe.state !== 'flinch') return
  if (foe.shaken > 0) foe.shaken = Math.max(0, foe.shaken - type.poise / 240)
  if (foe.rest > 0) foe.rest--
  foe.t++
  const distance = Math.abs(p.x - foe.x)

  switch (foe.state) {
    case 'arrive':
      foe.vx = foe.x < left + 60 ? COMES : foe.x > right - 60 ? -COMES : 0
      if (foe.t >= ARRIVE && foe.vx === 0) {
        foe.state = 'walk'
        foe.t = 0
      }
      break
    case 'walk': {
      const face: Facing = p.x < foe.x ? -1 : 1
      foe.face = face
      const gap = distance - type.keeps
      const wish = Math.abs(gap) < 14 ? 0 : gap > 0 ? face : -face * 0.7
      foe.vx = foe.perch !== null ? 0 : wish * type.speed * (foe.boss ? BOSS_HASTE : HASTE)
      // Nobody holds a ledge forever
      if (foe.perch !== null && foe.t > 900) foe.perch = null
      // Drunk ones weave about
      if (status.drunk > 0) foe.vx += wave(w.tick * 0.09 + foe.key) * 1.6
      if (foe.rest === 0 && status.blinded === 0 && w.phase === 'fight' && p.state !== 'dead') choose(w, foe, distance)
      break
    }
    case 'windup': {
      const move = foe.moves[foe.move]!
      foe.vx = 0
      if (status.blinded > 0) {
        foe.state = 'recover'
        foe.t = 0
        break
      }
      if (foe.t >= move.windup * (foe.traits.includes('swift') ? 0.72 : 1)) {
        foe.state = 'strike'
        foe.t = 0
      }
      break
    }
    case 'strike':
      strike(w, foe, foe.moves[foe.move]!)
      break
    case 'recover':
      foe.vx = 0
      if (foe.t >= foe.moves[foe.move]!.recover) {
        foe.state = 'walk'
        foe.t = 0
        foe.rest = Math.round(type.rest * between(w.run.rng, 0.7, 1.3) * Math.max(0.6, 1 - w.run.level * 0.004))
      }
      break
    case 'flinch':
      foe.vx *= 0.9
      if (foe.t >= FLINCH && foe.y <= 0) {
        foe.state = 'walk'
        foe.t = 0
        foe.rest = Math.max(foe.rest, 18)
      }
  }

  foe.x += foe.vx
  if (foe.state !== 'arrive') foe.x = clamp(foe.x, left + 30, right - 30)
  if (foe.perch === null) {
    foe.vy -= GRAVITY
    foe.y += foe.vy
    if (foe.y <= 0) foe.y = foe.vy = 0
  }

  if (foe.boss && foe.moves === type.moves && foe.hp <= foe.maxHp / 2 && isBoss(foe.id)) {
    const { later } = bosses[foe.id]
    if (later) {
      foe.moves = [...type.moves, ...later]
      foe.rest = 0
      emit(w, { type: 'arrive', x: foe.x, y: foe.y, key: foe.key, big: true })
    }
  }
}

export const moveFoes = (w: World) => {
  // Helpers can arrive during the loop; they start moving next tick
  for (const foe of [...w.foes]) {
    if (alive(foe)) moveFoe(w, foe)
    else foe.t++
  }
  // Standing apart keeps a crowd readable
  const standing = w.foes.filter((foe) => foe.state === 'walk' && foe.perch === null && foe.status.frozen === 0 && foe.status.stunned === 0)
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

export const moveShots = (w: World) => {
  const p = w.player
  const { left, right } = bounds(w)
  for (const shot of [...w.shots]) {
    // Under the owl's eyes, enemy shots only move every third tick, and in its night not at all
    if (!shot.mine && (p.night > 0 || (p.hush > 0 && w.tick % 3))) continue
    if (shot.wait > 0) {
      shot.wait--
      continue
    }
    shot.life--
    shot.vy -= shot.gravity
    shot.x += shot.vx
    shot.y += shot.vy
    // A goldfish of the shoal only does something once it bursts
    if (shot.kind === 'shoal') {
      if (shot.life <= 0) {
        emit(w, { type: 'burst', kind: 'shoal', x: shot.x, y: shot.y, face: shot.vx < 0 ? -1 : 1, r: shot.w })
        for (const foe of living(w)) {
          if (!touches(foe, shot.x, shot.y, shot.w, shot.h)) continue
          const again = p.shoal.includes(foe.key)
          p.shoal.push(foe.key)
          hurtFoe(w, foe, { damage: shot.damage * (again ? 0.5 : 1), push: Math.sign(foe.x - shot.x) * 2, lift: 2 })
        }
      }
      continue
    }
    // Ice that is only there to be seen
    if (shot.mine && shot.kind === 'spike' && shot.damage === 0) continue
    if (shot.mine) {
      for (const foe of living(w)) {
        if (shot.life <= 0 || shot.struck.includes(foe.key) || !touches(foe, shot.x, shot.y, shot.w, shot.h)) continue
        shot.struck.push(foe.key)
        const way = shot.vx ? Math.sign(shot.vx) : Math.sign(foe.x - p.x)
        const wet = foe.status.soaked > 0
        if (shot.kind === 'dragonfly') foe.ward = 0
        hurtFoe(w, foe, { damage: shot.damage, push: way * (shot.kind === 'flood' ? 11 : 4), lift: shot.kind === 'flood' ? 6 : 2 })
        if (shot.kind === 'spike') afflict(foe, 'frozen', wet ? 170 : 105)
        if (shot.kind === 'flood') afflict(foe, 'soaked', 540)
        if (shot.kind === 'dragonfly' && varied(w, 'magatsumi', 0)) afflict(foe, 'stunned', 75)
        if (!shot.pierce) shot.life = 0
      }
      // A flying slash also cuts arrows out of the air
      if (shot.kind === 'fish' || shot.kind === 'return' || shot.kind === 'flood')
        for (const other of w.shots) if (!other.mine && other.wait === 0 && other.kind === 'arrow' && Math.abs(other.x - shot.x) < shot.w + 12 && Math.abs(other.y - shot.y) < shot.h) other.life = 0
    } else if (Math.abs(p.x - shot.x) < shot.w + 14 && p.y < shot.y + shot.h && p.y + PLAYER_TALL > shot.y - shot.h && !shot.struck.length) {
      const met = hurtPlayer(w, shot.damage, shot.x, shot)
      // Unless it was parried and is on its way back
      if (met && !shot.mine) {
        shot.struck.push(0)
        if (!shot.pierce) shot.life = 0
      }
    }
    if (shot.y < 0 && (shot.gravity > 0 || shot.kind === 'drop' || shot.kind === 'arrow')) {
      shot.life = 0
      if (shot.kind === 'lantern' || shot.kind === 'drop') {
        emit(w, { type: 'burst', kind: 'cinder', x: shot.x, y: 0, face: 1, r: 56 })
        if (Math.abs(p.x - shot.x) < 52 && p.y < 44) hurtPlayer(w, shot.damage, shot.x)
      }
    }
    if (shot.x < left - 260 || shot.x > right + 260) shot.life = 0
  }
  w.shots = w.shots.filter((shot) => shot.life > 0)
}
