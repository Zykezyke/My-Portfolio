import { sections, type Blade } from '../content/sections'
import { createBanquet } from './banquet'
import { createBirds } from './birds'
import { createBloom } from './bloom'
import { createGarden } from './garden'
import { AWAY, type Box, type Cover, type Power, type Range } from './kit'
import { createPond } from './koi'
import type { Motion } from './motion'
import { onReplay } from './replay'
import { watchSkips } from './skip'
import { play as playSound, playOpening, type CueName } from '../sound/sound'
import type { Cue } from '../sound/studio'
import { createStorm } from './storm'

export const makers: Record<Blade, () => Power> = {
  enten: createPond,
  kuregumo: createStorm,
  tobimune: createBirds,
  magatsumi: createGarden,
  koyoi: createBloom,
  kumeyuri: createBanquet,
}

/** What each opening starts out as, for as long as its picture isn't drawn yet. */
const GROUNDS: Record<Blade, string> = {
  enten: '#08080b',
  kuregumo: '#1b242c',
  tobimune: '#08080b',
  magatsumi: '#4b2f86',
  koyoi: '#2a1522',
  kumeyuri: '#8e231b',
}

/** Clock time that shows every power mid-action, used when motion is off. */
const STILL = 3.55
/** Milliseconds between refreshes, beyond which a mode is too heavy for the system. */
const SLOW: Record<Motion, number> = { full: 24, reduced: 45, none: Infinity }
/** Milliseconds between drawings. Screens that refresh faster than this skip some. */
const PACE: Record<Motion, number> = { full: 1000 / 60, reduced: 1000 / 30, none: Infinity }
/** How many small things to draw. */
export const DENSITY: Record<Motion, number> = { full: 1, reduced: 0.4, none: 0 }
/** Most pixels to draw on each canvas, so large and sharp screens cost no more than others. */
const PIXELS: Record<Motion, number> = { full: 2.6e6, reduced: 1.3e6, none: 6e6 }
/** Refreshes watched at a time before judging whether the system keeps up. */
const WATCHED = 30
/** The least of the usual pixels each way that a system which can't keep up gets to draw. */
const COARSEST = 0.5
/** Smooth stretches in a row after which a system gets all its pixels back, once: it may only have been busy for a moment. */
const RECOVERED = 8
const GROW_SECONDS = 2.2
/** Seconds an opening takes to close over its section again before it is replayed. */
export const GATHER = 0.4
/** Scrolling speed, in window heights a second, below which an opening may begin. */
const CALM = 1.5
/** Seconds it has to stay calm for, so turning around or flicking again doesn't count. */
const SETTLES = 0.15
/** An age by which every opening is over and everything has grown. */
const SETTLED = 60
/** Most pixels in the picture on one waiting cover. */
const MOST_COVER = 4e6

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
  /** What its opening starts from, in place of the blade's own. */
  ground?: string
  /** Heard as it opens, in place of the blade's own. */
  sound?: CueName | Cue
}

/** A blade's section with its power, and how far along its visit is. */
interface Item {
  el: HTMLElement
  /** The slanted cut above it, unless it begins flat. */
  edge: HTMLElement | null
  blade: Blade
  make: () => Power
  sound: CueName | Cue
  power: Power | null
  /** Lies over the section until its opening has begun, and backs the opening up while it plays. */
  veil: HTMLCanvasElement
  painted: boolean
  /** Whether its opening has begun, now or earlier. */
  seen: boolean
  /** How far a replayed opening has closed over it, from 0 to 1. The section shows as usual until then. */
  closed: number
  /** Seconds since its opening began, and on its own clock. Both stop while it is out of sight. */
  age: number
  t: number
  playing: boolean
  /** Ends the sound of its opening early. */
  hush: () => void
  stage: Range
}

/** The age at which most of a section can be seen again. */
const clearsAt = ({ clears, solid = 0, lasts }: Power) => clears ?? (solid + lasts) / 2

/** The height of a slanted border at x. */
type Border = (x: number) => number

/** The page's layout, measured only when it changes rather than for every drawing. */
interface Layout {
  boxes: { box: Box; anchors: Map<string, Box> }[]
  /** Where each section begins at x, and lastly where the final one ends. */
  borders: Border[]
}

/**
 * Runs all powers on two canvases: `canvas` behind the content, and `front` over it for the
 * openings that cover a section and then reveal it. Both lie on the page itself, a little
 * taller than the window, and move along with each drawing. The browser scrolls them with the
 * page, so the artwork never slips against the content. Only sections on screen are drawn. The
 * others are paused, and nothing runs while the tab is hidden or motion is off. Each opening
 * plays once, the first time its visitor slows down on the section, and then again when asked to.
 * Until then a cover hides the section. It is an element of its own that lies on the page, not
 * something drawn along with the visitor, so no scrolling is fast enough to see past it. An
 * opening that has begun plays to its end, wherever the visitor goes, unless they skip it.
 * A section picked from the menu shows at once, without its opening.
 * `end` selects what follows the last place and holds the cut between them. With `held`, no opening begins until `go` is called.
 */
export const startPowers = (canvas: HTMLCanvasElement, front: HTMLCanvasElement, motion: Motion, onStruggle: () => void, places: readonly Place[] = sections, end = 'footer', held = false) => {
  const context = canvas.getContext('2d')
  const cover = front.getContext('2d')
  delete front.dataset.waiting
  document.documentElement.dataset.powers = ''
  if (!context || !cover) return { setMotion: () => {}, go: () => {}, stop: () => {} }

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
  /** The section on screen as the page loads opens at once. */
  let first = true
  /** How far the canvases reach past the window, above and below. */
  let over = 0
  let drawnAt = 0
  /** Seconds since the page last scrolled. */
  let resting = 0
  const pointer = { ...AWAY }
  const stage = places.flatMap(({ id, blade, power: make = makers[blade], ground = GROUNDS[blade], sound = blade }: Place): Item[] => {
    const el = document.getElementById(id)
    if (!el) return []
    const veil = document.createElement('canvas')
    veil.className = 'powers-cover'
    veil.dataset.covers = id
    veil.ariaHidden = 'true'
    veil.style.background = ground
    front.before(veil)
    return [{ el, edge: el.querySelector('.cut-edge'), blade, make, sound, power: null, veil, painted: false, seen: false, closed: 0, age: 0, t: 0, playing: false, hush: () => {}, stage: { top: 0, bottom: 0 } }]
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

  /** Everything an opening draws with, for a section in window coordinates. */
  const coverOf = (item: Item, ctx: CanvasRenderingContext2D, box: Box, top: Border, floor: Border, view: Range): Cover => {
    const { top: from, bottom: to } = item.stage
    return { ctx, t: item.t, age: item.age, w, h: h + w * 0.04, top: from, bottom: to, cx: w / 2, cy: (from + to) / 2, start: (x) => top(x) - box.y, end: (x) => floor(x) - box.y, view, density: DENSITY[motion] }
  }

  /** The highest and lowest points of a section on the page, counting its slanted borders. */
  const reachOf = (i: number) => {
    const [top, floor] = [layout!.borders[i]!, layout!.borders[i + 1]!]
    return [Math.min(top(0), top(w)), Math.max(floor(0), floor(w))] as const
  }

  /** Puts each cover over its section. */
  const layCovers = () => {
    for (const [i, { veil }] of stage.entries()) {
      const [high, low] = reachOf(i)
      const tall = `${low - high}px`
      veil.style.top = `${high}px`
      if (veil.style.height === tall && veil.dataset.width === String(w)) continue
      veil.style.height = tall
      veil.dataset.width = String(w)
      stage[i]!.painted = false
    }
  }

  /** Draws on a waiting cover what its opening will start from. */
  const paintCover = (i: number) => {
    const item = stage[i]!
    if (item.painted || item.seen || !moving) return
    item.painted = true
    item.power ??= item.make()
    const { box } = layout!.boxes[i]!
    const [high, low] = reachOf(i)
    const sharp = Math.min(front.width / w, Math.sqrt(MOST_COVER / (w * (low - high))))
    item.veil.width = Math.round(w * sharp)
    item.veil.height = Math.round((low - high) * sharp)
    const ctx = item.veil.getContext('2d')!
    ctx.scale(sharp, sharp)
    ctx.translate(0, box.y - high)
    item.stage = lookingAt({ ...box, y: 0 })
    item.power.opening(coverOf(item, ctx, box, layout!.borders[i]!, layout!.borders[i + 1]!, { top: high - box.y, bottom: low - box.y }))
  }

  /** Shows a cover along its section's borders, but not where the openings canvas has taken over. */
  const showCover = (i: number, how: 'whole' | 'around' | 'gone') => {
    const { veil, seen } = stage[i]!
    veil.style.display = how === 'gone' ? 'none' : ''
    veil.style.pointerEvents = seen ? 'none' : ''
    // Its picture is only needed until then
    if (seen && veil.width) veil.width = veil.height = 0
    if (how === 'gone') return
    const [top, floor] = [layout!.borders[i]!, layout!.borders[i + 1]!]
    const [high] = reachOf(i)
    const at = (x: number, y: number) => `${x ? '100%' : '0'} ${(y - high).toFixed(1)}px`
    const edge = [at(0, top(0)), at(w, top(w)), at(w, floor(w)), at(0, floor(0)), at(0, top(0))]
    const [from, to] = [drawnAt - over, drawnAt + h + over]
    // Kept inside the section, since whatever only one of the two shapes holds is covered
    const within = (x: number, y: number) => at(x, Math.min(Math.max(y, top(x)), floor(x)))
    const taken = how === 'around' ? [within(0, from), within(0, to), within(w, to), within(w, from), within(0, from)] : []
    const clip = `polygon(evenodd, ${[...edge, ...taken].join(', ')})`
    if (veil.style.clipPath !== clip) veil.style.clipPath = clip
  }

  const begin = (item: Item, closed: number) => {
    Object.assign(item, { seen: true, playing: true, closed, age: 0 })
    if (closed === 1) item.hush = playOpening(item.sound)
  }

  const finish = (item: Item) => {
    if (!item.playing) return
    item.playing = false
    item.power?.rest?.()
  }

  /** Plays an opening again, bringing its section into view first if there is little of it to see. */
  const again = (blade: Blade) => {
    const i = stage.findIndex((item) => item.blade === blade)
    const item = stage[i]
    if (!item || !moving || !layout || item.playing) return
    const { box } = layout.boxes[i]!
    const [high, low] = reachOf(i)
    const shown = Math.min(scrollY + h, box.y + box.h) - Math.max(scrollY, box.y)
    if (shown < Math.min(h * 0.65, box.h * 0.9)) window.scrollTo({ top: Math.max(high, low - h), behavior: 'smooth' })
    // One that still waits begins by itself once it is on screen
    if (item.seen) begin(item, 0)
    playSound('unsheathe')
  }

  /** How much of the window shows a section. */
  const shownNow = (i: number) => {
    const [high, low] = reachOf(i)
    return Math.min(h, low - window.scrollY) - Math.max(0, high - window.scrollY)
  }

  /** Shows a section as it is once it has opened, for a visitor who picked it from the menu and wants to read it now. */
  const show = (event: MouseEvent) => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return
    const id = event.target.closest('a[href^="#"]')?.getAttribute('href')?.slice(1)
    const item = stage.find(({ el }) => el.id === id)
    if (!item || item.seen || !moving) return
    Object.assign(item, { seen: true, closed: 1, age: SETTLED })
    // Nor does any section open that is only passed on the way there
    first = false
  }

  const skips = watchSkips({
    /** Ends one opening on screen: the one asked for, or else the one that shows most. Sections still waiting go on waiting. */
    skip: ({ x, y }) => {
      if (!layout) return
      const { borders } = layout
      const playing = stage.flatMap((item, i) => (item.playing && shownNow(i) > 0 ? [i] : []))
      const under = playing.find((i) => borders[i]!(x) <= y + window.scrollY && y + window.scrollY < borders[i + 1]!(x))
      const i = under ?? playing.sort((a, b) => shownNow(b) - shownNow(a))[0]
      if (i === undefined) return
      const item = stage[i]!
      item.hush()
      finish(item)
      Object.assign(item, { closed: 1, age: SETTLED })
    },
    hides: (el) => stage.some((item) => item.playing && item.closed === 1 && item.age < clearsAt(item.power!) && item.el.contains(el) && !el.closest('.hilt')),
  })

  const draw = (dt: number) => {
    const scrolled = window.scrollY
    if (!layout) {
      layout = measure()
      layCovers()
    }
    const { boxes, borders } = layout
    const ratio = canvas.width / w
    resting = scrolled === drawnAt ? resting + dt : 0
    const moved = Math.abs(scrolled - drawnAt) || 0
    if (dt > 0) speed += (moved / h / dt - speed) * Math.min(1, dt / 0.06)
    calm = speed < CALM ? calm + dt : 0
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
      if (!moving) {
        finish(item)
        Object.assign(item, { seen: true, age: SETTLED })
      }
      // An opening keeps going out of sight, and one that waits is drawn just before it is needed
      const away = high > view.bottom || low < view.top
      if (item.playing) {
        if (item.closed < 1) {
          item.closed = Math.min(1, item.closed + dt / GATHER)
          if (item.closed === 1) item.hush = playOpening(item.sound)
        } else item.age += dt
        if (item.age >= item.power!.lasts) finish(item)
      } else if (item.seen) item.age += away ? 0 : dt
      if (item.playing || (item.seen && !away)) item.t += dt
      if (!item.seen && high < h * 2 && low > -h) paintCover(i)
      if (away) {
        const hidden = item.playing && item.closed === 1 && item.age < clearsAt(item.power!)
        showCover(i, !item.seen || hidden ? 'whole' : 'gone')
        continue
      }
      item.power ??= item.make()
      const { scene, opening, gather, solid = 0, settles = 0 } = item.power
      if (!item.playing || item.age <= settles) item.stage = lookingAt(box)
      // It waits until most of the window shows the section and the visitor slows down. Between two of
      // them, only the one that shows more may start, and only once the visitor has stopped there
      const shown = shownOf(box)
      if (!item.seen && !held) {
        const here = shown >= Math.min(h * 0.65, box.h * 0.9)
        if (first ? shown === most : (here && calm > SETTLES) || (resting > 0.6 && shown === most)) begin(item, 1)
      }
      const { closed, playing, seen } = item
      if (!seen) {
        showCover(i, 'whole')
        continue
      }
      // Until it is covered again, a section looks as it does once it has opened
      const open = !playing || closed < 1
      const age = open && item.age <= solid ? SETTLED : item.age
      // Past the edge of the canvas the cover stands in, until most of the section has been revealed
      showCover(i, open || age >= clearsAt(item.power) ? 'gone' : age < solid ? 'whole' : 'around')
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
      if (playing) {
        covered = true
        const part = { top: Math.max(view.top, high) - box.y, bottom: Math.min(view.bottom, low) - box.y }
        inSection(cover, () => {
          cover.translate(0, box.y)
          const drawn = coverOf(item, cover, box, top, floor, part)
          if (closed < 1) cover.clip(gather(drawn, closed))
          opening(drawn)
        })
      }
    }
    if (!held) first = false
    skips.ready(stage.some(({ playing }, i) => playing && shownNow(i) > 0))
    // An empty layer the size of the window still costs the browser work
    front.style.display = covered || (held && moving) ? '' : 'none'
  }

  // Time between screen refreshes, to notice a system that can't keep up
  let previous = 0
  let gaps: number[] = []
  /** Times in a row it was too slow, even with the fewest pixels. */
  let strained = 0
  /** Share of the usual pixels each way. Fewer of them keeps everything moving, where the next mode down would leave things out. */
  let share = 1
  /** Smooth stretches in a row with fewer pixels, until it has had its second chance. */
  let smooth = 0
  let retried = false
  /** Draw on every nth refresh. */
  let every = 1
  let beat = 0
  const watch = (now: number) => {
    const gap = now - previous
    previous = now
    // Long gaps are a hidden tab or a page still loading, not steady strain
    if (gap > 250) return
    gaps.push(gap)
    if (gaps.length < WATCHED) return
    const usual = gaps.sort((a, b) => a - b)[WATCHED / 2]!
    gaps = []
    every = Math.max(1, Math.round(PACE[motion] / usual))
    if (usual <= SLOW[motion]) {
      strained = 0
      if (share < 1 && !retried && ++smooth === RECOVERED) {
        retried = true
        share = 1
        sharpen()
      }
      return
    }
    smooth = 0
    if (share > COARSEST) {
      share = Math.max(COARSEST, share * (usual > SLOW[motion] * 1.6 ? COARSEST : 0.7))
      sharpen()
    } else if (++strained === 3) onStruggle()
  }

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    const pixels = canvas.width
    watch(now)
    // Between drawings the page scrolls the canvases by itself, unless it is running off their edge
    if (++beat % every && canvas.width === pixels && Math.abs(window.scrollY - drawnAt) < over * 0.4) return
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
  /** Gives the canvases as many pixels as the screen, the mode and the system can use. Emptied by it, they have to be drawn again at once. */
  const sharpen = () => {
    const tall = h + over * 2
    const ratio = (moving ? share : 1) * Math.min(window.devicePixelRatio || 1, motion === 'reduced' ? 1 : 1.5, Math.sqrt(PIXELS[motion] / (w * tall)))
    for (const layer of [canvas, front]) {
      // Openings are over in a moment and always moving, so they get by with fewer pixels
      const sharp = layer === front ? ratio * 0.75 : ratio
      layer.width = Math.round(w * sharp)
      layer.height = Math.round(tall * sharp)
      layer.style.height = `${tall}px`
    }
  }
  const resize = () => {
    w = document.documentElement.clientWidth
    h = window.innerHeight
    over = Math.round(moving ? Math.max(100, h * 0.12) : h * 0.75)
    sharpen()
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
  // In place before the first paint, so that they are never seen moving there
  layout = measure()
  layCovers()
  play()
  // Prepare the other sections one at a time, so scrolling to them doesn't stutter
  const warming = stage.map((item, i) =>
    window.setTimeout(() => {
      item.power ??= item.make()
      if (layout) paintCover(i)
    }, 2800 + i * 250),
  )
  const ignore = onReplay(again)
  document.addEventListener('click', show)
  window.addEventListener('resize', resize)
  window.addEventListener('scroll', scroll, { passive: true })
  window.addEventListener('pointermove', point, { passive: true })
  document.documentElement.addEventListener('pointerleave', leave)
  document.addEventListener('visibilitychange', play)

  return {
    go() {
      held = false
    },
    setMotion(next: Motion) {
      motion = next
      // Each mode starts out sharp, and is judged by itself
      share = 1
      strained = smooth = 0
      retried = false
      moving = next !== 'none'
      resize()
      play()
    },
    stop() {
      warming.forEach((id) => window.clearTimeout(id))
      cancelAnimationFrame(frame)
      stage.forEach(({ power }) => power?.rest?.())
      document.removeEventListener('click', show)
      window.removeEventListener('resize', resize)
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('pointermove', point)
      document.documentElement.removeEventListener('pointerleave', leave)
      document.removeEventListener('visibilitychange', play)
      settle.disconnect()
      ignore()
      skips.stop()
      stage.forEach(({ veil }) => veil.remove())
      delete document.documentElement.dataset.powers
    },
  }
}
