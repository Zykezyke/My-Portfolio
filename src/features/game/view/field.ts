import { at, paint, ribbon, seeded, TAU, type Ctx } from '../../../powers/kit'
import type { Mood } from '../rules/levels'

/* The garden The Peerless One keeps: soft hills in mist, an old weeping tree and stone lanterns. It has
   colors of its own, the same for every blade, and no ink lines, so that nothing in it asks to be looked at. */

const WIDE = 1024

interface Tones {
  sky: string
  horizon: string
  ground: string
  far: string
  near: string
  moon: number
}
/** Before he comes, and once he has. */
const quiet: Tones = { sky: '#2c4a54', horizon: '#d3b9a8', ground: '#33493d', far: '#6d8482', near: '#445c58', moon: 0xf3e6d2 }
const emptied: Tones = { sky: '#151523', horizon: '#4b3f61', ground: '#25242d', far: '#2d2b40', near: '#201f2d', moon: 0xd9cdf0 }
export const fieldTones = (mood: Mood) => (mood === 'night' ? emptied : quiet)

const lap = (ctx: Ctx, x: number, draw: () => void) => {
  for (const by of [-WIDE, 0, WIDE]) at(ctx, x + by, 512, 0, 1, draw)
}
const round = (x: number, y: number, r: number, ry = r) => {
  const path = new Path2D()
  path.ellipse(x, y, r, ry, 0, 0, TAU)
  return path
}

/** `mist` is what the foot of everything fades into. */
export const drawField = (ctx: Ctx, near: boolean, fill: string, mist: string) => {
  const hill = (x: number, wide: number, tall: number) =>
    lap(ctx, x, () => {
      const shade = ctx.createLinearGradient(0, -tall, 0, 0)
      shade.addColorStop(0, fill)
      shade.addColorStop(1, mist)
      ctx.fillStyle = shade
      ctx.fill(new Path2D(`M${-wide} 10 C${-wide * 0.55} ${-tall * 0.1} ${-wide * 0.4} ${-tall} 0 ${-tall} C${wide * 0.4} ${-tall} ${wide * 0.55} ${-tall * 0.1} ${wide} 10z`))
    })
  if (!near) {
    hill(180, 420, 150)
    hill(760, 470, 196)
    hill(480, 380, 104)
    return
  }
  hill(300, 460, 58)
  hill(820, 420, 46)
  const rand = seeded(12)
  // The tree leans over the garden, and its branches hang
  lap(ctx, 700, () => {
    paint(ctx, ribbon([[-4, 8], [2, -50], [-10, -104], [10, -156], [2, -206]], (k) => 15 - k * 9), fill)
    paint(ctx, ribbon([[-6, -112], [-40, -156], [-92, -186]], (k) => 7 - k * 5), fill)
    paint(ctx, ribbon([[8, -146], [48, -184], [98, -196]], (k) => 6 - k * 4), fill)
    for (const [x, y, r] of [[-112, -184, 30], [-82, -206, 38], [-44, -226, 42], [4, -240, 48], [50, -228, 42], [88, -210, 38], [118, -188, 28]] as const) paint(ctx, round(x, y, r, r * 0.62), fill)
    for (let i = 0; i < 34; i++) {
      const x = -138 + i * 8.2 + rand() * 4
      const top = -182 - 44 * Math.cos((x / 146) * 1.4)
      // Longest at the edges, so the trunk can be seen
      const long = 30 + rand() * 46 + 62 * Math.abs(x / 140) ** 1.6
      const sway = 5 * Math.sin(i * 1.7)
      paint(ctx, ribbon([[x, top], [x + sway, top + long * 0.35], [x + sway * 0.2, top + long * 0.7], [x + sway * 0.8, top + long]], (k) => 4.6 - k * 2.6), fill)
      paint(ctx, round(x + sway * 0.8, top + long, 2.3, 4), fill)
    }
  })
  // Two stone lanterns, unlit
  for (const [x, size] of [[210, 0.9], [440, 0.62]] as const)
    lap(ctx, x, () =>
      at(ctx, 0, 0, 0, size, () => {
        paint(ctx, new Path2D('M-20 8 L-15 -6 H15 L20 8z M-7 -4 V-56 H7 V-4z M-21 -54 H21 L15 -64 H-15z M-14 -62 V-84 H14 V-62z M-32 -82 C-14 -88 -8 -98 0 -108 C8 -98 14 -88 32 -82z'), fill)
        paint(ctx, new Path2D('M-6 -79 h12 v12 h-12z'), mist)
      }),
    )
  // Shrubs clipped round
  for (const [x, r] of [[110, 34], [160, 24], [530, 30], [930, 40], [985, 26]] as const) lap(ctx, x, () => paint(ctx, round(0, 4, r * 1.3, r), fill))
}

/** The moon, without the brushwork that the sun has elsewhere, in a soft ring of its own light. */
export const drawMoon = (ctx: Ctx) => {
  const light = ctx.createRadialGradient(210, 210, 90, 210, 210, 210)
  light.addColorStop(0, 'rgba(255,255,255,.34)')
  light.addColorStop(0.35, 'rgba(255,255,255,.12)')
  light.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, 420, 420)
  paint(ctx, round(210, 210, 104), 'rgba(255,255,255,.72)')
}
