import { segmentSprites } from '../../../powers/garden'
import { at, blob, clamp, fuse, INK, lerp, paint, PAPER, place, ribbon, seeded, sprite, TAU, type Ctx } from '../../../powers/kit'
import { canvasOf } from './art'
import { drawSword, paintGrip } from './swords'

/* What belongs to The Peerless One alone. He brings it to every blade's trial, so it doesn't depend on the player's. */

export const PEERLESS = { accent: '#b096e6', gold: '#e6cc66' } as const
const RIM = 'rgba(235,231,223,.5)'

/** How far the upper wing reaches, by how far round it is from its upper side, and the directions between which it stands. */
const [FIRST, LAST] = [-1.2, -0.27]
const high = (k: number) => 436 + 112 * Math.sin(clamp(k / 0.4) * Math.PI * 0.5) - 250 * Math.max(0, k - 0.42) ** 1.05
/** Points along the far edge of the upper wing, from its joint. */
export const WING_EDGE: readonly (readonly [number, number])[] = Array.from({ length: 24 }, (_, i) => {
  const k = 0.1 + (i / 23) * 0.86
  const a = lerp(FIRST, LAST, k)
  return [Math.cos(a) * high(k) * 0.96, Math.sin(a) * high(k) * 0.96] as const
})

/** The size of one wing's picture, and where in it the wing is joined to the body. */
export const WING = { w: 460, h: 640, x: 14, y: 420 } as const

/**
 * The wings of one side, spread to the right: one very long above, and a small one below it that stands
 * by itself. Heavy black strokes with nothing between them, so that whatever is behind shows through: long slits from the shoulder on,
 * one great window near the far end, and a row of small ones along an edge that is torn.
 */
const wing = (ctx: Ctx) => {
  const rand = seeded(23)
  const on = (angle: number, r: number): [number, number] => [Math.cos(angle) * r, Math.sin(angle) * r]
  /** An outline as far from the shoulder as `long` says, with lobes of ink between its veins. */
  const sheet = (from: number, to: number, count: number, long: (k: number) => number, torn: number) => {
    const edge: [number, number][] = []
    for (let i = 0; i <= count; i++) {
      const k = clamp((i + (i && i < count ? (rand() - 0.5) * 0.7 : 0)) / count)
      // Some strokes ran on, and some stopped early
      const rough = 1 - torn * (i % 2 ? 0.35 + rand() * 0.75 : rand() * 0.35)
      edge.push(on(lerp(from, to, k), long(k) * rough))
    }
    const path = new Path2D()
    path.moveTo(0, 0)
    path.quadraticCurveTo(...on(from - 0.05, long(0) * 0.5), ...edge[0]!)
    // It runs out in rounded lobes, as anything wet
    for (const [i, [x, y]] of edge.entries()) {
      const [nextX, nextY] = edge[i + 1] ?? [x, y]
      path.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2)
    }
    path.quadraticCurveTo(...on(to - 0.07, long(1) * 0.55), 0, 0)
    path.closePath()
    return { path, edge }
  }
  /** Takes the ink away, down to whatever is behind, and leaves a fine wet edge. */
  const clear = (path: Path2D) => {
    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fill(path)
    ctx.restore()
    paint(ctx, path, undefined, RIM, 1.3)
  }
  /** Left open: from `near` to `far` along one direction, so wide, and fullest at `full` of its way. */
  const open = (angle: number, near: number, far: number, wide: number, full = 0.62) => {
    const long = far - near
    const [x, y] = on(angle, near)
    at(ctx, x, y, angle, 1, () => {
      const [a, b] = [long * full * 0.45, long * (full + (1 - full) * 0.72)]
      const cell = new Path2D(`M0 0 C${a} ${-wide * 0.42} ${long * full * 0.7} ${-wide * 0.62} ${long * full} ${-wide * 0.56} C${b} ${-wide * 0.5} ${long} ${-wide * 0.3} ${long} ${(rand() - 0.5) * wide * 0.2} C${long} ${wide * 0.34} ${b} ${wide * 0.52} ${long * full} ${wide * 0.52} C${long * full * 0.7} ${wide * 0.52} ${a} ${wide * 0.3} 0 0z`)
      clear(cell)
    })
  }
  /** A rounder one. */
  const window = (angle: number, middle: number, half: number, wide: number, lean = 0) => {
    const [x, y] = on(angle, middle)
    at(ctx, x, y, angle + lean, 1, () => {
      clear(new Path2D(`M${-half} ${wide * 0.12} C${-half * 0.8} ${-wide * 0.8} ${half * 0.35} ${-wide * 1.15} ${half * 0.9} ${-wide * 0.42} C${half * 1.2} ${wide * 0.2} ${half * 0.5} ${wide * 0.98} ${-half * 0.15} ${wide * 0.86} C${-half * 0.6} ${wide * 0.8} ${-half * 0.95} ${wide * 0.5} ${-half} ${wide * 0.12}z`))
      if (wide > 14) paint(ctx, new Path2D(`M${-half * 0.96} ${wide * 0.2} Q${-half * 0.5} ${wide * 0.62} ${-half * 0.1} ${wide * 0.62} M${half * 0.95} ${-wide * 0.2} L${half * 0.62} ${-wide * 0.3}`), undefined, INK, 2)
    })
  }
  const spill = (edge: readonly [number, number][], often: number) => {
    for (const [x, y] of edge)
      if (rand() < often) {
        // Heavy at its end, as it hangs
        const [long, fat] = [16 + rand() * 26, 2.4 + rand() * 2.6]
        paint(ctx, new Path2D(`M${x - 7} ${y - 8} C${x - 2} ${y} ${x - 1.4} ${y + long * 0.5} ${x - fat} ${y + long} a${fat} ${fat * 1.25} 0 1 0 ${fat * 2} 0 C${x + 1.4} ${y + long * 0.5} ${x + 2} ${y} ${x + 7} ${y - 8}z`), INK, RIM, 0.9)
      }
  }
  ctx.translate(WING.x, WING.y)

  // Below: short, broad, and cut nearly straight at its end
  const low = (k: number) => 214 + 44 * Math.sin(k * Math.PI * 0.9) - 30 * k
  const under = sheet(0.02, 1.0, 15, low, 0.12)
  paint(ctx, under.path, INK, RIM, 2)
  spill(under.edge, 0.4)
  for (let i = 0; i < 6; i++) {
    const k = (i + 0.5) / 6
    const [angle, r] = [lerp(0.08, 0.94, k), low(k)]
    open(angle, r * (0.32 + (i % 2) * 0.08), r * (0.7 - (i % 3) * 0.04), r * 0.062 + (i === 1 ? 3 : 0), 0.72)
    window(angle + 0.02, r * 0.83, r * (0.085 + (i % 2) * 0.02), 8 + (i % 3) * 2.4, 0.1)
  }

  // Above: twice as long, with nearly all of its weight along the upper side
  const over = sheet(FIRST, LAST, 30, high, 0.11)
  paint(ctx, over.path, INK, RIM, 2.2)
  spill(over.edge.slice(12), 0.42)
  const to = (k: number) => lerp(FIRST, LAST, k)
  // The great window, and what is left open around it
  window(to(0.31), high(0.31) * 0.735, 74, 37, 0.1)
  window(to(0.13), high(0.13) * 0.86, 34, 13, 0.1)
  window(to(0.49), high(0.49) * 0.79, 40, 15, 0.12)
  // Slits, long and thin, starting further and further out towards the upper side
  for (let i = 0; i < 10; i++) {
    const k = 0.35 + (i / 9) * 0.6
    const r = high(k)
    const near = 0.26 + (i % 2) * 0.13 + (i % 3) * 0.02
    open(to(k), r * near, r * (0.6 + (i % 3) * 0.05), r * 0.019 + (i % 3) * 1.7, 0.78)
  }
  for (let i = 0; i < 7; i++) {
    const k = 0.57 + (i / 6) * 0.38
    const r = high(k)
    window(to(k), r * (0.77 + (i % 2) * 0.025), r * (0.075 - (i % 3) * 0.012), 7 + (i % 2) * 2.4, 0.1)
  }
  // Small ones all along the torn edge
  for (let i = 0; i < 15; i++) {
    const k = 0.2 + (i / 14) * 0.76
    const r = high(k)
    window(to(k), r * (0.9 + (i % 2) * 0.012), 13 + ((i * 5) % 4) * 2, 5.4 + ((i * 7) % 3) * 1.5, (rand() - 0.5) * 0.7)
  }
  // Wet light on the heavy side
  for (let i = 0; i < 9; i++) {
    const [k, near] = [0.03 + rand() * 0.2, 0.2 + rand() * 0.45]
    const r = high(k)
    const [[x, y], [endX, endY]] = [on(to(k), r * near), on(to(k) + 0.012, r * (near + 0.1 + rand() * 0.14))]
    paint(ctx, new Path2D(`M${x} ${y} Q${(x + endX) / 2 + 5} ${(y + endY) / 2 + 3} ${endX} ${endY}`), undefined, 'rgba(176,150,230,.8)', 1.4 + rand() * 1.4)
  }

  // Threads of it shoot up between the wings, with drops torn off them
  for (let i = 0; i < 5; i++) {
    const [angle, long] = [-1.52 + i * 0.07, 220 + rand() * 170]
    const bend = (rand() - 0.5) * 26
    const spot = (k: number): [number, number] => { const [x, y] = on(angle, long * k); return [x + Math.sin(k * 3) * bend * 0.4, y] }
    const thread = ribbon(Array.from({ length: 14 }, (_, n) => spot(n / 13)), (k) => 3.4 * (1 - k) ** 1.5 + 0.5 + (Math.abs(k - 0.6) < 0.05 ? 1.6 : 0))
    paint(ctx, thread, INK, RIM, 0.7)
    for (let n = 0; n < 4; n++) {
      const [x, y] = spot(0.5 + rand() * 0.55)
      const size = 1.4 + rand() * 3.6
      paint(ctx, new Path2D(`M${x + 4 + rand() * 16} ${y} q${size} ${size * 0.4} ${size * 0.3} ${size * 2.4} q${-size * 1.5} ${-size * 0.6} ${-size * 0.3} ${-size * 2.4}z`), INK, RIM, 0.6)
    }
  }
  // Heavy ink where it all grows from
  paint(ctx, blob([[-10, -26], [30, -58], [52, -26], [46, 14], [16, 36], [-10, 20]]), INK)
}

const body = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-7 -66 C-24 -110 -46 -128 -66 -132 M7 -66 C24 -112 48 -130 68 -130'), undefined, RIM, 6)
  paint(ctx, new Path2D('M-7 -66 C-24 -110 -46 -128 -66 -132 M7 -66 C24 -112 48 -130 68 -130'), undefined, INK, 3.6)
  paint(ctx, new Path2D('M0 -80 C12 -76 14 -58 10 -46 C20 -30 18 -6 10 6 C12 36 8 78 0 112 C-8 78 -12 36 -10 6 C-18 -6 -20 -30 -10 -46 C-14 -58 -12 -76 0 -80z'), INK, RIM, 2)
  paint(ctx, new Path2D('M-9 14 q9 6 18 0 M-9 32 q9 6 18 0 M-8 50 q8 5 16 0 M-6 68 q6 4 12 0'), undefined, 'rgba(176,150,230,.7)', 1.8)
}

/** His blade, pointing right from the middle. */
const drawn = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-44 0 C0 -1 60 -4 90 -9'), undefined, 'rgba(176,150,230,.4)', 11)
  at(ctx, -52, 0, 0, 1.55, () => {
    // The same black one as Thornswarm at its last
    drawSword(ctx, 'magatsumi', 3)
  })
}
const sheathed = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-46 -5 C0 -7 60 -9 96 -14 L98 -6 C60 0 0 5 -46 5z'), '#131118', 'rgba(201,184,240,.5)', 1.4)
  paint(ctx, new Path2D('M-20 -6.4 l1 11 M8 -7 l1 11 M62 -10 l1 10'), undefined, PEERLESS.gold, 2.2)
  paint(ctx, new Path2D('M-10 4 C-16 18 -4 24 -12 38 M-6 4 C-6 16 4 22 0 34'), undefined, PEERLESS.accent, 2.4)
  at(ctx, -52, 0, 0, 1.55, () => hilt(ctx))
}
/** The same hoop of beads as Magatsumi's own. */
const hilt = (ctx: Ctx) => {
  paintGrip(ctx, { cord: INK, wrap: PEERLESS.accent, metal: PEERLESS.gold }, 22)
  paint(ctx, new Path2D('M3.4 -7 h3 v14 h-3z'), PEERLESS.gold, INK, 0.9)
  paint(ctx, new Path2D('M3.4 -3.6 h3 M3.4 0 h3 M3.4 3.6 h3'), undefined, INK, 0.7)
}

/** Long and thin, with two pairs of clear wings swept back. Faces right. */
const needle = (beat: number, { wings, body: skin, rim }: { wings: string; body: string; rim: string } = { wings: 'rgba(201,184,240,.62)', body: INK, rim: PEERLESS.accent }) => (ctx: Ctx) => {
  for (const s of [-1, 1])
    for (const [a, long] of [[0.5, 62], [0.86, 50]] as const)
      at(ctx, 10, 0, Math.PI + s * (a + beat), 1, () => paint(ctx, new Path2D(`M0 -3 C${long * 0.4} -11 ${long * 0.9} -8 ${long} 0 C${long * 0.8} 7 ${long * 0.3} 5 0 3z`), wings, RIM, 1.2))
  paint(ctx, new Path2D('M62 0 L26 -7 C10 -9 0 -5 -6 -3 L-78 -1.4 L-78 1.4 L-6 3 C0 5 10 9 26 7z'), skin, rim, 2.4)
  paint(ctx, new Path2D('M62 0 L30 -3.4 L30 3.4z'), PAPER)
}
const REDS = { wings: 'rgba(226,58,50,.78)', body: '#5a0d12', rim: '#ff8f80' } as const
/** A cut that skims along flat, between the knees and the shoulders. Bulges right. */
const shear = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-96 -16 C-30 -26 50 -22 104 2 C46 22 -34 26 -100 17 C-58 10 -34 6 -24 1 C-36 -5 -60 -11 -96 -16z'), INK, PEERLESS.accent, 3.4)
  paint(ctx, new Path2D('M-62 -13 C-8 -20 58 -14 100 2 C58 15 -10 20 -66 14 C-14 10 14 5 20 1 C10 -5 -20 -10 -62 -13z'), PAPER)
  paint(ctx, new Path2D('M-120 -5 H-60 M-132 3 H-72 M-112 11 H-78'), undefined, INK, 2.4)
}
/** A curved thorn, thrown point first. */
const barb = (ctx: Ctx) => {
  paint(ctx, new Path2D('M38 0 C16 -13 -14 -17 -36 -8 C-24 -4 -20 4 -30 12 C-10 14 16 11 38 0z'), INK, PEERLESS.accent, 3)
  paint(ctx, new Path2D('M30 -1 C10 -8 -8 -9 -22 -5'), undefined, PAPER, 1.8)
}
/** Thorns shooting up out of the ground, bent like something that grew. */
const bramble = (ctx: Ctx) => {
  for (const [x, tall, lean] of [[-32, 98, -16], [30, 114, 18], [0, 152, -6]] as const) {
    const on = (k: number): [number, number] => [x + lean * k * k + Math.sin(k * 5 + x) * 5 * (1 - k), 82 - tall * k]
    const stem = ribbon(Array.from({ length: 12 }, (_, i) => on(i / 11)), (k) => 11 * (1 - k) ** 0.8 * Math.min(1, 0.25 + k * 5) + 0.4)
    const hooks = [0.3, 0.48, 0.66].map((k, i) => place(new Path2D('M0 5 C5 3 10 -2 13 -10 C12 0 8 7 0 9z'), ...on(k), 0, i % 2 ? -1 : 1, 1))
    fuse(ctx, [stem, ...hooks], INK, PEERLESS.accent, 1.5)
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
    'px-redwing': sprite(160, needle(0, REDS)),
    'px-redwing2': sprite(160, needle(0.16, REDS)),
    'px-shear': sprite(280, shear, 1.5),
    'px-barb': sprite(90, barb),
    'px-bramble': sprite(170, bramble),
    'px-crescent': sprite(250, crescent, 1.5),
    'px-garden': canvasOf(440, 110, (ctx) => at(ctx, 220, 66, 0, 1, () => garden(ctx))),
    'px-flit': sprite(68, flit),
    'px-drop': sprite(44, (ctx) => paint(ctx, new Path2D('M16 0 C13 -8 4 -11 -4 -9 C-10 -8 -13 -4 -19 -1 C-13 4 -11 9 -3 10 C6 11 14 7 16 0z'), INK, 'rgba(176,150,230,.45)', 1.4)),
    'px-segment': segments[2]!,
    'px-head': segments.at(-1)!,
  }
}
export const peerlessDetail = (key: string) => (['px-wing', 'px-body', 'px-crescent', 'px-shear'].includes(key) ? 1.5 : 2)
