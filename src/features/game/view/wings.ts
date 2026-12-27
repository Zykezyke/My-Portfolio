import type { GameObjects, Scene } from 'phaser'
import { clamp, lerp } from '../../../powers/kit'
import { band, type Joint } from './bolts'
import type { Effects } from './effects'
import { WING, WING_EDGE } from './peerless'
import { drawWings } from './stagecraft'

/* The great wings of The Peerless One and of Black Eclosion, as the liquid they are made of: one picture of each wing on a net
   that never keeps still, ink that runs out along their veins and drips off their edge, and all of it can be poured into a sword. */

type Point = readonly [number, number]

export interface Wings {
  x: number
  y: number
  /** How far they have run out of the back, 0 to 1. */
  open: number
  size: number
  alpha: number
  /** Seconds. 0 stays still. */
  clock: number
  depth?: number
  /** How much of them has gone into the sword, 0 to 1, and where the sword is. */
  poured?: { k: number; at: (n: number) => { x: number; y: number } }
}

const [ACROSS, DOWN] = [11, 16]
/** From the joint to the furthest tip. */
const LONG = 570
const smooth = (k: number) => k * k * (3 - 2 * k)

/** The corners of the net in the order in which one long strip of triangles visits them all: down one column of squares after the other. */
const order = Array.from({ length: ACROSS }, (_, i) => {
  const column = Array.from({ length: DOWN + 1 }, (_, j): Point[] => [[i, j], [i + 1, j]]).flat()
  // The strip jumps to the next column without a trace
  return [column[0]!, ...column, column.at(-1)!]
}).flat()

/** Where a point of the wing, measured from its joint and spread to the right, is just now. */
const placed = ([px, py]: Point, way: number, { x, y, open, size, clock, poured }: Wings): Point => {
  const r = Math.hypot(px, py)
  const far = r / LONG
  // Runs out from the shoulder, the tips last, and hangs a little until it is all there
  const out = smooth(clamp(open * 1.7 - far * 0.7))
  const beat = Math.sin(clock * 1.7)
  const loose = Math.min(1, r / 230)
  const wave = Math.sin(r * 0.024 - clock * 4.4)
  const a = Math.atan2(py, px) + (1 - out) * 0.5 + (0.05 - beat * 0.035) * loose
  const reach = r * out + (clock ? wave * 7 * loose : 0)
  // Two slow swells across it, so that no part moves with the next
  const [sx, sy] = clock ? [(Math.sin(py * 0.021 + clock * 2.7) * 9 + Math.sin(px * 0.034 - clock * 3.4 + py * 0.013) * 5) * loose, (Math.sin(px * 0.023 - clock * 2.2) * 9 + Math.sin(py * 0.031 + clock * 3.1) * 4) * loose] : [0, 0]
  const [lx, ly] = [(Math.cos(a) * reach + sx * out + 4) * way * size, (Math.sin(a) * reach + sy * out) * size]
  const from: Point = [x + lx, y + ly]
  if (!poured || poured.k <= 0) return from
  // What is nearest goes first and pulls the rest after it, in a curve
  const p = smooth(clamp(poured.k * 1.75 - far * 0.75))
  const to = poured.at(0.12 + 0.82 * clamp(0.5 + Math.sin(px * 0.011 + py * 0.007) * 0.5))
  const curl = Math.sin(Math.PI * p) * (30 + 90 * far) * size * way
  const [dx, dy] = [to.x - from[0], to.y - from[1]]
  const long = Math.hypot(dx, dy) || 1
  return [from[0] + dx * p - (dy / long) * curl, from[1] + dy * p + (dx / long) * curl]
}

export const createWings = (scene: Scene, fx: Effects) => {
  // The net only exists for WebGL. Elsewhere they are plain pictures
  const nets: GameObjects.Rope[] = []
  const bends = 'gl' in scene.game.renderer
  const wet = scene.add.graphics()

  const net = (side: number) => {
    const rope = (nets[side] ??= scene.add.rope(0, 0, 'px-wing', undefined, Array.from({ length: order.length / 2 }, () => ({ x: 0, y: 0 }))))
    return rope.setVisible(true)
  }

  return {
    hide: () => {
      for (const rope of nets) rope.setVisible(false)
      wet.clear()
    },
    draw: (wings: Wings) => {
      const { x, y, open, size, alpha, clock, depth = 8.2, poured } = wings
      const left = 1 - (poured?.k ?? 0)
      wet.clear().setDepth(depth + 0.05)
      if (open <= 0 || alpha <= 0 || left <= 0) {
        for (const rope of nets) rope.setVisible(false)
        return
      }
      if (!bends) {
        drawWings(fx, x, y, open * left, size, alpha, clock, depth)
        return
      }
      for (const [side, way] of [-1, 1].entries()) {
        const rope = net(side)
        rope.setDepth(depth).setAlpha(alpha)
        const { u0, v0, u1, v1 } = rope.frame
        const { vertices, uv } = rope
        const at = Array.from({ length: (ACROSS + 1) * (DOWN + 1) }, (_, i) => placed([((i % (ACROSS + 1)) / ACROSS) * WING.w - WING.x, (Math.floor(i / (ACROSS + 1)) / DOWN) * WING.h - WING.y], way, wings))
        for (const [n, [i, j]] of order.entries()) {
          const [px, py] = at[j * (ACROSS + 1) + i]!
          vertices[n * 2] = px
          vertices[n * 2 + 1] = py
          uv[n * 2] = lerp(u0, u1, i / ACROSS)
          uv[n * 2 + 1] = lerp(v0, v1, j / DOWN)
        }
        // The corners are set here, not along a line
        rope.dirty = false

        if (!clock) continue
        // Light on the ink as it runs outwards
        for (let i = 0; i < 9; i++) {
          const [edgeX, edgeY] = WING_EDGE[Math.floor(((i + 0.5) / 9) * WING_EDGE.length)]!
          const head = (clock * (0.42 + (i % 3) * 0.09) + i * 0.37) % 1.25
          const joints: Joint[] = Array.from({ length: 9 }, (_, n) => {
            const k = clamp(head - 0.24 + (n / 8) * 0.24, 0.06, 0.97)
            const [jx, jy] = placed([edgeX * k, edgeY * k], way, wings)
            return { x: jx, y: jy, w: Math.sin((n / 8) * Math.PI) * 2.6 * size * (head > 1 ? 1 - (head - 1) * 4 : 1), lit: 0 }
          })
          band(() => wet, joints, ({ w }) => Math.max(0, w), i % 3 ? 0x8f78c4 : 0xe9e0ff, 0.75 * alpha)
        }
        // Drops that gather along the edge, draw out into a thread, and let go
        if (left < 0.9) continue
        for (let i = 0; i < 8; i++) {
          const beat = clock * (0.55 + (i % 4) * 0.07) + i * 0.43
          const k = beat % 1
          const [ex, ey] = placed(WING_EDGE[(i * 5 + Math.floor(beat) * 3 + 6) % WING_EDGE.length]!, way, wings)
          const hung = (Math.min(k, 0.72) / 0.72) ** 2 * 44 * size * open * left
          const fell = k > 0.72 ? ((k - 0.72) / 0.28) ** 2 * 190 * size : 0
          const shrunk = k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1
          const bulb = (2 + 3.6 * Math.min(1, k * 1.6)) * size * 1.3
          for (const [more, color] of [[1.1, 0x8f78c4], [0, 0x08080b]] as const) {
            band(() => wet, Array.from({ length: 6 }, (_, n): Joint => ({ x: ex, y: ey - 5 * size + (hung * shrunk + 5 * size) * (n / 5), w: (4.4 * (1 - n / 5) ** 1.6 + 0.9) * size * shrunk + more * 0.6, lit: 0 })), ({ w }) => w, color, alpha)
            wet.fillStyle(color, alpha).fillEllipse(ex, ey + hung + fell, (bulb + more) * 2, (bulb * (1.25 + fell * 0.006) + more) * 2)
          }
        }
      }
      fx.add({ key: 'px-body', x, y: y + 6 * size, life: 0, from: size * 0.9 * left, alpha: alpha * Math.min(1, open * 2), fade: 1, depth: depth + 0.1 })
    },
  }
}
