import { at, paint, seeded, type Ctx } from '../../../powers/kit'
import type { Mood } from '../rules/levels'

/* Four of the places behind the fights, and the strip of things that stand on the ground in each of
   them. The other places are in art.ts. All are drawn once and repeat sideways every WIDE. */

const WIDE = 1024
type Draw = (ctx: Ctx, near: boolean, fill: string, line: string) => void

const lap = (ctx: Ctx, x: number, draw: () => void, floor = 512) => {
  for (const by of [-WIDE, 0, WIDE]) at(ctx, x + by, floor, 0, 1, draw)
}

/** A town on the water: houses on stilts, a round bridge and strings of lanterns. */
export const harbor: Draw = (ctx, near, fill, line) => {
  const rand = seeded(near ? 52 : 61)
  if (near) {
    lap(ctx, 330, () => {
      paint(ctx, new Path2D('M-250 10 C-170 -128 170 -128 250 10 L214 10 C140 -84 -140 -84 -214 10z'), fill, line, 1.8)
      const rail = new Path2D('M-228 -40 C-150 -166 150 -166 228 -40')
      for (let i = -4; i <= 4; i++) rail.addPath(new Path2D(`M${i * 46} ${-94 + i * i * 4.6} v-40`))
      paint(ctx, rail, undefined, line, 3)
    })
    for (const x of [40, 640, 900])
      lap(ctx, x, () => {
        paint(ctx, new Path2D('M-4 10 V-250 h8 V10z'), fill, line, 1.4)
        paint(ctx, new Path2D('M-46 -232 H46 M-36 -232 v18 M36 -232 v18'), undefined, line, 3)
        for (const way of [-36, 36]) paint(ctx, new Path2D(`M${way - 13} -212 q13 -8 26 0 q6 20 0 40 q-13 8 -26 0 q-6 -20 0 -40z`), line, fill, 1.4)
      })
    return
  }
  for (let i = 0; i < 6; i++) {
    const [wide, tall] = [80 + rand() * 40, 120 + rand() * 100]
    lap(ctx, ((i + rand() * 0.4) / 6) * WIDE, () => {
      paint(ctx, new Path2D(`M${-wide * 0.5} -40 V${-tall} H${wide * 0.5} V-40z M${-wide * 0.42} 10 V-40 h6 V10z M${wide * 0.36} 10 V-40 h6 V10z`), fill, line, 1.3)
      paint(ctx, new Path2D(`M${-wide * 0.8} ${-tall + 4} L${-wide * 0.3} ${-tall - 46} H${wide * 0.3} L${wide * 0.8} ${-tall + 4}z`), fill, line, 1.6)
      paint(ctx, new Path2D(`M${-wide * 0.26} ${-tall + 34} h22 v26 h-22z M${wide * 0.06} ${-tall + 34} h22 v26 h-22z`), line)
    })
  }
  for (const x of [170, 680])
    lap(ctx, x, () => {
      paint(ctx, new Path2D('M0 -330 Q170 -250 340 -330'), undefined, line, 1.6)
      for (let i = 1; i < 6; i++) paint(ctx, new Path2D(`M${i * 57 - 9} ${-326 + 36 * (1 - ((i - 3) / 3) ** 2)} h18 v24 h-18z`), line)
    })
}

/** A gorge with falling water between hanging rock. */
export const gorge: Draw = (ctx, near, fill, line) => {
  const rand = seeded(near ? 73 : 88)
  const count = near ? 4 : 3
  for (let i = 0; i < count; i++) {
    const [x, wide, tall] = [((i + rand() * 0.4) / count) * WIDE, near ? 80 + rand() * 60 : 120 + rand() * 40, near ? 90 + rand() * 90 : 330 + rand() * 80]
    const [a, b] = [rand(), rand()]
    lap(ctx, x, () => {
      paint(ctx, new Path2D(`M${-wide} 10 L${-wide * 0.8} ${-tall * 0.5} L${-wide * 0.5} ${-tall * 0.62} L${-wide * 0.34} ${-tall} L${wide * 0.3} ${-tall * 0.94} L${wide * 0.52} ${-tall * 0.55} L${wide * 0.86} ${-tall * 0.4} L${wide} 10z`), fill, line, 1.8)
      paint(ctx, new Path2D(`M${-wide * 0.34} ${-tall} L${-wide * 0.2} ${-tall * 0.5} L${-wide * 0.36} ${-tall * 0.2} M${wide * 0.1} ${-tall * 0.95} L${wide * 0.2} ${-tall * 0.4}`), undefined, line, 1.5)
    })
    // Hanging from above
    if (near) lap(ctx, x + 130, () => paint(ctx, new Path2D(`M-60 -530 L-34 ${-430 + a * 40} L-16 -470 L6 ${-380 + b * 30} L26 -476 L54 -530z`), fill, line, 1.6))
    else
      lap(ctx, x + 170, () => {
        paint(ctx, new Path2D('M-34 -530 C-30 -300 -40 -120 -46 10 H46 C40 -120 30 -300 34 -530z'), line)
        const threads = new Path2D()
        for (let s = -3; s <= 3; s++) threads.addPath(new Path2D(`M${s * 9} -520 C${s * 9} -300 ${s * 11} -120 ${s * 12} 0`))
        paint(ctx, threads, undefined, fill, 2.4)
      })
  }
}

/** Pines under snow. */
export const pines: Draw = (ctx, near, fill, line) => {
  const rand = seeded(near ? 95 : 104)
  const count = near ? 5 : 10
  for (let i = 0; i < count; i++) {
    const [tall, lean] = [near ? 260 + rand() * 130 : 190 + rand() * 110, (rand() - 0.5) * 14]
    lap(ctx, ((i + rand() * 0.6) / count) * WIDE, () => {
      paint(ctx, new Path2D(`M-6 10 L${lean - 3} ${-tall} h6 L7 10z`), fill, line, 1.2)
      for (let t = 0; t < 5; t++) {
        const [y, w] = [-tall * (0.28 + t * 0.155), tall * 0.3 * (1 - t * 0.17)]
        const x = (lean * -y) / tall
        paint(ctx, new Path2D(`M${x} ${y - tall * 0.2} C${x + w * 0.3} ${y - tall * 0.1} ${x + w * 0.7} ${y - 6} ${x + w} ${y + 8} C${x + w * 0.4} ${y + 2} ${x - w * 0.4} ${y + 2} ${x - w} ${y + 8} C${x - w * 0.7} ${y - 6} ${x - w * 0.3} ${y - tall * 0.1} ${x} ${y - tall * 0.2}z`), fill, line, 1.4)
        // Snow lies on every bough
        paint(ctx, new Path2D(`M${x - w * 0.8} ${y - 1} C${x - w * 0.4} ${y - tall * 0.075} ${x - w * 0.2} ${y - tall * 0.12} ${x} ${y - tall * 0.18} C${x + w * 0.05} ${y - tall * 0.1} ${x - w * 0.3} ${y - tall * 0.03} ${x - w * 0.8} ${y - 1}z`), line)
      }
    })
  }
}

/** An old battlefield: broken towers, torn banners, leaning spears and a fallen stone guardian. */
export const ruins: Draw = (ctx, near, fill, line) => {
  const rand = seeded(near ? 119 : 126)
  if (!near) {
    for (let i = 0; i < 4; i++) {
      const [tall, tilt] = [200 + rand() * 90, (rand() - 0.5) * 0.12]
      lap(ctx, ((i + rand() * 0.4) / 4) * WIDE, () =>
        at(ctx, 0, 0, tilt, 1, () => {
          for (let f = 0; f < 3; f++) {
            const [y, step] = [-f * tall * 0.3, tall * 0.3]
            // The top one has lost half its roof
            const [inner, outer] = f === 2 ? [10, 44] : [52, 96]
            paint(ctx, new Path2D(`M${-60 + f * 8} ${y} V${y - step * 0.8} H${60 - f * 8} V${y}z M${-96 + f * 12} ${y - step * 0.78} L${-52 + f * 8} ${y - step} H${inner - f * 4} L${outer - f * 6} ${y - step * 0.78}z`), fill, line, 1.5)
          }
        }),
      )
    }
    return
  }
  for (let i = 0; i < 8; i++) {
    const [tall, tilt, flag] = [150 + rand() * 130, (rand() - 0.5) * 0.7, rand() < 0.5]
    lap(ctx, ((i + rand() * 0.6) / 8) * WIDE, () =>
      at(ctx, 0, 6, tilt, 1, () => {
        paint(ctx, new Path2D(`M-2.4 0 V${-tall} h4.8 V0z`), fill, line, 1.3)
        if (flag) paint(ctx, new Path2D(`M3 ${-tall + 6} h44 l-6 34 l8 28 l-14 -8 l-6 30 l-12 -20 l-14 12z`), fill, line, 1.6)
        else paint(ctx, new Path2D(`M0 ${-tall - 34} l7 26 l-7 10 l-7 -10z`), line)
      }),
    )
  }
  lap(ctx, 520, () => {
    paint(ctx, new Path2D('M-90 10 C-96 -60 -70 -96 -60 -130 C-54 -160 -30 -176 -8 -170 L6 -142 L30 -150 C44 -120 40 -100 60 -84 C86 -56 92 -30 90 10z'), fill, line, 2)
    paint(ctx, new Path2D('M-44 -132 q14 -10 26 0 M-34 -104 q20 12 40 -2 M-70 -40 q40 -26 84 -4 M-10 -170 L-2 -120 L-14 -90'), undefined, line, 2)
  })
}

export const PROPS = { w: WIDE, h: 120 } as const

/** What stands on the ground, by place. Small and dark, so nobody takes it for an enemy. */
export const drawProps = (ctx: Ctx, scene: number, fill: string, line: string) => {
  const rand = seeded(200 + scene)
  const put = (count: number, draw: (i: number, k: number) => void) => {
    for (let i = 0; i < count; i++) {
      const k = rand()
      lap(ctx, ((i + rand() * 0.8) / count) * WIDE, () => draw(i, k), PROPS.h - 4)
    }
  }
  const tuft = (_: number, k: number) => paint(ctx, new Path2D(`M-10 4 q-3 ${-12 - k * 12} -9 ${-18 - k * 14} q11 4 13 16 q0 -18 5 ${-26 - k * 12} q5 12 3 26 q6 -12 14 -16 q-7 12 -8 22z`), fill, line, 1.2)
  const rock = (_: number, k: number) => paint(ctx, new Path2D(`M${-22 - k * 14} 6 L-16 ${-14 - k * 14} L4 ${-20 - k * 18} L20 -10 L${26 + k * 12} 6z M-16 ${-14 - k * 14} L-2 -6 L4 ${-20 - k * 18}`), fill, line, 1.5)
  switch (scene) {
    case 0:
      put(9, tuft)
      put(4, (_, k) => paint(ctx, new Path2D(`M-8 6 C-8 -20 -3 ${-40 - k * 30} 2 ${-52 - k * 34} C6 -30 9 -14 9 6z M-7 -10 q8 5 15 0 M-5 -28 q6 4 11 0`), fill, line, 1.5))
      break
    case 1:
      put(5, (i) => paint(ctx, new Path2D(i % 2 ? 'M-26 6 V-34 h52 V6z M-26 -14 h52 M0 -34 V6' : 'M-16 6 C-24 -14 -20 -34 -12 -40 h24 C20 -34 24 -14 16 6z M-19 -14 h38'), fill, line, 1.6))
      break
    case 2:
      put(7, rock)
      put(5, tuft)
      break
    case 3:
      put(4, () => paint(ctx, new Path2D('M-7 6 V-44 h14 V6z M-20 -44 h40 l-4 -8 h-32z M-13 -52 v-20 h26 v20z M-26 -72 C-8 -78 -4 -88 0 -96 C4 -88 8 -78 26 -72z'), fill, line, 1.6))
      put(5, tuft)
      break
    case 5:
      put(4, (_, k) => paint(ctx, new Path2D(`M-7 6 V${-48 - k * 20} h14 V6z M-10 ${-48 - k * 20} h20 v-8 h-20z`), fill, line, 1.7))
      put(4, () => paint(ctx, new Path2D('M-20 6 C-26 -10 -24 -24 -18 -32 h36 C24 -24 26 -10 20 6z M-23 -8 h46 M-22 -22 h44'), fill, line, 1.5))
      break
    case 6:
      put(8, rock)
      put(4, (_, k) => paint(ctx, new Path2D(`M-16 6 L-4 ${-50 - k * 36} L4 ${-44 - k * 30} L15 6z`), fill, line, 1.5))
      break
    case 7:
      put(7, (_, k) => paint(ctx, new Path2D(`M${-60 - k * 30} 8 C-40 ${-14 - k * 10} -10 ${-24 - k * 12} 14 -18 C36 -14 50 -4 ${70 + k * 20} 8z`), line))
      put(4, rock)
      break
    case 8:
      put(5, (_, k) => at(ctx, 0, 0, (k - 0.5) * 0.9, 1, () => paint(ctx, new Path2D('M-2 6 V-58 h4 V6z M-10 -40 h20 v-4 h-20z'), line, fill, 1.2)))
      put(4, () => paint(ctx, new Path2D('M-26 6 C-24 -20 24 -20 26 6z M-34 6 h68 M0 -13 v-12 M-14 -22 q14 -12 28 0'), fill, line, 1.8))
      put(4, tuft)
      break
    default:
      put(8, tuft)
  }
}

/** The color each place brings along, by its number. */
export const tones = ['#4f7a5c', '#8a6246', '#5f7698', '#9a4d48', '#5f7a52', '#3d7f8c', '#5a4d8a', '#8ea6b8', '#8a7a58'] as const

interface Hour {
  /** What the sky turns to, and how much of it. */
  sky: string
  share: number
  /** Light along the horizon. */
  glow: string
  glows: number
  /** The sun or the moon: where it stands in the view, as shares of it from the middle. */
  sun: { x: number; y: number; size: number; alpha: number; tint: number }
}
export const hours: Record<Mood, Hour> = {
  day: { sky: '#1f3a45', share: 0.5, glow: '#c9a77a', glows: 0.34, sun: { x: 0.2, y: -0.12, size: 1, alpha: 1, tint: 0xffffff } },
  dusk: { sky: '#2e1a26', share: 0.55, glow: '#cf7650', glows: 0.42, sun: { x: -0.18, y: 0.04, size: 1.25, alpha: 1, tint: 0xffc9a0 } },
  mist: { sky: '#2a2f32', share: 0.6, glow: '#9aa9a8', glows: 0.42, sun: { x: 0.1, y: -0.1, size: 0.8, alpha: 0.4, tint: 0xdde6e6 } },
  night: { sky: '#0b0f1f', share: 0.7, glow: '#40558c', glows: 0.36, sun: { x: 0.26, y: -0.2, size: 0.5, alpha: 1, tint: 0xcfdcff } },
  rain: { sky: '#101a24', share: 0.65, glow: '#4a6b7d', glows: 0.34, sun: { x: 0.2, y: -0.12, size: 0.9, alpha: 0.25, tint: 0xa9c4d6 } },
}

/** What a ledge is made of there: its top, its side, and how it is held up. */
export const ledgeLook = (scene: number) => {
  if (scene === 1 || scene === 3) return { top: '#b0685a', side: '#5c3a38', held: 'posts' } as const
  if (scene === 2 || scene === 6 || scene === 8) return { top: '#a9abb3', side: '#4d4f5a', held: 'rock' } as const
  if (scene === 7) return { top: '#eaf2f6', side: '#5a6470', held: 'posts' } as const
  return { top: '#c79f6a', side: '#5a4636', held: 'posts' } as const
}
