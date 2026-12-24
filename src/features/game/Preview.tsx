import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { Blade } from '../../content/sections'
import type { Motion } from '../../powers/motion'
import { Transition } from './Transition'
import { drawFigure } from './view/figure'
import { playerLook } from './view/looks'
import { flourish } from './view/moves'
import { stand } from './view/poses'
import { layoutOf, vistaOf } from './view/vista'

/** The chosen blade's fighter and scenery. Picking another blade plays that blade's own opening in between. */
export function Preview({ blade, motion, arriving }: { blade: Blade; motion: Motion; arriving: boolean }) {
  const [shown, setShown] = useState({ blade, wait: 0 })
  const scenery = useRef<HTMLCanvasElement>(null)
  const swap = useCallback((next: Blade, wait: number) => setShown({ blade: next, wait }), [])
  return (
    <>
      <Fighter {...shown} canvasRef={scenery} motion={motion} held={arriving} />
      <Transition blade={blade} motion={motion} behind={scenery} held={arriving} onCovered={swap} />
    </>
  )
}

/** Stands in the game's own scenery, and swings `wait` seconds after the blade changes, or once it is no longer `held`. */
function Fighter({ canvasRef: ref, blade, wait, motion, held }: { canvasRef: RefObject<HTMLCanvasElement | null>; blade: Blade; wait: number; motion: Motion; held: boolean }) {
  const holding = useRef(held)
  useEffect(() => {
    holding.current = held
  }, [held])

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const vista = vistaOf(blade)
    const look = playerLook(blade)
    const still = motion === 'none'
    // The scenery only changes with the size, so it is drawn once and reused
    let scenery: HTMLCanvasElement | null = null

    const layout = () => {
      const { clientWidth: w, clientHeight: h } = canvas
      return { w, h, ...layoutOf(w, h) }
    }
    const backdrop = () => {
      const { w, h } = layout()
      const paper = document.createElement('canvas')
      paper.width = canvas.width
      paper.height = canvas.height
      const c = paper.getContext('2d')!
      const k = canvas.width / Math.max(1, w)
      c.scale(k, k)
      vista.draw(c, w, h)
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
  }, [ref, blade, wait, motion])

  return <canvas ref={ref} className="trial-preview" aria-hidden="true" />
}
