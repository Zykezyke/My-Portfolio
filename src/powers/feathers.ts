import { clamp, INK, lerp, mod, paint, ribbon, seeded, shape, sprite, trim, type Ctx } from './kit'

/* Crow feathers, and how they burn: the same in the site's background and on Emberwing's back in the game. */

export const RIM = 'rgba(214,208,200,.55)'

/** A fire, from its darkest edge to its brightest heart. */
export type Heat = readonly [string, string, string, string]
export const FIRE: Heat = ['#8f1f12', '#d63d1e', '#f2782c', '#ffc35c']

/** One lick of flame standing on (x, y): it sways more towards its tip and never holds still. */
export const tongue = (x: number, y: number, tall: number, wide: number, t: number, seed: number, lean = 0) => {
  const reach = tall * (0.82 + 0.18 * Math.sin(t * 9 + seed * 1.9))
  const line = Array.from({ length: 10 }, (_, j) => {
    const k = j / 9
    return [x + (Math.sin(k * 4.4 - t * 8 + seed * 1.3) * wide * 0.75 + lean * tall) * k, y - reach * k] as const
  })
  return ribbon(line, (k) => wide * Math.sin(Math.min(1, k * 2 + 0.5) * Math.PI * 0.5) * (1 - k) ** 0.8)
}

/** The size the feather's sprites are made for. */
export const QUILL = 120
const slim = (image: HTMLCanvasElement) => trim(image, QUILL, -60, -22, 60, 18)
/** A single feather, its quill to the left and its tip to the right. */
export const quill = (fill: string = INK, line: string = RIM, detail = 2) =>
  slim(sprite(QUILL, (ctx) => {
    paint(ctx, shape('M-56 6 C-34 -14 6 -24 40 -14 L30 -10 L46 -10 C52 -6 56 -2 57 1 C44 12 12 16 -8 12 L-14 5 L-16 13 C-32 13 -46 10 -56 6z'), fill, line, 1.6)
    ctx.strokeStyle = line
    ctx.lineWidth = 1
    ctx.stroke(shape('M-59 7 C-30 2 20 -4 54 0 M-20 2 L-8 -12 M0 -1 L14 -15 M-6 0 L4 10 M20 -2 L30 8'))
  }, detail))

/** The same feather with more and more of it burnt off, from its tip down to the quill, the edge still glowing. */
export const burntQuills = (feather: HTMLCanvasElement, stages: number, [edge, , mid, bright]: Heat = FIRE, detail = 2) =>
  Array.from({ length: stages }, (_, stage) => {
    const at = lerp(62, -58, stage / stages)
    const rand = seeded(90)
    const line = Array.from({ length: 13 }, (_, i) => [at + (rand() - 0.5) * 13, -24 + i * 4] as const)
    return slim(sprite(QUILL, (ctx) => {
      ctx.drawImage(feather, -60, -60, QUILL, QUILL)
      const burnt = new Path2D()
      burnt.moveTo(70, -30)
      for (const point of line) burnt.lineTo(...point)
      burnt.lineTo(70, 30)
      ctx.globalCompositeOperation = 'source-atop'
      for (const [width, color] of [[26, edge], [15, mid], [7, bright]] as const) paint(ctx, burnt, undefined, color, width)
      ctx.globalCompositeOperation = 'destination-out'
      paint(ctx, burnt, '#000')
    }, detail))
  })

/** How far along a feather the fire has eaten, from its middle, for one of size `QUILL`. */
export const burntTo = (burnt: number) => lerp(58, -56, burnt)
/** How strongly it burns: it takes hold, and dies down again at the end. */
export const blazes = (burnt: number) => clamp(burnt * 8) * clamp((1 - burnt) * 6)

/** The flames that stand on the burning edge of a feather `turn`ed so far, and flattened by `squash`. */
export const licks = (ctx: Ctx, x: number, y: number, unit: number, turn: number, squash: number, strength: number, t: number, seed: number, heat: Heat = FIRE) => {
  for (const [layer, color] of heat.slice(1).entries())
    for (let i = -1; i <= 1; i++) {
      const spread = i * 8 * unit
      paint(ctx, tongue(x - Math.sin(turn) * spread, y + Math.cos(turn) * spread * squash + 4 * unit, (i ? 25 : 40) * unit * strength * (1 - layer * 0.26), 7.5 * unit * strength * (1 - layer * 0.24), t, seed * 3 + i), color)
    }
}
/** Sparks that drift up from it: where the `i`th of five is, how large, and how much of it is left. */
export const sparkOf = (i: number, t: number, seed: number) => {
  const life = mod(t * 0.55 + i / 5 + seed * 0.13, 1)
  return { x: Math.sin(life * 6 + i * 2 + seed) * 14, y: -life * 92, r: 2.6 * (1 - life * 0.5), left: 1 - life }
}
