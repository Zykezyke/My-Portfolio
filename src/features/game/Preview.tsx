import { useEffect, useRef } from 'react'
import type { Blade } from '../../content/sections'
import { mod } from '../../powers/kit'
import type { Motion } from '../../powers/motion'
import { drawBackdrop, drawSun, LAYER } from './view/art'
import { drawFigure } from './view/figure'
import { playerLook } from './view/looks'
import { playerStrips } from './view/poses'

/** The fighter with the chosen blade, standing in the game's own scenery. It swings when the blade changes. */
export function Preview({ blade, motion }: { blade: Blade; motion: Motion }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const { sky, ground, line, far, near } = drawBackdrop(blade, 0)
    const sun = drawSun(blade)
    const look = playerLook(blade)
    const still = motion === 'none'
    // The scenery only changes with the size, so it is drawn once and reused
    let scenery: HTMLCanvasElement | null = null

    const layout = () => {
      const { clientWidth: w, clientHeight: h } = canvas
      const wide = w >= 900
      return { w, h, x: wide ? w * 0.73 : w * 0.62, floor: h * (wide ? 0.72 : 0.86), size: wide ? Math.min(h / 250, w / 420) : h / 190 }
    }
    const backdrop = () => {
      const { w, h, x, floor } = layout()
      const k = canvas.width / Math.max(1, w)
      const paper = document.createElement('canvas')
      paper.width = canvas.width
      paper.height = canvas.height
      const c = paper.getContext('2d')!
      c.scale(k, k)
      c.fillStyle = sky
      c.fillRect(0, 0, w, h)
      const disc = Math.min(h * 0.95, w * 0.62)
      c.drawImage(sun, x - disc * 0.42, floor - disc * 0.93, disc, disc)
      for (const [layer, shift] of [[far, 200], [near, 380]] as const) {
        const tall = Math.max(LAYER.h, floor + 20)
        const long = (LAYER.w * tall) / LAYER.h
        for (let at = -mod(shift, long); at < w; at += long) c.drawImage(layer, at, floor - tall, long, tall)
      }
      c.fillStyle = ground
      c.fillRect(0, floor, w, h - floor)
      c.fillStyle = line
      c.fillRect(0, floor, w, 2)
      return paper
    }

    const began = performance.now()
    const swing = [...playerStrips.cut1, ...playerStrips.cut2, ...playerStrips.cut3]
    let shown = ''
    const draw = (now: number) => {
      const t = Math.max(0, now - began) / 1000
      // Drawn on twos and threes, like hand animation, which also keeps it cheap
      const at = Math.floor(t * 14)
      const pose = still ? playerStrips.idle[0]! : at < swing.length ? swing[at]! : playerStrips.idle[Math.floor(t * 5) % playerStrips.idle.length]!
      const key = still ? 'still' : at < swing.length ? `s${at}` : `i${Math.floor(t * 5)}`
      if (key === shown || !canvas.width) return
      shown = key
      scenery ??= backdrop()
      const { w, x, floor, size } = layout()
      const k = canvas.width / Math.max(1, w)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.drawImage(scenery, 0, 0)
      ctx.setTransform(-k * size, 0, 0, k * size, x * k, (floor + 3) * k)
      drawFigure(ctx, look, pose)
    }

    let frame = 0
    const loop = (now: number) => {
      draw(now)
      frame = requestAnimationFrame(loop)
    }
    const fit = () => {
      const k = Math.min(window.devicePixelRatio || 1, motion === 'full' ? 2 : 1.25)
      canvas.width = Math.round(canvas.clientWidth * k)
      canvas.height = Math.round(canvas.clientHeight * k)
      scenery = null
      shown = ''
      draw(performance.now())
    }
    const watcher = new ResizeObserver(fit)
    watcher.observe(canvas)
    if (!still) frame = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(frame)
      watcher.disconnect()
    }
  }, [blade, motion])

  return <canvas ref={ref} className="trial-preview" aria-hidden="true" />
}
