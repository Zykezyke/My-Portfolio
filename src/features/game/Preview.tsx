import { useCallback, useEffect, useRef, useState } from 'react'
import type { Blade } from '../../content/sections'
import { mod } from '../../powers/kit'
import type { Motion } from '../../powers/motion'
import { Transition } from './Transition'
import { drawBackdrop, drawSun, LAYER } from './view/art'
import { drawFigure } from './view/figure'
import { playerLook } from './view/looks'
import { flourish } from './view/moves'
import { stand } from './view/poses'

/** The chosen blade's fighter and scenery. Picking another blade plays that blade's own opening in between. */
export function Preview({ blade, motion, arriving }: { blade: Blade; motion: Motion; arriving: boolean }) {
  const [shown, setShown] = useState({ blade, wait: 0 })
  const swap = useCallback((next: Blade, wait: number) => setShown({ blade: next, wait }), [])
  return (
    <>
      <Fighter {...shown} motion={motion} held={arriving} />
      <Transition blade={blade} motion={motion} onCovered={swap} />
    </>
  )
}

/** Stands in the game's own scenery, and swings `wait` seconds after the blade changes, or once it is no longer `held`. */
function Fighter({ blade, wait, motion, held }: { blade: Blade; wait: number; motion: Motion; held: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const holding = useRef(held)
  useEffect(() => {
    holding.current = held
  }, [held])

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
      return { w, h, x: wide ? w * 0.73 : w * 0.62, floor: h * (wide ? 0.66 : 0.86), size: wide ? Math.min(h / 250, w / 420) : h / 190 }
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

    let began = performance.now() + wait * 1000
    let shown = ''
    const draw = (now: number) => {
      if (holding.current) began = now
      const t = Math.max(0, now - began) / 1000
      // Every frame while it swings, then half as many, since breathing is slow
      const key = still ? 'still' : t === 0 ? 'ready' : t < 2 ? String(now) : `i${Math.floor(t * 30)}`
      if (key === shown || !canvas.width) return
      shown = key
      scenery ??= backdrop()
      const { w, x, floor, size } = layout()
      const k = canvas.width / Math.max(1, w)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.drawImage(scenery, 0, 0)
      ctx.setTransform(-k * size, 0, 0, k * size, x * k, (floor + 3) * k)
      drawFigure(ctx, look, still ? stand : flourish(t * 60))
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
  }, [blade, wait, motion])

  return <canvas ref={ref} className="trial-preview" aria-hidden="true" />
}
