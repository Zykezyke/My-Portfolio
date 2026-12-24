import { useEffect, useLayoutEffect, useRef } from 'react'
import { bladeNames, type Blade } from '../../content/sections'
import { clamp, INK, lerp, PAPER, seeded, TAU, type Ctx } from '../../powers/kit'
import type { Motion } from '../../powers/motion'
import { watchSkips } from '../../powers/skip'
import { playFile, prepare, silence } from '../../sound/sound'
import { mixColor } from './view/art'
import { palettes } from './view/looks'

/** Seconds from the first gate to the menu. */
const LASTS = { full: 3, reduced: 2.2, none: 0 } as const
/** Gates in view at once, and which one the menu waits behind. */
const AHEAD = 11
const FINAL = { full: 12, reduced: 3, none: 0 } as const
/** How far off the first gate is, and how close one comes before it is behind the visitor. */
const FIRST = 1.15
const NEAREST = 0.1
/** How high the visitor's eyes are, with gates 100 tall, and where on the screen the horizon lies. */
const EYES = 34
const HORIZON = 0.6

/** A shrine gate 100 units tall, standing on the ground at (0, 0). */
const BEAMS = 'M-64 -102 C-36 -94 36 -94 64 -102 L61 -89 C34 -84 -34 -84 -61 -89z M-52 -74 H52 V-66 H-52z M-4 -86 H4 V-72 H-4z'
const POSTS = 'M-39 -87 H-31 L-34 0 H-45z M31 -87 H39 L45 0 H34z'
const FEET = 'M-47 0 L-46 -9 H-33 L-32 0z M47 0 L46 -9 H33 L32 0z'

/** What can be seen through a gate: between its posts, under the lower beam. */
const HOLE = 'M-31.5 -67 H31.5 L35 0 H-35z'
const INSIDE = { half: 31, high: 66 }

const colors = (Object.keys(bladeNames) as Blade[]).map((blade) => palettes[blade].accent)
const rand = seeded(7)
const streaks = Array.from({ length: 26 }, () => ({ a: rand() * TAU, far: 0.35 + rand() * 0.6, long: 0.1 + rand() * 0.25, at: rand() }))

/** How large the gates are drawn, one gate away. */
const sizeOf = (w: number, h: number) => Math.min(h * 1.1, w * 1.7) / 100

/** How far the final gate is after `t` seconds. It ends just past the edges of the screen. */
const finalGate = (w: number, h: number, t: number, motion: Motion) => {
  const size = sizeOf(w, h)
  const end = 0.92 * Math.min((INSIDE.half * size) / (w / 2), ((INSIDE.high - EYES) * size) / (h * HORIZON), (EYES * size) / (h * (1 - HORIZON)))
  const k = clamp(t / LASTS[motion])
  // Gathers speed, then lets go of it on the way in
  return lerp(FINAL[motion] + FIRST, end, k * k * (3 - 2 * k))
}

/** Where the menu is: behind the final gate, as large as the view through it, until it fills the screen. */
const menuAt = (w: number, h: number, t: number, motion: Motion) => {
  const size = sizeOf(w, h)
  const fills = (z: number) => {
    const view = 1.1 * Math.max((INSIDE.half * 2 * size) / z / w, (INSIDE.high * size) / z / h)
    // Follows the gate, then slows to a stop at full size
    return view / (1 + view ** 8) ** (1 / 8)
  }
  const z = finalGate(w, h, t, motion)
  const scale = Math.min(1, fills(z) / fills(finalGate(w, h, LASTS[motion], motion)))
  const middle = h * HORIZON + ((EYES - INSIDE.high / 2) * size) / z
  return { scale, y: lerp(middle, h / 2, scale) }
}

/** Row after row of gates, each in one blade's color, with the sun of the picked blade behind them. */
const drawRoad = (ctx: Ctx, w: number, h: number, t: number, accent: string, motion: Motion) => {
  const last = FINAL[motion]
  const away = finalGate(w, h, t, motion)
  const walked = last + FIRST - away
  const k = walked / (last + FIRST)
  const sky = mixColor(accent, '#0c0c10', 0.08)
  const [cx, eye] = [w / 2, h * HORIZON]
  const size = sizeOf(w, h)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  const sun = Math.min(w, h) * (0.15 + 0.13 * k * k)
  const glow = ctx.createRadialGradient(cx, eye - sun * 0.7, sun * 0.6, cx, eye - sun * 0.7, sun * 3.4)
  glow.addColorStop(0, mixColor(accent, sky, 0.42))
  glow.addColorStop(1, sky)
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = mixColor(accent, PAPER, 0.72)
  ctx.beginPath()
  ctx.arc(cx, eye - sun * 0.7, sun, 0, TAU)
  ctx.fill()
  ctx.fillStyle = mixColor(accent, '#0c0c10', 0.05)
  ctx.fillRect(0, eye, w, h - eye)

  const first = Math.max(0, Math.floor(walked - FIRST))
  const shown = clamp(t / 0.35)
  const ground = (z: number) => eye + (EYES * size) / z
  for (let n = Math.min(last, first + AHEAD); n >= first; n--) {
    const z = n + FIRST - walked
    if (z < NEAREST) continue
    const scale = size / z
    const color = colors[n % colors.length]!
    // A slab of the path in front of every gate
    ctx.globalAlpha = clamp((AHEAD - z) / 6) * shown
    const [back, front] = [z + 0.3, Math.max(NEAREST, z - 0.38)]
    ctx.fillStyle = mixColor(color, sky, 0.16)
    ctx.beginPath()
    ctx.moveTo(cx - (22 * size) / back, ground(back))
    ctx.lineTo(cx + (22 * size) / back, ground(back))
    ctx.lineTo(cx + (22 * size) / front, ground(front))
    ctx.lineTo(cx - (22 * size) / front, ground(front))
    ctx.fill()
    ctx.save()
    ctx.translate(cx, ground(z))
    ctx.scale(scale, scale)
    if (n === last) {
      // Nothing is painted here, so the page itself shows through
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fill(new Path2D(HOLE))
      ctx.globalCompositeOperation = 'source-over'
    }
    ctx.lineJoin = 'round'
    ctx.lineWidth = 1.6
    ctx.strokeStyle = INK
    for (const [path, fill] of [[POSTS, mixColor(color, INK, 0.62)], [BEAMS, mixColor(color, INK, 0.82)], [FEET, '#16161b']] as const) {
      const shape = new Path2D(path)
      ctx.fillStyle = fill
      ctx.fill(shape)
      ctx.stroke(shape)
    }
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

/** An endless road of gates, with the menu waiting behind the final one. Plays once per visit. */
export function Opening({ blade, motion, onDone }: { blade: Blade; motion: Motion; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  }, [onDone])

  // Before the first paint, or the page would flash through
  useLayoutEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx || motion === 'none') {
      done.current()
      return
    }
    prepare(['dash'])
    const { accent } = palettes[blade]
    // The page's own content, so what is seen through the gate is what the visitor arrives at
    const menu = document.getElementById('main')!
    let k = 1
    const fit = () => {
      const { clientWidth: w, clientHeight: h } = canvas
      k = Math.min(window.devicePixelRatio || 1, motion === 'full' ? 1.5 : 1, Math.sqrt(2.6e6 / Math.max(1, w * h)))
      canvas.width = Math.round(w * k)
      canvas.height = Math.round(h * k)
    }
    fit()
    let frame = 0
    let last = performance.now()
    let t = 0
    let rushed = false
    const finish = () => done.current()
    const draw = () => {
      const { clientWidth: w, clientHeight: h } = canvas
      const { scale, y } = menuAt(w, h, t, motion)
      const [left, top] = [menu.offsetLeft, menu.offsetTop - window.scrollY]
      menu.style.transform = `translate(${(w / 2 - left) * (1 - scale)}px, ${y - h / 2 + (h / 2 - top) * (1 - scale)}px) scale(${scale})`
      ctx.setTransform(k, 0, 0, k, 0, 0)
      ctx.clearRect(0, 0, w, h)
      drawRoad(ctx, w, h, t, accent, motion)
    }
    const tick = (now: number) => {
      // A slow first frame doesn't eat the start
      t += Math.min(0.05, (now - last) / 1000)
      last = now
      if (t >= LASTS[motion]) return finish()
      const passes = LASTS[motion] * 0.86
      if (!rushed && t > passes - 0.15) {
        rushed = true
        playFile('dash', passes - t)
      }
      draw()
      frame = requestAnimationFrame(tick)
    }
    menu.classList.add('trial-behind')
    draw()
    frame = requestAnimationFrame(tick)
    const skips = watchSkips({
      skip: () => {
        silence('dash')
        finish()
      },
    })
    skips.ready(true)
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && finish()
    window.addEventListener('keydown', escape)
    window.addEventListener('resize', fit)
    return () => {
      cancelAnimationFrame(frame)
      menu.classList.remove('trial-behind')
      menu.style.transform = ''
      skips.stop()
      window.removeEventListener('keydown', escape)
      window.removeEventListener('resize', fit)
    }
  }, [blade, motion])

  return <canvas ref={ref} className="trial-opening" aria-hidden="true" />
}
