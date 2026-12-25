import type { Blade } from '../../../content/sections'
import { clamp, lerp, mod, type Ctx } from '../../../powers/kit'
import { canvasOf, drawBackdrop, drawSun, LAYER } from './art'

/* The scenery behind the start page: a sun, two rows of bamboo and the ground. The opening walks up to it. */

/** Where things stand in a picture of this size. */
export const layoutOf = (w: number, h: number) => {
  const wide = w >= 900
  return { x: wide ? w * 0.73 : w * 0.62, floor: h * (wide ? 0.66 : 0.86), size: wide ? Math.min(h / 250, w / 420) : h / 190 }
}

/** The same bamboo with its tops lost in mist, for when they can be seen from afar. */
const misty = (layer: HTMLCanvasElement) =>
  canvasOf(LAYER.w, LAYER.h, (ctx) => {
    ctx.drawImage(layer, 0, 0, LAYER.w, LAYER.h)
    const mist = ctx.createLinearGradient(0, 0, 0, LAYER.h * 0.62)
    mist.addColorStop(0, '#000')
    mist.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = mist
    ctx.fillRect(0, 0, LAYER.w, LAYER.h)
  }, 1)

const createVista = (blade: Blade) => {
  const { sky, ground, line, far, near } = drawBackdrop(blade, 0, 'day')
  const rows = [{ layer: far, shift: 200, small: 0.5 }, { layer: near, shift: 380, small: 0.4 }]
  const sun = drawSun(blade)
  const mists: HTMLCanvasElement[] = []
  /** Draws one of the two misty rows ahead of time, for whoever wants to spread the work. */
  const mist = (i: number) => (mists[i] ??= misty(rows[i]!.layer))

  /**
   * Fills the canvas with it. `frame` is where the start page's picture lies in the canvas, and `near`
   * how close the visitor is, from 0 to 1. At 1 it is that picture, carried on past its edges.
   */
  const draw = (ctx: Ctx, w: number, h: number, frame = { x: 0, y: 0, w, h }, close = 1) => {
    const spot = layoutOf(frame.w, frame.h)
    const cx = w / 2
    const floor = floorAt(h, frame, close)
    // The sky fits the start page's picture, and its top row goes on above
    const [skyTop, skyTall] = [lerp(0, frame.y, close), lerp(h, frame.h, close)]
    ctx.drawImage(sky, 0, 0, sky.width, 1, 0, 0, w, skyTop + 1)
    ctx.drawImage(sky, 0, 0, sky.width, sky.height, 0, skyTop, w, skyTall)
    // Waits at the end of the road, and moves to its own place on the way in
    const full = Math.min(frame.h * 0.95, frame.w * 0.62)
    const disc = lerp(Math.min(w, h) * 0.5, full, close)
    const x = lerp(cx, frame.x + spot.x + full * 0.08, close)
    ctx.drawImage(sun, x - disc / 2, floor - disc * lerp(0.8, 0.93, close), disc, disc)
    for (const [i, { layer, shift, small }] of rows.entries()) {
      const scale = lerp(small, 1, close)
      const tall = Math.max(LAYER.h, spot.floor + 20) * scale
      const long = (LAYER.w * tall) / LAYER.h
      const from = cx + (frame.x - cx) * scale - (mod(shift, long / scale) * scale)
      const row = (image: HTMLCanvasElement) => {
        for (let at = from - Math.ceil(from / long) * long; at < w; at += long) ctx.drawImage(image, at, floor - tall, long, tall)
      }
      if (close < 1) row(mist(i))
      const clear = clamp((close - 0.55) / 0.45)
      if (clear > 0) {
        ctx.globalAlpha = clear
        row(layer)
        // Where the stalks run out, they go on upwards as their own reflection
        if (floor > tall) {
          ctx.save()
          ctx.translate(0, (floor - tall) * 2)
          ctx.scale(1, -1)
          row(layer)
          ctx.restore()
        }
        ctx.globalAlpha = 1
      }
    }
    ctx.fillStyle = ground
    ctx.fillRect(0, floor, w, h - floor)
    ctx.fillStyle = line
    ctx.fillRect(0, floor, w, 2)
  }
  return { ground, draw, mist }
}

/** Where the ground begins, from the horizon far off to its place on the start page. */
export const floorAt = (h: number, frame: { y: number; w: number; h: number }, close: number) => lerp(h * 0.6, frame.y + layoutOf(frame.w, frame.h).floor, close)

const vistas = new Map<Blade, ReturnType<typeof createVista>>()
/** Drawn once for each blade, and shared by the start page and its opening. */
export const vistaOf = (blade: Blade) => {
  const vista = vistas.get(blade) ?? createVista(blade)
  vistas.set(blade, vista)
  return vista
}
