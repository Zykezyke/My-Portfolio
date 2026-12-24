import { segmentSprites } from '../../../powers/garden'
import { at, blob, INK, lerp, paint, PAPER, seeded, sprite, TAU, type Ctx } from '../../../powers/kit'
import { canvasOf } from './art'

/* What belongs to The Peerless One alone. He brings it to every blade's trial, so it doesn't depend on the player's. */

export const PEERLESS = { accent: '#b096e6', gold: '#e6cc66' } as const
const RIM = 'rgba(235,231,223,.5)'

/** The size of one wing's picture, and where in it the wing is joined to the body. */
export const WING = { w: 460, h: 640, x: 14, y: 420 } as const

/**
 * One great wing of wet ink, spread to the right. Pale cells run outwards from the shoulder, longest near
 * it and smaller towards an edge that is torn and drips.
 */
const wing = (ctx: Ctx) => {
  const rand = seeded(23)
  const fan = (from: number, to: number, count: number, long: (k: number) => number, cells: readonly (readonly [number, number])[]) => {
    const rays = Array.from({ length: count + 1 }, (_, i) => {
      const k = i / count
      return { angle: lerp(from, to, k), long: long(k) * (0.95 + rand() * 0.1) }
    })
    const on = (angle: number, r: number): [number, number] => [Math.cos(angle) * r, Math.sin(angle) * r]
    const edge: [number, number][] = []
    for (const [i, { angle, long: r }] of rays.entries()) {
      edge.push(on(angle, r))
      const next = rays[i + 1]
      // Torn between one vein and the next
      if (next) for (const [k, deep] of [[0.3, 0.93], [0.5, 1.01], [0.72, 0.92]] as const) edge.push(on(lerp(angle, next.angle, k), lerp(r, next.long, k) * (deep + (rand() - 0.5) * 0.06)))
    }
    const outline = new Path2D()
    outline.moveTo(0, 0)
    for (const [x, y] of edge) outline.lineTo(x, y)
    outline.closePath()
    paint(ctx, outline, INK, 'rgba(176,150,230,.5)', 5)
    paint(ctx, outline, INK, RIM, 1.6)
    for (const [i, { angle, long: r }] of rays.slice(0, -1).entries()) {
      const next = rays[i + 1]!
      const middle = (angle + next.angle) / 2
      const reach = (r + next.long) / 2
      const open = Math.abs(next.angle - angle)
      for (const [j, [near, away]] of cells.entries()) {
        const shift = (rand() - 0.5) * 0.04
        const [a, b] = [(near + shift) * reach, (away + shift) * reach]
        const half = (a + b) / 2
        const wide = half * open * (0.3 + rand() * 0.07)
        const [x, y] = on(middle + (rand() - 0.5) * 0.02, half)
        at(ctx, x, y, middle, 1, () => {
          const cell = new Path2D(`M${-(b - a) / 2} 0 C${-(b - a) * 0.2} ${-wide * 1.1} ${(b - a) * 0.36} ${-wide * 1.25} ${(b - a) / 2} 0 C${(b - a) * 0.36} ${wide * 1.2} ${-(b - a) * 0.2} ${wide} ${-(b - a) / 2} 0z`)
          paint(ctx, cell, j === cells.length - 1 ? 'rgba(201,184,240,.92)' : 'rgba(235,231,223,.93)')
          // The ink ran before it dried
          paint(ctx, new Path2D(`M${-(b - a) * 0.4} 0 C${-(b - a) * 0.1} ${wide * 0.5} ${(b - a) * 0.2} ${wide * 0.4} ${(b - a) * 0.42} ${wide * 0.1}`), undefined, 'rgba(8,8,11,.32)', 1.4)
        })
      }
    }
    for (const [x, y] of edge) if (rand() < 0.34) paint(ctx, new Path2D(`M${x - 4} ${y} q3 ${12 + rand() * 26} 4 ${16 + rand() * 34} q2 -18 4 -${14 + rand() * 20}z`), INK, 'rgba(176,150,230,.4)', 1)
    return on
  }
  ctx.translate(WING.x, WING.y)
  fan(0.2, 1.12, 6, (k) => 236 - 62 * k + 34 * Math.sin(k * Math.PI), [[0.26, 0.64], [0.68, 0.84], [0.87, 0.95]])
  fan(-1.36, -0.12, 8, (k) => 412 - 118 * k + 40 * Math.sin(k * 3), [[0.24, 0.55], [0.58, 0.76], [0.79, 0.89], [0.91, 0.97]])
  // Heavy ink where it all grows from
  paint(ctx, blob([[-10, -26], [34, -62], [44, -18], [40, 22], [16, 40], [-10, 20]]), INK)
}

const body = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-7 -66 C-24 -110 -46 -128 -66 -132 M7 -66 C24 -112 48 -130 68 -130'), undefined, RIM, 6)
  paint(ctx, new Path2D('M-7 -66 C-24 -110 -46 -128 -66 -132 M7 -66 C24 -112 48 -130 68 -130'), undefined, INK, 3.6)
  paint(ctx, new Path2D('M0 -80 C12 -76 14 -58 10 -46 C20 -30 18 -6 10 6 C12 36 8 78 0 112 C-8 78 -12 36 -10 6 C-18 -6 -20 -30 -10 -46 C-14 -58 -12 -76 0 -80z'), INK, RIM, 2)
  paint(ctx, new Path2D('M-9 14 q9 6 18 0 M-9 32 q9 6 18 0 M-8 50 q8 5 16 0 M-6 68 q6 4 12 0'), undefined, 'rgba(176,150,230,.7)', 1.8)
}

/** His blade, pointing right from the middle. */
const drawn = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-44 -4 C0 -8 60 -8 92 -16 C84 -2 30 5 -44 4z'), 'rgba(176,150,230,.55)', 'rgba(176,150,230,.4)', 9)
  paint(ctx, new Path2D('M-44 -3.4 C0 -7 60 -7 92 -14 C84 -2 30 4 -44 3.4z'), '#e9ebf0', INK, 1.8)
  paint(ctx, new Path2D('M-38 1 C6 -1 56 -2 84 -9'), undefined, '#fff', 1.6)
  paint(ctx, new Path2D('M-84 -4 H-48 V4 H-84z'), INK, RIM, 1.2)
  paint(ctx, new Path2D('M-80 -4 l6 8 M-72 -4 l6 8 M-64 -4 l6 8 M-56 -4 l6 8'), undefined, PEERLESS.accent, 1.6)
  paint(ctx, new Path2D('M-49 -10 h5 v20 h-5z'), PEERLESS.gold, INK, 1.4)
}
const sheathed = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-46 -6 C0 -9 60 -9 96 -14 L98 -5 C60 1 0 7 -46 6z'), '#131118', RIM, 2.4)
  paint(ctx, new Path2D('M-20 -8 l2 14 M8 -8.6 l2 13 M62 -11 l2 11'), undefined, PEERLESS.gold, 2.4)
  paint(ctx, new Path2D('M-10 4 C-16 18 -4 24 -12 38 M-6 4 C-6 16 4 22 0 34'), undefined, PEERLESS.accent, 2.6)
  paint(ctx, new Path2D('M-86 -4 H-50 V4 H-86z'), INK, RIM, 1.2)
  paint(ctx, new Path2D('M-82 -4 l6 8 M-74 -4 l6 8 M-66 -4 l6 8 M-58 -4 l6 8'), undefined, PEERLESS.accent, 1.6)
  paint(ctx, new Path2D('M-51 -10 h5 v20 h-5z'), PEERLESS.gold, INK, 1.4)
}

/** Long and thin, with two pairs of clear wings swept back. Faces right. */
const needle = (beat: number) => (ctx: Ctx) => {
  for (const s of [-1, 1])
    for (const [a, long] of [[0.5, 62], [0.86, 50]] as const)
      at(ctx, 10, 0, Math.PI + s * (a + beat), 1, () => paint(ctx, new Path2D(`M0 -3 C${long * 0.4} -11 ${long * 0.9} -8 ${long} 0 C${long * 0.8} 7 ${long * 0.3} 5 0 3z`), 'rgba(201,184,240,.62)', RIM, 1.2))
  paint(ctx, new Path2D('M62 0 L26 -7 C10 -9 0 -5 -6 -3 L-78 -1.4 L-78 1.4 L-6 3 C0 5 10 9 26 7z'), INK, PEERLESS.accent, 2.4)
  paint(ctx, new Path2D('M62 0 L30 -3.4 L30 3.4z'), PAPER)
}
/** A curved thorn, thrown point first. */
const barb = (ctx: Ctx) => {
  paint(ctx, new Path2D('M38 0 C16 -13 -14 -17 -36 -8 C-24 -4 -20 4 -30 12 C-10 14 16 11 38 0z'), INK, PEERLESS.accent, 3)
  paint(ctx, new Path2D('M30 -1 C10 -8 -8 -9 -22 -5'), undefined, PAPER, 1.8)
}
/** Thorns shooting up out of the ground. */
const bramble = (ctx: Ctx) => {
  for (const [x, tall, lean] of [[-34, 96, -12], [30, 112, 14], [0, 150, 0]] as const) {
    paint(ctx, new Path2D(`M${x - 13} 80 C${x - 9} ${80 - tall * 0.5} ${x + lean - 5} ${80 - tall * 0.8} ${x + lean} ${80 - tall} C${x + lean + 6} ${80 - tall * 0.7} ${x + 13} ${80 - tall * 0.4} ${x + 15} 80z`), INK, PEERLESS.accent, 2.8)
    paint(ctx, new Path2D(`M${x} 74 C${x + 2} ${80 - tall * 0.5} ${x + lean - 1} ${80 - tall * 0.8} ${x + lean} ${88 - tall}`), undefined, 'rgba(235,231,223,.7)', 1.8)
  }
}
/** A cut that flies on by itself, bulging right. */
const crescent = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-30 -116 C52 -90 74 -34 66 16 C58 62 18 102 -40 118 C14 80 38 46 38 8 C40 -36 14 -82 -30 -116z'), INK, PEERLESS.accent, 4)
  paint(ctx, new Path2D('M-12 -100 C48 -74 64 -28 58 14 C50 54 20 88 -16 104 C24 74 46 44 46 8 C48 -32 26 -72 -12 -100z'), PAPER)
}
/** The pit of thorns and flowers that feeds him, from a low angle. */
const garden = (ctx: Ctx) => {
  const rand = seeded(5)
  const rim = (r: number, wobble: number) => {
    const path = new Path2D()
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * TAU
      const far = r * (1 + wobble * Math.sin(a * 9) + wobble * 0.6 * Math.sin(a * 14 + 1))
      path.lineTo(Math.cos(a) * far, Math.sin(a) * far * 0.17)
    }
    return path
  }
  paint(ctx, rim(210, 0.03), 'rgba(24,14,34,.8)', INK, 6)
  paint(ctx, rim(210, 0.03), undefined, PEERLESS.accent, 2.6)
  paint(ctx, rim(136, 0.07), 'rgba(8,5,14,.7)', PEERLESS.gold, 1.4)
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU
    const r = 90 + rand() * 118
    const [x, y, tall] = [Math.cos(a) * r, Math.sin(a) * r * 0.17, 12 + rand() * 20]
    paint(ctx, new Path2D(`M${x} ${y} q-3 ${-tall * 0.6} ${(rand() - 0.5) * 10} ${-tall}`), undefined, 'rgba(235,231,223,.45)', 4)
    paint(ctx, new Path2D(`M${x} ${y} q-3 ${-tall * 0.6} ${(rand() - 0.5) * 10} ${-tall}`), undefined, INK, 2.6)
    if (i % 2) at(ctx, x, y - tall, 0, 0.7, () => paint(ctx, new Path2D('M0 0 C-9 -3 -9 -12 -3 -11 C-3 -17 4 -17 4 -11 C10 -11 9 -2 0 0z'), PEERLESS.accent, INK, 1.6))
  }
}
/** A small one of the same ink as the great wings. The wings close by squeezing the picture. */
const flit = (ctx: Ctx) => {
  for (const s of [-1, 1]) {
    ctx.save()
    ctx.scale(s, 1)
    paint(ctx, new Path2D('M1 -2 C6 -20 24 -26 30 -18 C32 -8 18 0 2 1z M1 2 C12 2 22 8 20 16 C14 22 4 14 1 4z'), INK, RIM, 1.4)
    paint(ctx, new Path2D('M8 -8 C12 -18 22 -21 26 -17 C25 -11 16 -7 8 -8z M7 6 C12 5 17 9 16 13 C12 15 8 10 7 6z'), PEERLESS.accent)
    ctx.restore()
  }
  paint(ctx, new Path2D('M0 -8 V9'), undefined, INK, 3)
}

/** Everything he needs, each drawn at twice its size unless `details` says otherwise. */
export const drawPeerless = (): Record<string, HTMLCanvasElement> => {
  const segments = segmentSprites()
  return {
    'px-wing': canvasOf(WING.w, WING.h, wing, 1.5),
    'px-body': sprite(280, body, 1.5),
    'px-drawn': sprite(210, drawn),
    'px-sheathed': sprite(210, sheathed),
    'px-needle': sprite(160, needle(0)),
    'px-needle2': sprite(160, needle(0.14)),
    'px-barb': sprite(90, barb),
    'px-bramble': sprite(170, bramble),
    'px-crescent': sprite(250, crescent, 1.5),
    'px-garden': canvasOf(440, 110, (ctx) => at(ctx, 220, 66, 0, 1, () => garden(ctx))),
    'px-flit': sprite(68, flit),
    'px-segment': segments[2]!,
    'px-head': segments.at(-1)!,
  }
}
export const peerlessDetail = (key: string) => (['px-wing', 'px-body', 'px-crescent'].includes(key) ? 1.5 : 2)
