import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { bladeNames, type Blade } from '../../content/sections'
import { clamp, INK, lerp, PAPER, seeded, TAU, type Ctx } from '../../powers/kit'
import type { Motion } from '../../powers/motion'
import { watchSkips } from '../../powers/skip'
import { onSound, playFile, playOpening, prepare, setIsOn, silence, soundState } from '../../sound/sound'
import { canvasOf, mixColor } from './view/art'
import { drawFigure } from './view/figure'
import { palettes, playerLook } from './view/looks'
import { flourish } from './view/moves'
import { floorAt, layoutOf, vistaOf } from './view/vista'

/** Seconds from the first gate to the menu. */
const LASTS = { full: 3, reduced: 2.2, none: 0 } as const
/** The share of that after which the final gate goes by. */
const PASSES = 0.86
/** Milliseconds it takes to fade out over the page. Matches trial.css. */
const FADES = 450
/** Milliseconds a browser gets to allow sound by itself, as it does for someone who comes from another page of the site. */
const ASKS = 600
/** Seconds in which the gates appear. */
const APPEAR = 0.35
/** The most pixels drawn for the gates, and for the scenery behind them. */
const SHARPEST = 2e6
const SOFTEST = 4.5e5
/** Seconds between frames, on average, above which the device can't keep up. */
const SLOW = 0.024
/** Keys that don't mean 'go on' by themselves. */
const QUIET = ['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape']
/** Gates in view at once, and which one the menu waits behind. */
const AHEAD = 11
const FINAL = { full: 12, reduced: 3, none: 0 } as const
/** How far off the first gate is, and how close one comes before it is behind the visitor. */
const FIRST = 1.15
const NEAREST = 0.1
/** How high the visitor's eyes are, with gates 100 tall. */
const EYES = 34

/** A shrine gate 100 units tall, standing on the ground at (0, 0). */
const BEAMS = 'M-64 -102 C-36 -94 36 -94 64 -102 L61 -89 C34 -84 -34 -84 -61 -89z M-52 -74 H52 V-66 H-52z M-4 -86 H4 V-72 H-4z'
const POSTS = 'M-39 -87 H-31 L-34 0 H-45z M31 -87 H39 L45 0 H34z'
const FEET = 'M-47 0 L-46 -9 H-33 L-32 0z M47 0 L46 -9 H33 L32 0z'

/** The view through a gate: half its width between the posts, and the height of its lower beam. */
const INSIDE = { half: 31, high: 66 }

const colors = (Object.keys(bladeNames) as Blade[]).map((blade) => palettes[blade].accent)
const parts = [[POSTS, 0.62], [BEAMS, 0.82], [FEET, 0]] as const
let shapes: Path2D[] | null = null
/** A gate at (0, 0), in one of the colors. */
const drawGate = (ctx: Ctx, color: string) => {
  shapes ??= parts.map(([path]) => new Path2D(path))
  ctx.lineJoin = 'round'
  ctx.lineWidth = 1.6
  ctx.strokeStyle = INK
  for (const [i, [, share]] of parts.entries()) {
    ctx.fillStyle = share ? mixColor(color, INK, share) : '#16161b'
    ctx.fill(shapes[i]!)
    ctx.stroke(shapes[i]!)
  }
}
/** Most gates are far away and small, so those are pictures: far lighter to draw than shapes. In pixels for each unit. */
const DETAIL = 2.6
const GATE = { w: 134, h: 106, foot: 104 }
let far: HTMLCanvasElement[] | null = null
const farGates = () =>
  (far ??= colors.map((color) =>
    canvasOf(GATE.w, GATE.h, (ctx) => {
      ctx.translate(GATE.w / 2, GATE.foot)
      drawGate(ctx, color)
    }, DETAIL),
  ))

/** The fighter as they wait, drawn once at full size, with room for the raised blade on whichever side it points to. */
export const ROOM = { w: 156, h: 166, foot: 160 }
const pictureOf = (blade: Blade, detail: number) =>
  canvasOf(ROOM.w, ROOM.h, (ctx) => {
    ctx.translate(ROOM.w / 2, ROOM.foot)
    ctx.scale(-1, 1)
    drawFigure(ctx, playerLook(blade), flourish(0))
  }, detail)

const rand = seeded(7)
const streaks = Array.from({ length: 26 }, () => ({ a: rand() * TAU, far: 0.35 + rand() * 0.6, long: 0.1 + rand() * 0.25, at: rand() }))

/** How large the gates are drawn, one gate away. */
const sizeOf = (w: number, h: number) => Math.min(h * 1.1, w * 1.7) / 100

type Frame = { x: number; y: number; w: number; h: number }

/** From 0 to 1: how much of the way is behind the visitor. Gathers speed, then lets go of it on the way in. */
const wayAt = (t: number, motion: Motion) => {
  const k = clamp(t / LASTS[motion])
  return k * k * (3 - 2 * k)
}

/** How far the final gate is. It ends just past the edges of the screen. */
const finalGate = (w: number, h: number, frame: Frame, way: number, motion: Motion) => {
  const size = sizeOf(w, h)
  const floor = floorAt(h, frame, 1)
  const end = 0.92 * Math.min((INSIDE.half * size) / (w / 2), ((INSIDE.high - EYES) * size) / floor, (EYES * size) / Math.max(1, h - floor))
  return lerp(FINAL[motion] + FIRST, Math.max(end, NEAREST), way)
}

/** The fighter waits right behind the final gate, so they grow with it, up to their size on the start page. */
const fighterScale = (w: number, h: number, frame: Frame, way: number, motion: Motion) => {
  const size = sizeOf(w, h)
  const grown = (z: number) => {
    const view = 1.1 * Math.max((INSIDE.half * 2 * size) / z / w, (INSIDE.high * size) / z / h)
    // Follows the gate, then slows to a stop at full size
    return view / (1 + view ** 8) ** (1 / 8)
  }
  return Math.min(1, grown(finalGate(w, h, frame, way, motion)) / grown(finalGate(w, h, frame, 1, motion)))
}

/** Row after row of gates, each in one blade's color, on the way to the scenery of the start page. `k` is how many pixels the canvas has for each of the page's. */
const drawRoad = (ctx: Ctx, w: number, h: number, k: number, t: number, shown: number, slabs: readonly string[], fighter: HTMLCanvasElement, frame: Frame, motion: Motion) => {
  const last = FINAL[motion]
  const way = wayAt(t, motion)
  const away = finalGate(w, h, frame, way, motion)
  const walked = last + FIRST - away
  const size = sizeOf(w, h)
  const cx = w / 2
  const eye = floorAt(h, frame, way)
  ctx.clearRect(0, 0, w, h)

  const spot = layoutOf(frame.w, frame.h)
  const grown = fighterScale(w, h, frame, way, motion)
  const unit = spot.size * grown
  ctx.drawImage(fighter, cx + (frame.x + spot.x - cx) * grown - (ROOM.w / 2) * unit, eye + 3 * grown - ROOM.foot * unit, ROOM.w * unit, ROOM.h * unit)

  const first = Math.max(0, Math.floor(walked - FIRST))
  const ground = (z: number) => eye + (EYES * size) / z
  for (let n = Math.min(last, first + AHEAD); n >= first; n--) {
    const z = n + FIRST - walked
    if (z < NEAREST) continue
    const scale = size / z
    // A slab of the path in front of every gate
    const seen = clamp((AHEAD - z) / 6) * shown
    // The path ends where the start page begins
    ctx.globalAlpha = n === last ? seen * clamp((1 - way) * 12) : seen
    const [back, front] = [z + 0.3, Math.max(NEAREST, z - 0.38)]
    ctx.fillStyle = slabs[n % slabs.length]!
    ctx.beginPath()
    ctx.moveTo(cx - (22 * size) / back, ground(back))
    ctx.lineTo(cx + (22 * size) / back, ground(back))
    ctx.lineTo(cx + (22 * size) / front, ground(front))
    ctx.lineTo(cx - (22 * size) / front, ground(front))
    ctx.fill()
    ctx.globalAlpha = seen
    if (scale * k <= DETAIL) {
      ctx.drawImage(farGates()[n % colors.length]!, cx - (GATE.w / 2) * scale, ground(z) - GATE.foot * scale, GATE.w * scale, GATE.h * scale)
      continue
    }
    ctx.save()
    ctx.translate(cx, ground(z))
    ctx.scale(scale, scale)
    drawGate(ctx, colors[n % colors.length]!)
    ctx.restore()
  }
  ctx.globalAlpha = 1

  if (motion !== 'full') return
  // Strongest halfway, and gone before the menu is there to read
  const rush = Math.sin(Math.PI * clamp(t / LASTS.full)) ** 2 * clamp(away - 1)
  ctx.strokeStyle = PAPER
  ctx.lineCap = 'round'
  for (const { a, far, long, at } of streaks) {
    const r = Math.hypot(w, h) * 0.5 * (far + ((at + t * 2.2) % 1) * 0.5)
    ctx.globalAlpha = rush * 0.35
    ctx.lineWidth = 1 + far * 2
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * r, eye + Math.sin(a) * r)
    ctx.lineTo(cx + Math.cos(a) * r * (1 + long * rush), eye + Math.sin(a) * r * (1 + long * rush))
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

/** An endless road of gates that leads into the start page's own scenery. Plays once per visit. Where the browser holds sound back until a press, it waits at the first gate for one, so that it is never seen in silence. */
export function Opening({ blade, motion, onDone }: { blade: Blade; motion: Motion; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const done = useRef(onDone)
  const [asking, setAsking] = useState(false)
  const go = useRef(() => {})
  useEffect(() => {
    done.current = onDone
  }, [onDone])

  // Before the first paint, or the page would flash through
  useLayoutEffect(() => {
    const cover = ref.current!
    const [behind, canvas] = [...cover.querySelectorAll('canvas')] as [HTMLCanvasElement, HTMLCanvasElement]
    const back = behind.getContext('2d', { alpha: false })
    const ctx = canvas.getContext('2d')
    if (!ctx || !back || motion === 'none') {
      done.current()
      return
    }
    // Made for the full run of gates, whose timing it follows. The short one gets a single rush of air
    const own = motion === 'full'
    prepare([own ? 'trial-opening' : 'dash'])
    // The start page's picture, which the last moment has to match
    const picture = document.querySelector('.trial-preview')!
    const vista = vistaOf(blade)
    const slabs = colors.map((color) => mixColor(color, vista.ground, 0.16))
    let fighter: HTMLCanvasElement | null = null
    let k = 1
    let soft = 1
    /** Goes down on a device that can't keep up. */
    let sharp = 1
    const fit = () => {
      const { clientWidth: w, clientHeight: h } = canvas
      const area = Math.max(1, w * h)
      k = sharp * Math.min(window.devicePixelRatio || 1, motion === 'full' ? 1.5 : 1, Math.sqrt(SHARPEST / area))
      canvas.width = Math.round(w * k)
      canvas.height = Math.round(h * k)
      // The scenery is faint and rushes by, and is most of the work. The browser stretches it for free
      soft = sharp * Math.min(1, Math.sqrt(SOFTEST / area))
      behind.width = Math.round(w * soft)
      behind.height = Math.round(h * soft)
      const { width, height } = picture.getBoundingClientRect()
      fighter ??= pictureOf(blade, layoutOf(width, height).size * k)
    }
    fit()
    let frame = 0
    let last = performance.now()
    let t = 0
    /** Seconds spent at the first gate, and whether that is over. */
    let waited = 0
    let begun = false
    let stale = false
    let rushed = false
    /** Seconds between frames lately. */
    let pace = 0
    let hush = () => {}
    /** The page lies ready underneath, in the same scenery, so only what belongs to the menu seems to fade in. */
    let leaving = 0
    const finish = () => {
      if (leaving) return
      cancelAnimationFrame(frame)
      skips.ready(false)
      cover.dataset.leaving = ''
      leaving = window.setTimeout(() => done.current(), FADES)
    }
    const draw = () => {
      const { clientWidth: w, clientHeight: h } = canvas
      const { left: x, top: y, width, height } = picture.getBoundingClientRect()
      const at = { x, y, w: width, h: height }
      back.setTransform(soft, 0, 0, soft, 0, 0)
      vista.draw(back, w, h, at, wayAt(t, motion))
      ctx.setTransform(k, 0, 0, k, 0, 0)
      drawRoad(ctx, w, h, k, t, clamp((waited + t) / APPEAR), slabs, fighter!, at, motion)
    }
    const tick = (now: number) => {
      // A slow first frame doesn't eat the start
      const gap = (now - last) / 1000
      last = now
      // A slow start doesn't eat the first gates. After that it keeps time with its sound, however slow the device
      const passed = Math.min(t < 0.2 ? 0.05 : 0.25, gap)
      if (!begun) {
        // Nothing moves here once the gates are there
        if (waited < APPEAR || stale) {
          waited += passed
          stale = false
          draw()
        }
        frame = requestAnimationFrame(tick)
        return
      }
      t += passed
      if (t > 0.2) {
        pace = pace ? lerp(pace, gap, 0.2) : gap
        if (pace > SLOW && sharp > 0.5) {
          sharp *= 0.7
          pace = 0
          fit()
        }
      }
      const passes = LASTS[motion] * PASSES
      if (!own && !rushed && t > passes - 0.15) {
        rushed = true
        playFile('dash', passes - t)
      }
      draw()
      if (t >= LASTS[motion]) finish()
      else frame = requestAnimationFrame(tick)
    }
    /** Before its time, so its sound goes too. */
    const leave = () => {
      hush()
      silence('dash')
      finish()
    }
    const skips = watchSkips({
      skip: () => {
        leave()
      },
    })
    const begin = () => {
      if (begun || leaving) return
      begun = true
      window.clearTimeout(ask)
      setAsking(false)
      skips.ready(true)
      if (own) hush = playOpening('trial-opening', LASTS.full * PASSES)
    }
    go.current = begin
    const heard = () => soundState() !== 'waiting' || !setIsOn('openings')
    const ask = window.setTimeout(() => !begun && !leaving && setAsking(true), ASKS)
    const unheard = onSound(() => heard() && begin())
    if (heard()) begin()
    draw()
    frame = requestAnimationFrame(tick)
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAsking(false)
        leave()
      } else if (!begun && !QUIET.includes(event.key)) {
        event.preventDefault()
        begin()
      }
    }
    const resize = () => {
      fighter = null
      fit()
      stale = true
    }
    window.addEventListener('keydown', key)
    window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(ask)
      window.clearTimeout(leaving)
      unheard()
      // Its last notes are heard under the menu, unless the visitor goes before that
      if (!leaving) hush()
      skips.stop()
      window.removeEventListener('keydown', key)
      window.removeEventListener('resize', resize)
    }
  }, [blade, motion])

  return (
    <>
      <div ref={ref} className="trial-opening" aria-hidden="true">
        <canvas />
        <canvas />
      </div>
      {asking && (
        <button type="button" className="trial-begin" onClick={() => go.current()}>
          <span>Press anywhere to begin</span>
        </button>
      )}
    </>
  )
}
