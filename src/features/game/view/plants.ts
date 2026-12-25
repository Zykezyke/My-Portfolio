import { at, blob, INK, paint, TAU, type Ctx } from '../../../powers/kit'
import { canvasOf } from './art'

/* What grows in Magatsumi's garden, each rooted at the bottom middle of its picture. Ink stems with a pale
   rim, so that they read against any ground, and the blade's own violet and gold for the flowers. */

const STEM = '#1a1522'
const EDGE = 'rgba(214,206,232,.6)'
const VIOLET = '#8d68d6'
const PALE = '#c9b6f2'
const GOLD = '#e6cc66'
const LEAF = '#4f6b4a'

const W = 90
const H = 130
const stem = (ctx: Ctx, d: string, width = 3) => {
  paint(ctx, new Path2D(d), undefined, EDGE, width + 1.8)
  paint(ctx, new Path2D(d), undefined, STEM, width)
}
const leaf = (ctx: Ctx, x: number, y: number, turn: number, size: number, fill = LEAF) =>
  at(ctx, x, y, turn, size, () => {
    paint(ctx, new Path2D('M0 0 C6 -10 24 -12 36 0 C24 7 8 8 0 0z'), fill, INK, 1.8)
    paint(ctx, new Path2D('M3 0 Q18 -4 32 0'), undefined, 'rgba(235,231,223,.4)', 1.1)
  })
const rooted = (draw: (ctx: Ctx) => void) => canvasOf(W, H, (ctx) => at(ctx, W / 2, H * 0.97, 0, 1, () => draw(ctx)))

const petals = (ctx: Ctx, count: number, from: number, to: number, long: number, wide: number, fill: string, edge = INK) => {
  for (let i = 0; i < count; i++)
    at(ctx, 0, 0, from + ((to - from) * i) / Math.max(1, count - 1), 1, () => paint(ctx, new Path2D(`M0 0 C${long * 0.3} ${-wide} ${long * 0.8} ${-wide} ${long} 0 C${long * 0.8} ${wide * 0.8} ${long * 0.3} ${wide * 0.7} 0 0z`), fill, edge, 1.5))
}

const sprout = (ctx: Ctx) => {
  stem(ctx, 'M0 0 C-2 -14 3 -26 0 -40')
  leaf(ctx, 0, -36, -0.6, 0.8, '#6d8f5e')
  leaf(ctx, 0, -38, -2.5, 0.72, '#5d7e54')
  leaf(ctx, 0, -16, -0.3, 0.5)
}
const fern = (ctx: Ctx) => {
  stem(ctx, 'M0 0 C-6 -30 -2 -62 14 -76 C26 -84 32 -70 22 -66 C16 -64 14 -72 20 -73')
  for (let i = 0; i < 6; i++) {
    const [x, y] = [-3 + i * 0.4 + (i > 3 ? (i - 3) * 3 : 0), -12 - i * 11]
    leaf(ctx, x, y, -0.5, 0.62 - i * 0.05, '#48614a')
    leaf(ctx, x, y, -2.7, 0.62 - i * 0.05, '#3d5442')
  }
}
const bud = (ctx: Ctx) => {
  stem(ctx, 'M0 0 C6 -20 -6 -38 2 -60')
  leaf(ctx, 1, -22, -2.6, 0.62)
  leaf(ctx, -1, -34, -0.5, 0.54)
  at(ctx, 2, -60, -Math.PI / 2, 1, () => petals(ctx, 3, -0.45, 0.45, 27, 9, VIOLET))
  at(ctx, 2, -60, -Math.PI / 2, 1, () => petals(ctx, 1, 0, 0, 24, 6, PALE))
}
const iris = (ctx: Ctx) => {
  stem(ctx, 'M0 0 C-4 -28 5 -52 0 -76')
  leaf(ctx, 0, -4, -1.2, 1.25, '#48614a')
  leaf(ctx, 0, -4, -1.95, 1.1, '#3d5442')
  at(ctx, 0, -78, 0, 1, () => {
    petals(ctx, 5, -Math.PI + 0.1, -0.1, 25, 9, VIOLET)
    petals(ctx, 2, 0.5, Math.PI - 0.5, 24, 9, '#6b48b4')
    petals(ctx, 3, -Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6, 18, 6, PALE)
    paint(ctx, blob([[-4, -4], [4, -4], [5, 4], [-5, 4]]), GOLD, INK, 1)
  })
}
const briar = (ctx: Ctx) => {
  stem(ctx, 'M0 0 C-20 -18 -22 -44 -2 -56 C20 -68 22 -92 2 -106', 4.4)
  for (const [x, y, turn] of [[-15, -22, Math.PI], [-17, -40, -2.6], [4, -60, -0.4], [15, -76, -0.2], [12, -92, -0.9], [2, -106, -1.9]] as const)
    at(ctx, x, y, turn, 1, () => paint(ctx, new Path2D('M0 -4 L15 0 L0 4z'), STEM, EDGE, 1.2))
  at(ctx, -14, -50, 0, 0.55, () => {
    petals(ctx, 6, 0, TAU * (5 / 6), 22, 9, '#6b48b4')
    paint(ctx, blob([[-5, -5], [5, -5], [6, 5], [-6, 5]]), GOLD)
  })
}
/** Long curling petals and longer threads, all swept back. */
const spiderlily = (ctx: Ctx) => {
  stem(ctx, 'M0 0 C3 -30 -3 -62 0 -86')
  at(ctx, 0, -88, 0, 1, () => {
    for (let i = 0; i < 9; i++) {
      const side = (i / 8 - 0.5) * 2
      stem(ctx, `M0 0 C${side * 16} -26 ${side * 38} -34 ${side * 42} -14`, 0.9)
      paint(ctx, new Path2D(`M${side * 42 - 2.6} -15 h5.2 v3.4 h-5.2z`), GOLD)
    }
    for (let i = 0; i < 7; i++) {
      const side = (i / 6 - 0.5) * 2
      paint(ctx, new Path2D(`M-2 0 C${side * 8} -26 ${side * 30} -28 ${side * 31} -5 C${side * 24} -19 ${side * 10} -16 3 0z`), i % 2 ? '#a98be0' : '#7d58c8', INK, 1.4)
    }
  })
}
/** Black, thorned, and looking for something to hold. */
const tendril = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-9 0 C-20 -34 14 -52 2 -84 C-4 -100 -18 -98 -16 -112 C-8 -122 8 -112 10 -92 C14 -58 0 -36 9 0z'), INK, '#8d68d6', 1.8)
  for (const [x, y, turn] of [[-10, -26, Math.PI], [5, -44, 0], [9, -76, -0.3], [-13, -104, -2.6]] as const) at(ctx, x, y, turn, 1, () => paint(ctx, new Path2D('M0 -4 L12 0 L0 4z'), INK, '#8d68d6', 1.2))
}

export const plants = () => ({ sprout: rooted(sprout), fern: rooted(fern), bud: rooted(bud), iris: rooted(iris), briar: rooted(briar), spiderlily: rooted(spiderlily), tendril: rooted(tendril) })

/** One of the four clear wings of the final form, joined at the left. */
export const gauze = (ctx: Ctx) =>
  at(ctx, 6, 45, 0, 1, () => {
    const outline = new Path2D('M0 0 C40 -26 130 -44 190 -20 C206 -6 194 12 170 14 C110 20 40 14 0 0z')
    paint(ctx, outline, 'rgba(176,150,230,.26)', 'rgba(20,14,30,.85)', 3.4)
    paint(ctx, outline, undefined, 'rgba(226,214,250,.95)', 1.3)
    paint(ctx, new Path2D('M4 0 C60 -10 130 -20 194 -10 M30 -8 C80 -26 130 -32 176 -26 M40 5 C90 10 140 10 180 6 M70 -17 L78 9 M100 -24 L108 12 M130 -29 L138 12 M158 -29 L164 10'), undefined, 'rgba(226,214,250,.6)', 1)
    paint(ctx, new Path2D('M168 -26 h14 l2 5 h-15z'), 'rgba(230,204,102,.95)')
  })
