import { useEffect, useRef, type RefObject } from 'react'
import type { Blade } from '../../content/sections'
import { DENSITY, GATHER, makers } from '../../powers/engine'
import { clamp, type Cover, type Power } from '../../powers/kit'
import type { Motion } from '../../powers/motion'
import { watchSkips } from '../../powers/skip'
import { playOpening } from '../../sound/sound'

interface Props {
  blade: Blade
  motion: Motion
  /** The scenery behind it. */
  behind: RefObject<HTMLCanvasElement | null>
  /** The page's opening is still playing over this. */
  held: boolean
  /** Called once nothing of the old scene can be seen, with the seconds until the new one shows. */
  onCovered: (blade: Blade, shows: number) => void
}

/** Plays the picked blade's own opening from the portfolio over the scenery, under the text. */
export function Transition({ blade, motion, behind, held, onCovered }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const powers = useRef<Partial<Record<Blade, Power>>>({})
  const current = useRef(blade)
  const covered = useRef(onCovered)
  useEffect(() => {
    covered.current = onCovered
  }, [onCovered])

  // Prepared one at a time, so the first pick doesn't stutter. This is heavy, so it waits until the page's opening and the fighter's first swings are over
  useEffect(() => {
    if (held || motion === 'none' || !ref.current?.getContext('2d')) return
    const warming = (Object.keys(makers) as Blade[]).map((id, i) => window.setTimeout(() => (powers.current[id] ??= makers[id]()), 2200 + i * 250))
    return () => warming.forEach((id) => window.clearTimeout(id))
  }, [motion, held])

  useEffect(() => {
    if (blade === current.current) {
      // The motion setting changed halfway through
      if (ref.current!.style.display !== 'block') return
      ref.current!.style.display = 'none'
      covered.current(blade, 0)
      return
    }
    current.current = blade
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (motion === 'none' || !ctx) {
      covered.current(blade, 0)
      return
    }
    const power = (powers.current[blade] ??= makers[blade]())
    // Another pick can come while an opening still plays: the new one then closes over that picture
    let before: HTMLCanvasElement | null = null
    if (canvas.style.display === 'block' && canvas.width) {
      before = document.createElement('canvas')
      before.width = canvas.width
      before.height = canvas.height
      before.getContext('2d')!.drawImage(canvas, 0, 0)
    }
    canvas.style.display = 'block'
    const { clientWidth: w, clientHeight: h } = canvas
    const k = Math.min(window.devicePixelRatio || 1, motion === 'full' ? 1.25 : 1, Math.sqrt(2e6 / Math.max(1, w * h)))
    canvas.width = Math.round(w * k)
    canvas.height = Math.round(h * k)

    let frame = 0
    let last = performance.now()
    let closed = 0
    let age = 0
    let t = 0
    let hush = () => {}
    const skips = watchSkips({
      skip: () => {
        // The fighter is seen sooner than planned, so it doesn't wait either
        shut(0)
        hush()
        done()
      },
    })
    const done = () => {
      cancelAnimationFrame(frame)
      skips.ready(false)
      power.rest?.()
      canvas.style.display = 'none'
      canvas.width = canvas.height = 0
    }
    const shut = (shows: number) => {
      closed = 1
      before = null
      covered.current(blade, shows)
    }
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      t += dt
      if (closed < 1) {
        closed = clamp(closed + dt / GATHER)
        if (closed === 1) {
          shut(power.solid ?? power.lasts * 0.4)
          hush = playOpening(blade)
        }
      } else age += dt
      if (age >= power.lasts) return done()
      ctx.setTransform(k, 0, 0, k, 0, 0)
      ctx.clearRect(0, 0, w, h)
      if (before) ctx.drawImage(before, 0, 0, w, h)
      ctx.save()
      const cover: Cover = { ctx, t, age, w, h, top: 0, bottom: h, cx: w >= 900 ? w * 0.64 : w / 2, cy: h / 2, start: () => 0, end: () => h, view: { top: 0, bottom: h }, density: DENSITY[motion] }
      // Measured from the further side, since the middle isn't always in the middle
      if (closed < 1) ctx.clip(power.gather({ ...cover, w: Math.max(cover.cx, w - cover.cx) * 2 }, closed))
      else if (behind.current) power.daze?.(cover, behind.current)
      power.opening(cover)
      ctx.restore()
      frame = requestAnimationFrame(tick)
    }
    skips.ready(true)
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      power.rest?.()
      hush()
      skips.stop()
    }
  }, [blade, motion, behind])

  return <canvas ref={ref} className="trial-preview trial-transition" aria-hidden="true" />
}
