import type { GameObjects } from 'phaser'
import { canvasOf } from './art'

/* The gate past the right end of a level. A rope closes it while there is still someone to fight. After
   that it fills with light, and whoever runs into it is gone, on to the next level. */

type G = GameObjects.Graphics
type Point = readonly [x: number, y: number]

const RED = 0x9c4a40
const SHADE = 0x6d332f
const TOP = 0x2a2328
const EDGE = 0x0d0c10
const ROPE = 0xcdb98e
const PAPER = 0xebe7df

/** Half the way between the posts, and how high the lower beam is. */
const HALF = 62
const BEAM = 168

const shape = (g: G, x: number, points: readonly Point[], color: number, line = 3) => {
  g.fillStyle(color, 1).lineStyle(line, EDGE, 1).beginPath()
  points.forEach(([px, py], i) => (i ? g.lineTo(x + px, py) : g.moveTo(x + px, py)))
  g.closePath().fillPath().strokePath()
}

/** What never changes while the level is played. */
export const drawGate = (g: G, x: number) => {
  for (const way of [-1, 1]) {
    const [foot, head] = [way * (HALF + 8), way * HALF]
    shape(g, x, [[foot - 9, 2], [head - 7, -218], [head + 7, -218], [foot + 9, 2]], RED)
    // The side away from the light, and the stone it stands on
    g.fillStyle(SHADE, 1).fillPoints([{ x: x + foot + 2, y: 0 }, { x: x + head + 1, y: -216 }, { x: x + head + 5, y: -216 }, { x: x + foot + 7, y: 0 }], true)
    shape(g, x, [[foot - 15, 3], [foot - 12, -15], [foot + 12, -15], [foot + 15, 3]], TOP)
  }
  shape(g, x, [[-HALF - 26, -BEAM], [-HALF - 26, -BEAM - 15], [HALF + 26, -BEAM - 15], [HALF + 26, -BEAM]], RED)
  shape(g, x, [[-8, -BEAM - 15], [-8, -214], [8, -214], [8, -BEAM - 15]], RED)
  shape(g, x, [[-HALF - 34, -222], [-HALF - 30, -208], [HALF + 30, -208], [HALF + 34, -222], [0, -216]], RED)
  // The roof beam rises towards both ends
  shape(g, x, [[-HALF - 52, -244], [-HALF - 42, -220], [-40, -214], [40, -214], [HALF + 42, -220], [HALF + 52, -244], [40, -230], [-40, -230]], TOP)
}

/** The rope across it, which falls away as it opens, and the sparks after that. `opened` is 0 to 1. */
export const lightGate = (below: G, above: G, x: number, opened: number, clock: number, light: number) => {
  if (opened < 1) {
    const left = 1 - opened
    const sag = (k: number) => -BEAM + 34 + 20 * (1 - (k * 2 - 1) ** 2) + opened * opened * 120
    for (const [wide, color] of [[9, EDGE], [5.5, ROPE]] as const) {
      below.lineStyle(wide, color, left).beginPath()
      for (let i = 0; i <= 10; i++) {
        const [px, py] = [x - HALF + (HALF * 2 * i) / 10, sag(i / 10)]
        if (i) below.lineTo(px, py)
        else below.moveTo(px, py)
      }
      below.strokePath()
    }
    // Folded paper hangs from it
    for (const k of [0.25, 0.5, 0.75]) {
      const [px, py] = [x - HALF + HALF * 2 * k, sag(k) + 4]
      below.fillStyle(PAPER, 0.9 * left)
      for (const [dx, dy] of [[-5, 0], [0, 9], [-5, 18]] as const) below.fillRect(px + dx, py + dy, 8, 9)
    }
  }
  if (opened === 0) return
  // Sparks drift up out of the light
  for (let n = 0; n < 9; n++) {
    const k = (clock * (0.16 + (n % 4) * 0.035) + n * 0.37) % 1
    const px = x + (((n * 53) % 100) / 50 - 1) * 74 + Math.sin(clock * 1.4 + n * 2) * 10
    above.fillStyle(n % 3 ? light : PAPER, Math.sin(k * Math.PI) * 0.8 * opened).fillCircle(px, -14 - k * 190, 1.4 + (n % 3) * 0.7)
  }
}

export const GATE_LIGHT = { w: 460, h: 380, floor: 300 } as const

/** Light that is strongest between the posts and has no edge anywhere. */
export const drawGateLight = (accent: string) =>
  canvasOf(GATE_LIGHT.w, GATE_LIGHT.h, (ctx) => {
    const glow = (color: string, y: number, wide: number, tall: number, alpha: number) => {
      ctx.save()
      ctx.translate(GATE_LIGHT.w / 2, y)
      ctx.scale(wide, tall)
      const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
      // Falls off like a bell, so that no ring shows
      for (let i = 0; i <= 10; i++) fade.addColorStop(i / 10, withAlpha(color, alpha * Math.cos((i / 20) * Math.PI) ** 2.6))
      ctx.fillStyle = fade
      ctx.fillRect(-1, -1, 2, 2)
      ctx.restore()
    }
    const { floor } = GATE_LIGHT
    glow(accent, floor - 100, 225, 195, 0.45)
    glow(accent, floor - 84, 118, 150, 0.8)
    glow('#fff6e6', floor - 74, 84, 128, 0.95)
    glow(accent, floor, 210, 26, 0.5)
  }, 1)

const withAlpha = (hex: string, alpha: number) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${alpha})`
