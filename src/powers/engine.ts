import { sections, type Blade } from '../content/sections'
import { createBanquet } from './banquet'
import { createBirds } from './birds'
import { createBloom } from './bloom'
import { createGarden } from './garden'
import type { Box, Power } from './kit'
import { createPond } from './koi'
import type { Motion } from './motion'
import { createStorm } from './storm'

const makers: Record<Blade, () => Power> = {
  enten: createPond,
  kuregumo: createStorm,
  tobimune: createBirds,
  magatsumi: createGarden,
  koyoi: createBloom,
  kumeyuri: createBanquet,
}

/** Clock time that shows every power mid-action, used when motion is off. */
const STILL = 3.55
/** Milliseconds between refreshes, beyond which a mode is too heavy for the system. */
const SLOW: Record<Motion, number> = { full: 24, reduced: 45, none: Infinity }
const GROW_SECONDS = 2.2
/** An age by which every opening is over and everything has grown. */
const SETTLED = 60

/** Matches the slant of `.cut-edge` in index.css. */
const SLANT = Math.tan((3.6 * Math.PI) / 180)

const toBox = (el: Element): Box => {
  const { left, top, width, height } = el.getBoundingClientRect()
  return { x: left, y: top, w: width, h: height }
}

/** Where a power is drawn: a section's id. One without a blade only marks the border of the section above it. */
export interface Place {
  id: string
  blade?: Blade
}

/**
 * Runs all powers on two viewport-sized canvases: `canvas` behind the content, and
 * `front` over it for the openings that cover a section and then reveal it. Only
 * sections on screen are drawn, and nothing runs while the tab is hidden or motion is off.
 */
export const startPowers = (canvas: HTMLCanvasElement, front: HTMLCanvasElement, motion: Motion, onStruggle: () => void, places: readonly Place[] = sections) => {
  const context = canvas.getContext('2d')
  const over = front.getContext('2d')
  delete front.dataset.waiting
  if (!context || !over) return { setMotion: () => {}, stop: () => {} }

  let moving = motion !== 'none'
  let w = 0
  let h = 0
  let t = 0
  let last = 0
  let frame = 0
  let covered = true
  const pointer = { x: -1e4, y: -1e4 }
  const stage = places.flatMap(({ id, blade }) => {
    const el = document.getElementById(id)
    return el ? [{ el, edge: el.querySelector<HTMLElement>('.cut-edge'), blade, power: null as Power | null, age: 0 }] : []
  })

  const draw = (dt: number) => {
    const ratio = canvas.width / w
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, w, h)
    over.setTransform(ratio, 0, 0, ratio, 0, 0)
    if (covered) over.clearRect(0, 0, w, h)
    covered = false
    const time = moving ? t : Math.max(t, STILL)
    // Where a section begins at x: along its slanted cut, or its flat top if it has none
    const borderOf = (item: (typeof stage)[number]) => {
      const box = toBox(item.edge ?? item.el)
      if (!item.edge) return () => box.y
      const slope = item.edge.parentElement?.dataset.flip === 'true' ? SLANT : -SLANT
      return (x: number) => box.y + box.h / 2 + slope * (x - w / 2)
    }
    for (const [i, item] of stage.entries()) {
      if (!item.blade) continue
      const box = toBox(item.el)
      if (box.y > h || box.y + box.h + w * 0.08 < 0) {
        // Out of sight: the next visit gets the opening again
        item.age = 0
        item.power?.rest?.()
        continue
      }
      // The opening waits until enough of the section is on screen to see it
      if (box.y < h * 0.55 || box.y + box.h <= h) item.age += dt
      if (!moving) item.age = SETTLED
      const age = item.age
      item.power ??= makers[item.blade]()
      const next = stage[i + 1]
      const top = borderOf(item)
      const floor = next ? borderOf(next) : () => box.y + box.h
      const inSection = (ctx: CanvasRenderingContext2D, paint: () => void) => {
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(0, top(0))
        ctx.lineTo(w, top(w))
        ctx.lineTo(w, floor(w))
        ctx.lineTo(0, floor(0))
        ctx.clip()
        paint()
        ctx.restore()
      }
      const { scene, opening, rest, lasts } = item.power
      inSection(context, () => scene({
        ctx: context,
        t: time,
        dt,
        w,
        h,
        box,
        floor,
        age,
        still: !moving,
        density: motion === 'reduced' ? 0.45 : 1,
        grown: Math.min(1, age / GROW_SECONDS),
        pointer,
        anchor: (name) => {
          const el = item.el.querySelector(`[data-power-anchor="${name}"]`)
          return el && toBox(el)
        },
      }))
      if (age < lasts) {
        covered = true
        const from = Math.max(0, box.y)
        const to = Math.min(h, box.y + box.h)
        inSection(over, () => opening({ ctx: over, t: time, age, w, h, top: from, bottom: to, cx: w / 2, cy: (from + to) / 2 }))
      } else rest?.()
    }
  }

  // Time between screen refreshes, to notice a system that can't keep up
  let previous = 0
  let gaps: number[] = []
  const watch = (now: number) => {
    const gap = now - previous
    previous = now
    // Long gaps are a hidden tab or a page still loading, not steady strain
    if (gap > 250) return
    gaps.push(gap)
    if (gaps.length < 90) return
    const usual = gaps.sort((a, b) => a - b)[45]!
    gaps = []
    if (usual > SLOW[motion]) onStruggle()
  }

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    watch(now)
    // Reduced motion draws at half the usual rate
    if (motion === 'reduced' && now - last < 30) return
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    t += dt
    draw(dt)
  }
  const drawOnce = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => draw(0))
  }
  const play = () => {
    cancelAnimationFrame(frame)
    if (moving && !document.hidden) {
      last = previous = performance.now()
      gaps = []
      frame = requestAnimationFrame(tick)
    } else drawOnce()
  }
  const resize = () => {
    const width = document.documentElement.clientWidth
    w = width
    h = window.innerHeight
    const ratio = Math.min(window.devicePixelRatio || 1, motion === 'reduced' ? 1 : 1.5)
    for (const layer of [canvas, front]) {
      layer.width = Math.round(w * ratio)
      layer.height = Math.round(h * ratio)
      layer.style.height = `${h}px`
    }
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
  // Prepare the other sections one at a time, so scrolling to them doesn't stutter
  const warming = stage.map((item, i) => window.setTimeout(() => item.blade && (item.power ??= makers[item.blade]()), 2800 + i * 250))
  window.addEventListener('resize', resize)
  window.addEventListener('scroll', scroll, { passive: true })
  window.addEventListener('pointermove', point, { passive: true })
  document.addEventListener('visibilitychange', play)

  return {
    setMotion(next: Motion) {
      motion = next
      moving = next !== 'none'
      resize()
      play()
    },
    stop() {
      warming.forEach((id) => window.clearTimeout(id))
      cancelAnimationFrame(frame)
      stage.forEach(({ power }) => power?.rest?.())
      window.removeEventListener('resize', resize)
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('pointermove', point)
      document.removeEventListener('visibilitychange', play)
    },
  }
}
