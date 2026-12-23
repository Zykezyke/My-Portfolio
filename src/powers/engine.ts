import { sections, type Blade } from '../content/sections'
import { createBanquet } from './banquet'
import { createBirds } from './birds'
import { createBloom } from './bloom'
import { createGarden } from './garden'
import type { Box, Scene } from './kit'
import { createPond } from './koi'
import { createStorm } from './storm'

const makers: Record<Blade, () => Scene> = {
  enten: createPond,
  kuregumo: createStorm,
  tobimune: createBirds,
  magatsumi: createGarden,
  koyoi: createBloom,
  kumeyuri: createBanquet,
}

/** Clock time that shows every power mid-action, used when motion is off. */
const STILL = 3.55
const GROW_SECONDS = 2.2

/** Matches the slant of `.cut-edge` in index.css. */
const SLANT = Math.tan((3.6 * Math.PI) / 180)

const toBox = (el: Element): Box => {
  const { left, top, width, height } = el.getBoundingClientRect()
  return { x: left, y: top, w: width, h: height }
}

/**
 * Runs all powers on one viewport-sized canvas. Only sections on screen are
 * drawn, and nothing runs while the tab is hidden or motion is off.
 */
export const startPowers = (canvas: HTMLCanvasElement, moving: boolean) => {
  const context = canvas.getContext('2d')
  if (!context) return { setMoving: () => {}, stop: () => {} }

  let w = 0
  let h = 0
  let t = 0
  let last = 0
  let frame = 0
  const pointer = { x: -1e4, y: -1e4 }
  const stage = sections.flatMap(({ id, blade }) => {
    const el = document.getElementById(id)
    return el ? [{ el, edge: el.querySelector<HTMLElement>('.cut-edge'), blade, scene: null as Scene | null, age: 0 }] : []
  })

  const draw = (dt: number) => {
    const ratio = canvas.width / w
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, w, h)
    const time = moving ? t : Math.max(t, STILL)
    // Where a section begins at x: along its slanted cut, or its flat top if it has none
    const borderOf = (item: (typeof stage)[number]) => {
      const box = toBox(item.edge ?? item.el)
      if (!item.edge) return () => box.y
      const slope = item.edge.dataset.flip === 'true' ? SLANT : -SLANT
      return (x: number) => box.y + box.h / 2 + slope * (x - w / 2)
    }
    for (const [i, item] of stage.entries()) {
      const box = toBox(item.el)
      if (box.y > h || box.y + box.h + w * 0.08 < 0) {
        // Out of sight: the next visit gets the opening strike again
        item.age = 0
        continue
      }
      if (box.y < h * 0.6) item.age += dt
      const age = moving ? item.age : 60
      item.scene ??= makers[item.blade]()
      const next = stage[i + 1]
      const top = borderOf(item)
      const floor = next ? borderOf(next) : () => box.y + box.h
      context.save()
      context.beginPath()
      context.moveTo(0, top(0))
      context.lineTo(w, top(w))
      context.lineTo(w, floor(w))
      context.lineTo(0, floor(0))
      context.clip()
      item.scene({
        ctx: context,
        t: time,
        dt,
        w,
        h,
        box,
        floor,
        age,
        grown: Math.min(1, age / GROW_SECONDS),
        pointer,
        anchor: (name) => {
          const el = item.el.querySelector(`[data-power-anchor="${name}"]`)
          return el && toBox(el)
        },
      })
      context.restore()
    }
  }

  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    t += dt
    draw(dt)
    frame = requestAnimationFrame(tick)
  }
  const drawOnce = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => draw(0))
  }
  const play = () => {
    cancelAnimationFrame(frame)
    if (moving && !document.hidden) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    } else drawOnce()
  }
  const resize = () => {
    const width = document.documentElement.clientWidth
    w = width
    h = window.innerHeight
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    canvas.style.height = `${h}px`
    if (!moving) drawOnce()
  }
  const scroll = () => {
    if (!moving) drawOnce()
  }
  const point = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return
    pointer.x = event.clientX
    pointer.y = event.clientY
  }

  resize()
  play()
  window.addEventListener('resize', resize)
  window.addEventListener('scroll', scroll, { passive: true })
  window.addEventListener('pointermove', point, { passive: true })
  document.addEventListener('visibilitychange', play)

  return {
    setMoving(next: boolean) {
      moving = next
      play()
    },
    stop() {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('pointermove', point)
      document.removeEventListener('visibilitychange', play)
    },
  }
}
