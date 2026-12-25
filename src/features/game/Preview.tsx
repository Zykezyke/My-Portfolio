import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { Blade } from '../../content/sections'
import { clamp } from '../../powers/kit'
import type { Motion } from '../../powers/motion'
import { Transition } from './Transition'
import type { Slot } from './rules/realms'
import { createShow } from './view/show'
import { layoutOf, vistaOf } from './view/vista'

/** The chosen blade's fighter and scenery. Picking another blade plays that blade's own opening in between. */
export function Preview({ blade, motion, arriving, onShowing }: { blade: Blade; motion: Motion; arriving: boolean; onShowing: (slot: Slot | 'charge' | null) => void }) {
  const [shown, setShown] = useState({ blade, wait: 0 })
  const scenery = useRef<HTMLCanvasElement>(null)
  const swap = useCallback((next: Blade, wait: number) => setShown({ blade: next, wait }), [])
  return (
    <>
      <Fighter {...shown} canvasRef={scenery} motion={motion} held={arriving} onShowing={onShowing} />
      <Transition blade={blade} motion={motion} behind={scenery} held={arriving} onCovered={swap} />
    </>
  )
}

interface FighterProps {
  canvasRef: RefObject<HTMLCanvasElement | null>
  blade: Blade
  wait: number
  motion: Motion
  held: boolean
  /** Told which technique is being shown, so that its description can be marked. */
  onShowing: (slot: Slot | 'charge' | null) => void
}
/** Stands in the game's own scenery and shows what the blade can do, `wait` seconds after it changes, or once
    the fighter is no longer `held`. */
function Fighter({ canvasRef: ref, blade, wait, motion, held, onShowing }: FighterProps) {
  const holding = useRef(held)
  useEffect(() => {
    holding.current = held
  }, [held])

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const vista = vistaOf(blade)
    const show = createShow(blade, motion === 'full' ? 1 : 0.5)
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

    const starts = performance.now() + wait * 1000
    let last: number | null = null
    let told: Slot | 'charge' | null = null
    const paint = (dt: number) => {
      if (!canvas.width) return
      scenery ??= backdrop()
      const { w, x, floor, size } = layout()
      const k = canvas.width / Math.max(1, w)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.drawImage(scenery, 0, 0)
      ctx.setTransform(-k * size, 0, 0, k * size, x * k, (floor + 3) * k)
      if (still) show.still(ctx)
      else show.draw(ctx, dt)
    }
    const draw = (now: number) => {
      const waiting = holding.current || now < starts
      if (waiting) {
        // The first moment, held
        if (last === null) paint(0)
        last = now
        return
      }
      const gone = (now - (last ?? now)) / 1000
      // Every frame while something happens, then half as many, since breathing is slow
      if (show.calm() && gone < 0.03) return
      last = now
      paint(clamp(gone, 0, 0.05))
      const slot = show.slot()
      if (slot !== told) onShowing((told = slot))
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
      paint(0)
    }
    const watcher = new ResizeObserver(fit)
    watcher.observe(canvas)
    if (!still) frame = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(frame)
      watcher.disconnect()
      onShowing(null)
    }
  }, [ref, blade, wait, motion, onShowing])

  return <canvas ref={ref} className="trial-preview" aria-hidden="true" />
}
