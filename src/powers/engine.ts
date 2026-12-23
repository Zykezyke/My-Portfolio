import { sections, type Blade } from '../content/sections'
import { createBanquet } from './banquet'
import { createBirds } from './birds'
import { createBloom } from './bloom'
import { createGarden } from './garden'
import { AWAY, type Box, type Cover, type Power, type Range } from './kit'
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
/** Milliseconds between drawings. Screens that refresh faster than this skip some. */
const PACE: Record<Motion, number> = { full: 1000 / 60, reduced: 1000 / 30, none: Infinity }
/** How many small things to draw. */
const DENSITY: Record<Motion, number> = { full: 1, reduced: 0.4, none: 0 }
/** Most pixels to draw on each canvas, so large and sharp screens cost no more than others. */
const PIXELS: Record<Motion, number> = { full: 2.6e6, reduced: 1.3e6, none: 6e6 }
const GROW_SECONDS = 2.2
/** Seconds an opening takes to close over its section before it begins. */
const GATHER = 0.4
/** Scrolling speeds, in window heights a second. An opening begins below the first, and lets go above the second. */
const CALM = 1.2
const RUSH = 3
/** Seconds it has to stay calm for, so turning around or flicking again doesn't count. */
const SETTLES = 0.15
/** Seconds an opening takes to let go of a visitor who scrolls on. */
const LET_GO = 0.12
/** An age by which every opening is over and everything has grown. */
const SETTLED = 60

/** Matches the slant of `.cut-edge` in index.css. */
const SLANT = Math.tan((3.6 * Math.PI) / 180)

/** Where an element lies on the page, however far it is scrolled. */
const onPage = (el: Element): Box => {
  const { left, top, width, height } = el.getBoundingClientRect()
  return { x: left, y: top + window.scrollY, w: width, h: height }
}

/** Where a power is drawn: a section's id. */
export interface Place {
  id: string
  blade: Blade
  /** Drawn in place of the blade's own power. */
  power?: () => Power
}

/** A blade's section with its power, and how far along its visit is. */
interface Item {
  el: HTMLElement
  /** The slanted cut above it, unless it begins flat. */
  edge: HTMLElement | null
  make: () => Power
  power: Power | null
  /** How far its opening has closed over it, from 0 to 1. The section shows as usual until then. */
  closed: number
  /** Seconds since its opening began, and on its own clock. Both stop while it is out of sight. */
  age: number
  t: number
  playing: boolean
  stage: Range
}

/** The page's layout, measured only when it changes rather than for every drawing. */
interface Layout {
  boxes: { box: Box; anchors: Map<string, Box> }[]
  /** Where each section begins at x, and lastly where the final one ends. */
  borders: ((x: number) => number)[]
}

/**
 * Runs all powers on two canvases: `canvas` behind the content, and `front` over it for the
 * openings that cover a section and then reveal it. Both lie on the page itself, a little
 * taller than the window, and move along with each drawing. The browser scrolls them with the
 * page, so the artwork never slips against the content. Only sections on screen are drawn. The
 * others are paused, and nothing runs while the tab is hidden or motion is off. Each opening
 * plays once, the first time its visitor slows down on the section. Nothing is ever covered while
 * scrolling fast, so there is no cover that could fall behind. `end` selects what follows the last
 * place and holds the cut between them.
 */
export const startPowers = (canvas: HTMLCanvasElement, front: HTMLCanvasElement, motion: Motion, onStruggle: () => void, places: readonly Place[] = sections, end = 'footer') => {
  const context = canvas.getContext('2d')
  const cover = front.getContext('2d')
  delete front.dataset.waiting
  if (!context || !cover) return { setMotion: () => {}, stop: () => {} }

  let moving = motion !== 'none'
  let w = 0
  let h = 0
  let last = 0
  let frame = 0
  let covered = true
  /** Window heights a second, evened out. */
  let speed = 0
  /** Seconds it has been calm for. */
  let calm = 0
  /** 1, falling to 0 as openings let go. */
  let hold = 1
  /** The page loads under a black screen, so the first section begins closed. */
  let first = true
  /** How far the canvases reach past the window, above and below. */
  let over = 0
  let drawnAt = 0
  /** Seconds since the page last scrolled. */
  let resting = 0
  const pointer = { ...AWAY }
  const stage = places.flatMap(({ id, blade, power: make = makers[blade] }: Place): Item[] => {
    const el = document.getElementById(id)
    return el ? [{ el, edge: el.querySelector('.cut-edge'), make, power: null, closed: 0, age: 0, t: 0, playing: false, stage: { top: 0, bottom: 0 } }] : []
  })
  const lastEdge = document.querySelector(`${end} .cut-edge`)

  let layout: Layout | null = null
  const measure = (): Layout => {
    const boxes = stage.map(({ el }) => ({
      box: onPage(el),
      anchors: new Map([...el.querySelectorAll<HTMLElement>('[data-power-anchor]')].map((spot) => [spot.dataset.powerAnchor!, onPage(spot)])),
    }))
    // Along a slanted cut, or flat where there is none
    const border = (edge: Element | null, flat: number) => {
      if (!edge) return () => flat
      const { y, h: tall } = onPage(edge)
      const slope = edge.parentElement?.dataset.flip === 'true' ? SLANT : -SLANT
      return (x: number) => y + tall / 2 + slope * (x - w / 2)
    }
    const final = boxes.at(-1)?.box
    return { boxes, borders: [...stage.map(({ edge }, i) => border(edge, boxes[i]!.box.y)), border(lastEdge, final ? final.y + final.h : 0)] }
  }

  /** The part of a section its visitor is looking at, or is about to be while it scrolls in. */
  const lookingAt = (box: Box): Range => {
    const slope = w * 0.04
    const tall = h + slope
    const from = Math.max(-slope, Math.min(-box.y, box.h + slope - tall))
    const [first, last] = [Math.max(0, -box.y - from), Math.min(tall, h - box.y - from)]
    return { top: from + first / 2, bottom: from + (Math.max(last, tall * 0.5) + tall) / 2 }
  }

  /** Stops an opening. Cut short in its first half, it plays again another time. */
  const dismiss = (item: Item) => {
    if (!item.playing) return
    if (item.age < item.power!.lasts / 2) item.age = 0
    item.closed = 0
    item.playing = false
    item.power!.rest?.()
  }

  const draw = (dt: number) => {
    const scrolled = window.scrollY
    const { boxes, borders } = (layout ??= measure())
    const ratio = canvas.width / w
    resting = scrolled === drawnAt ? resting + dt : 0
    const moved = Math.abs(scrolled - drawnAt) || 0
    if (dt > 0) speed += (moved / h / dt - speed) * Math.min(1, dt / 0.06)
    calm = speed < CALM ? calm + dt : 0
    hold = !moving || moved > over ? 0 : speed > RUSH || hold < 1 ? Math.max(0, hold - dt / LET_GO) : 1
    if (hold === 0) {
      stage.forEach(dismiss)
      hold = 1
    }
    front.style.opacity = String(hold)
    if (scrolled !== drawnAt) canvas.style.transform = front.style.transform = `translateY(${scrolled - over}px)`
    drawnAt = scrolled
    context.setTransform(ratio, 0, 0, ratio, 0, over * ratio)
    context.clearRect(0, -over, w, h + over * 2)
    const thin = front.width / w
    cover.setTransform(thin, 0, 0, thin, 0, over * thin)
    if (covered) cover.clearRect(0, -over, w, h + over * 2)
    covered = false
    const view = { top: -over, bottom: h + over }
    const pointerIn = (ctx: CanvasRenderingContext2D) =>
      pointer.x === AWAY.x ? AWAY : ctx.getTransform().inverse().transformPoint({ x: pointer.x * ratio, y: (pointer.y + over) * ratio })
    const inWindow = (place: Box): Box => ({ ...place, y: place.y - scrolled })
    const shownOf = ({ y, h: tall }: Box) => Math.min(h, y + tall) - Math.max(0, y)
    const most = Math.max(...boxes.map(({ box }) => shownOf(inWindow(box))))
    for (const [i, item] of stage.entries()) {
      const box = inWindow(boxes[i]!.box)
      const top = (x: number) => borders[i]!(x) - scrolled
      const floor = (x: number) => borders[i + 1]!(x) - scrolled
      const [high, low] = [Math.min(top(0), top(w)), Math.max(floor(0), floor(w))]
      if (high > view.bottom || low < view.top) {
        dismiss(item)
        continue
      }
      item.power ??= item.make()
      const { scene, opening, gather, solid = 0, settles = 0 } = item.power
      if (item.age <= settles) item.stage = lookingAt(box)
      // It waits until most of the window shows the section and the visitor slows down. Between two of
      // them, only the one that shows more may start, and only once the visitor has stopped there
      const shown = shownOf(box)
      if (item.age === 0 && !item.playing) {
        const here = shown >= Math.min(h * 0.65, box.h * 0.9)
        if (first ? shown === most : (here && calm > SETTLES) || (resting > 0.6 && shown === most)) {
          item.playing = true
          if (first) item.closed = 1
        }
      }
      if (item.closed === 1 || item.age > 0) item.age += dt
      else if (item.playing) item.closed = Math.min(1, item.closed + dt / GATHER)
      if (!moving) item.age = SETTLED
      else item.t += dt
      const { closed, playing } = item
      // Until it is covered, a section looks as it does once it has opened
      const open = !playing || closed < 1 || hold < 1
      const age = open && item.age <= solid ? SETTLED : item.age
      const time = moving ? item.t : Math.max(item.t, STILL)
      const inSection = (ctx: CanvasRenderingContext2D, paint: () => void) => {
        ctx.save()
        // A slanted clip is slow, and pointless while neither border is on the canvas
        if (Math.max(top(0), top(w)) > view.top || Math.min(floor(0), floor(w)) < view.bottom) {
          ctx.beginPath()
          ctx.moveTo(0, top(0))
          ctx.lineTo(w, top(w))
          ctx.lineTo(w, floor(w))
          ctx.lineTo(0, floor(0))
          ctx.clip()
        }
        paint()
        ctx.restore()
      }
      if (open || age >= solid)
        inSection(context, () => scene({
          ctx: context,
          t: time,
          dt,
          w,
          h,
          box,
          roof: top,
          floor,
          age,
          still: !moving,
          density: DENSITY[motion],
          view,
          pointerIn,
          grown: Math.min(1, age / GROW_SECONDS),
          pointer,
          anchor: (name) => {
            const spot = boxes[i]!.anchors.get(name)
            return spot ? inWindow(spot) : null
          },
        }))
      if (playing && item.age < item.power.lasts) {
        covered = true
        const { top: from, bottom: to } = item.stage
        const seen = { top: Math.max(view.top, high) - box.y, bottom: Math.min(view.bottom, low) - box.y }
        inSection(cover, () => {
          cover.translate(0, box.y)
          const drawn: Cover = { ctx: cover, t: time, age: item.age, w, h: h + w * 0.04, top: from, bottom: to, cx: w / 2, cy: (from + to) / 2, start: (x) => top(x) - box.y, end: (x) => floor(x) - box.y, view: seen, density: DENSITY[motion] }
          if (closed < 1) cover.clip(gather(drawn, closed))
          opening(drawn)
        })
      } else dismiss(item)
    }
    first = false
    // An empty layer the size of the window still costs the browser work
    front.style.display = covered ? '' : 'none'
  }

  // Time between screen refreshes, to notice a system that can't keep up
  let previous = 0
  let gaps: number[] = []
  /** Draw on every nth refresh. */
  let every = 1
  let beat = 0
  const watch = (now: number) => {
    const gap = now - previous
    previous = now
    // Long gaps are a hidden tab or a page still loading, not steady strain
    if (gap > 250) return
    gaps.push(gap)
    if (gaps.length < 90) return
    const usual = gaps.sort((a, b) => a - b)[45]!
    gaps = []
    every = Math.max(1, Math.round(PACE[motion] / usual))
    if (usual > SLOW[motion]) onStruggle()
  }

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    watch(now)
    // Between drawings the page scrolls the canvases by itself, unless it is running off their edge
    if (++beat % every && Math.abs(window.scrollY - drawnAt) < over * 0.4) return
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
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
      every = motion === 'reduced' ? 2 : 1
      frame = requestAnimationFrame(tick)
    } else drawOnce()
  }
  const resize = () => {
    const width = document.documentElement.clientWidth
    w = width
    h = window.innerHeight
    over = Math.round(moving ? Math.max(100, h * 0.12) : h * 0.75)
    const tall = h + over * 2
    const ratio = Math.min(window.devicePixelRatio || 1, motion === 'reduced' ? 1 : 1.5, Math.sqrt(PIXELS[motion] / (w * tall)))
    for (const layer of [canvas, front]) {
      // Openings are over in a moment and always moving, so they get by with fewer pixels
      const sharp = layer === front ? ratio * 0.75 : ratio
      layer.width = Math.round(w * sharp)
      layer.height = Math.round(tall * sharp)
      layer.style.height = `${tall}px`
    }
    layout = null
    drawnAt = NaN
    if (!moving) drawOnce()
  }
  // A still picture scrolls with the page, and is only drawn again near its edge
  const scroll = () => {
    if (!moving && Math.abs(window.scrollY - drawnAt) > over * 0.45) drawOnce()
  }
  const point = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return
    pointer.x = event.clientX
    pointer.y = event.clientY
  }
  const leave = () => Object.assign(pointer, AWAY)
  // Text moves when fonts or images arrive
  const settle = new ResizeObserver(() => {
    layout = null
    if (!moving) drawOnce()
  })
  settle.observe(document.body)
  stage.forEach(({ el }) => settle.observe(el))

  resize()
  play()
  // Prepare the other sections one at a time, so scrolling to them doesn't stutter
  const warming = stage.map((item, i) => window.setTimeout(() => (item.power ??= item.make()), 2800 + i * 250))
  window.addEventListener('resize', resize)
  window.addEventListener('scroll', scroll, { passive: true })
  window.addEventListener('pointermove', point, { passive: true })
  document.documentElement.addEventListener('pointerleave', leave)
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
      document.documentElement.removeEventListener('pointerleave', leave)
      document.removeEventListener('visibilitychange', play)
      settle.disconnect()
    },
  }
}
