import type { GameObjects } from 'phaser'
import { TIDE_WARNS } from '../sim/abilities'
import { alive, clamp, tall } from '../sim/combat'
import { haste } from '../sim/foes'
import type { BossId } from '../rules/foes'
import type { Foe, Shot, World, Zone } from '../sim/types'

/* What the player has to read in a fight: where an attack is going to land, and where to go instead.
   Danger is always filled and warm, safety always cool with arrows, so neither relies on color alone. */

type G = GameObjects.Graphics
export const DANGER = 0xf0704f
export const SAFE = 0x8fdcc0
export const GOLD = 0xf3cf6b
const PALE = 0xfff1e2

/** Two strokes that point one way: up, down, left or right. */
const arrow = (g: G, x: number, y: number, dx: number, dy: number, size: number, color: number, alpha: number) => {
  for (const [wide, tone, seen] of [[7, 0x0d0c10, 0.75], [3.4, color, 1]] as const) {
    g.lineStyle(wide, tone, alpha * seen)
    g.beginPath()
    g.moveTo(x - dx * size - dy * size, y - dy * size - dx * size)
    g.lineTo(x, y)
    g.lineTo(x - dx * size + dy * size, y - dy * size + dx * size)
    g.strokePath()
  }
}

/** Arrows that run towards a place, one behind the other. */
export const arrows = (g: G, x: number, y: number, dx: number, dy: number, color: number, clock: number, alpha = 1, size = 9) => {
  const run = (clock * 2.2) % 1
  for (const i of [0, 1]) arrow(g, x - dx * (i * 14 - run * 8), y - dy * (i * 14 - run * 8), dx, dy, size, color, alpha * (i ? 0.55 : 1))
}

/**
 * Where an enemy's move will reach. The area fills up as it comes, and its edge turns pale for the
 * last moment, which is the one to parry in.
 */
export const telegraph = (w: World, below: G, above: G, foe: Foe, x: number, y: number, top: number) => {
  const move = foe.moves[foe.move]!
  const lasts = move.windup * haste(w, foe)
  const k = clamp(foe.t / lasts, 0, 1)
  const now = foe.t > lasts - 12
  const strong = foe.boss || foe.type.name ? 1.35 : 1
  const edge = now ? PALE : DANGER
  const p = w.player
  const { face } = foe
  const band = (from: number, reach: number, high: number) => {
    const at = (far: number) => (face > 0 ? from : from - far)
    below.fillStyle(DANGER, (0.1 + 0.07 * k) * strong).fillRect(at(reach), y - high, reach, high)
    below.fillStyle(DANGER, 0.2 * strong).fillRect(at(reach * k), y - high, reach * k, high)
    below.lineStyle(now ? 4 : 2.5, edge, 0.5 + 0.5 * k).lineBetween(from + face * reach, y - high, from + face * reach, y)
    below.lineStyle(now ? 5 : 3.5, edge, 0.55 + 0.45 * k).lineBetween(from, y + 1, from + face * reach, y + 1)
  }
  const spot = (at: number, floor: number, half: number) => {
    below.fillStyle(DANGER, (0.14 + 0.1 * k) * strong).fillEllipse(at, floor, half * 2, half * 0.5)
    below.fillStyle(DANGER, 0.26 * strong).fillEllipse(at, floor, half * 2 * k, half * 0.5 * k)
    below.lineStyle(now ? 4 : 2.5, edge, 0.6 + 0.4 * k).strokeEllipse(at, floor, half * 2, half * 0.5)
  }
  switch (move.kind) {
    case 'cut':
      band(x, move.reach!, tall(foe))
      break
    case 'rush': {
      const far = Math.min(620, move.speed! * move.active)
      band(x, far, 76)
      for (let i = 0; i < 4; i++) arrow(below, x + face * (60 + ((i * 60 + k * 90) % Math.max(60, far - 60))), y - 38, face, 0, 11, edge, 0.35 + 0.5 * k)
      break
    }
    case 'pull':
      band(x, move.reach!, 84)
      break
    case 'leap':
      spot(p.x, -Math.max(0, p.y > 60 ? p.y : 0), 112)
      arrow(above, p.x, -p.y - 104 - (1 - k) * 34, 0, 1, 11, edge, 0.5 + k * 0.5)
      break
    case 'garden':
      spot(p.x, -p.y + 2, 210)
      break
    case 'swarm':
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI * (i / 8)
        const from = 56 + (1 - k) * 50
        below.lineStyle(3.5, edge, 0.35 + 0.6 * k).lineBetween(x + Math.cos(a) * from, y - 50 - Math.sin(a) * from, x + Math.cos(a) * (from + 40), y - 50 - Math.sin(a) * (from + 40))
      }
      break
    case 'shoot':
    case 'needle': {
      // The line it is aimed along
      const [fromX, fromY] = [x + face * 20, y - tall(foe) * 0.62]
      const [toX, toY] = move.kind === 'needle' ? [x + face * 640, fromY] : [p.x, -p.y - 45]
      const steps = 14
      for (let i = 0; i < steps * k; i += 2) below.lineStyle(now ? 3.5 : 2.2, edge, 0.3 + 0.55 * k).lineBetween(fromX + ((toX - fromX) * i) / steps, fromY + ((toY - fromY) * i) / steps, fromX + ((toX - fromX) * (i + 1)) / steps, fromY + ((toY - fromY) * (i + 1)) / steps)
      break
    }
    case 'coil':
      // One each way, at the height of the chest
      for (const way of [-1, 1]) {
        below.fillStyle(DANGER, 0.1 + 0.12 * k).fillRect(way > 0 ? x + 30 : x - 30 - 420 * k, y - 83, 420 * k, 32)
        for (let i = 0; i < 3; i++) arrow(below, x + way * (80 + i * 46 + k * 30), y - 67, way, 0, 10, edge, (0.3 + 0.6 * k) * (1 - i * 0.22))
      }
      break
    case 'crimson':
      below.fillStyle(DANGER, 0.1 + 0.12 * k).fillRect(face > 0 ? x : x - 640 * k, y - 68, 640 * k, 56)
      for (let i = 0; i < 3; i++) arrow(below, x + face * (80 + i * 50 + k * 30), y - 40, face, 0, 11, edge, (0.3 + 0.6 * k) * (1 - i * 0.22))
      break
    case 'wave':
    case 'drum':
      for (const way of move.kind === 'drum' || (move.count ?? 1) > 1 ? [-1, 1] : [face]) for (let i = 0; i < 3; i++) arrow(below, x + way * (70 + i * 46 + k * 30), y - 12, way, 0, 10, edge, (0.3 + 0.6 * k) * (1 - i * 0.22))
      break
    case 'stance':
      above.lineStyle(3, edge, 0.5 + 0.5 * k).strokeCircle(x, y - tall(foe) / 2, 40 + 26 * (1 - k))
  }
  // The cut through the screen shows itself, and nothing else is to be seen then
  if (move.kind === 'rift') return
  // A ring round the mark closes as time runs out
  const size = foe.boss ? 19 : 12
  above.lineStyle(foe.boss ? 7 : 5, 0x0d0c10, 0.7).strokeCircle(x, top - 24, size)
  above.lineStyle(foe.boss ? 4 : 3, edge, 1)
  above.beginPath()
  above.arc(x, top - 24, size, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k)
  above.strokePath()
}

/** A spot on the ground where something is about to come down or come up. */
export const warnSpot = (g: G, x: number, floor: number, wide: number, high: number, k: number) => {
  const now = k > 0.82
  g.fillStyle(DANGER, 0.1 + 0.14 * k).fillRect(x - wide, -floor - high, wide * 2, high)
  g.fillStyle(DANGER, 0.2 + 0.16 * k).fillEllipse(x, -floor + 1, wide * 2.2, wide * 0.55)
  g.lineStyle(now ? 4 : 2.6, now ? PALE : DANGER, 0.55 + 0.45 * k).strokeEllipse(x, -floor + 1, wide * 2.2, wide * 0.55)
}

/** The colors of the ground each boss turns against the player. */
const tides: Partial<Record<BossId, readonly [number, number]>> = { lantern: [0xe8743b, 0xffd08a], abbot: [0x4f8fb4, 0xcfeaf2] }

const drawTide = (g: G, zone: Zone, boss: BossId | null, clock: number, view: { x: number; right: number }) => {
  const [from, to] = [Math.max(zone.x - zone.w, view.x - 20), Math.min(zone.x + zone.w, view.right + 20)]
  if (zone.t < TIDE_WARNS) {
    const k = zone.t / TIDE_WARNS
    const blink = k > 0.7 ? 0.75 + 0.25 * Math.sin(clock * 26) : 1
    g.fillStyle(DANGER, (0.12 + 0.2 * k) * blink).fillRect(from, -zone.h - 8, to - from, zone.h + 8)
    g.fillStyle(DANGER, 0.3 * blink).fillRect(from, -(zone.h + 8) * k, to - from, (zone.h + 8) * k)
    g.lineStyle(3, k > 0.85 ? PALE : DANGER, 0.9 * blink).lineBetween(from, -zone.h - 8, to, -zone.h - 8)
    return
  }
  const [deep, crest] = (boss && tides[boss]) ?? [0x8a6a48, 0xe6cfa2]
  const up = Math.min(1, (zone.t - TIDE_WARNS) / 6) * Math.min(1, zone.life / 14)
  for (const [tone, high, speed, alpha] of [[deep, 58, 3.1, 0.85], [crest, 30, -4.3, 0.7]] as const) {
    g.fillStyle(tone, alpha)
    g.beginPath()
    g.moveTo(from, 0)
    for (let x = from; x <= to + 24; x += 24) g.lineTo(x, -up * high * (0.62 + 0.38 * Math.sin(x * 0.045 + clock * speed) * Math.cos(x * 0.021 - clock * 2)))
    g.lineTo(to + 24, 0)
    g.closePath()
    g.fillPath()
  }
}

/** Shows where to go: safe places, what protects a boss, and what to jump over or duck under. */
export const guide = (w: World, below: G, above: G, clock: number, view: { x: number; right: number }) => {
  const p = w.player
  for (const zone of w.zones) {
    if (zone.kind === 'tide') drawTide(below, zone, w.plan.boss, clock, view)
    if (zone.kind !== 'haven') continue
    const y = -zone.y
    const inside = Math.abs(p.x - zone.x) < zone.w && Math.abs(p.y - zone.y) < zone.h
    below.fillStyle(SAFE, inside ? 0.24 : 0.15).fillRect(zone.x - zone.w, y - zone.h, zone.w * 2, zone.h)
    below.lineStyle(3, SAFE, 0.9)
    for (const way of [-1, 1]) below.lineBetween(zone.x + way * zone.w, y - zone.h, zone.x + way * zone.w, y)
    below.lineStyle(4, SAFE, 1).lineBetween(zone.x - zone.w, y, zone.x + zone.w, y)
    if (!inside) arrows(above, zone.x, y - zone.h + 34, 0, 1, SAFE, clock, 1, 13)
  }
  for (const zone of w.zones) {
    if (zone.kind !== 'garden' || Math.abs(p.x - zone.x) > zone.w || Math.abs(p.y - zone.y) > 70) continue
    // Out by the nearer side
    const way = p.x < zone.x ? -1 : 1
    arrows(above, p.x + way * 66, -p.y - 46, way, 0, SAFE, clock, 1, 11)
  }
  for (const foe of w.foes) if (foe.seals !== null && alive(foe)) arrows(above, foe.x, -foe.y - tall(foe) - 38, 0, 1, GOLD, clock, 1, 13)
  if (!w.plan.boss) return
  const dodge = w.shots.find((shot) => threatens(w, shot))
  if (!dodge) return
  // Over the low ones, under the high ones
  const over = dodge.y - p.y < 60
  if (dodge.kind === 'shear') {
    // Either way will do
    for (const way of [-1, 1]) arrows(above, p.x + way * 15, -p.y - (way > 0 ? 122 : 104), 0, way > 0 ? -1 : 1, SAFE, clock, 1, 10)
    return
  }
  arrows(above, p.x, -p.y - (over ? 122 : 104), 0, over ? -1 : 1, SAFE, clock, 1, 11)
}

const threatens = ({ player: p }: World, shot: Shot) =>
  !shot.mine && (shot.kind === 'quake' || shot.kind === 'crescent' || shot.kind === 'needle' || shot.kind === 'shear' || shot.kind === 'redwing') && shot.wait < 14 && shot.vx * (p.x - shot.x) > 0 && Math.abs(p.x - shot.x) < Math.abs(shot.vx) * 26 && Math.abs(shot.y - p.y - 45) < shot.h + 60
