import { useEffect, useRef } from 'react'
import { bladeNames, type Blade } from '../../content/sections'
import { clamp, ease, INK, PAPER, seeded, TAU, type Ctx } from '../../powers/kit'
import type { Motion } from '../../powers/motion'
import { watchSkips } from '../../powers/skip'
import { play, playFile, prepare, silence } from '../../sound/sound'
import { mixColor } from './view/art'
import { palettes } from './view/looks'

/** Seconds: the run through the gates, when the cut lands, how long it takes to cross, and the end. */
const CUT = 1.75
const CROSSES = 0.14
const LASTS = 2.6
/** Gates in view at once, and how many are passed on the way. */
const AHEAD = 11
const PASSED = { full: 13, reduced: 3, none: 0 } as const
/** How close a gate comes before it is behind the visitor. */
const NEAREST = 0.22

/** A shrine gate 100 units tall, standing on the ground at (0, 0). */
const BEAMS = 'M-64 -102 C-36 -94 36 -94 64 -102 L61 -89 C34 -84 -34 -84 -61 -89z M-52 -74 H52 V-66 H-52z M-4 -86 H4 V-72 H-4z'
const POSTS = 'M-39 -87 H-31 L-34 0 H-45z M31 -87 H39 L45 0 H34z'
const FEET = 'M-47 0 L-46 -9 H-33 L-32 0z M47 0 L46 -9 H33 L32 0z'

const colors = (Object.keys(bladeNames) as Blade[]).map((blade) => palettes[blade].accent)
const rand = seeded(7)
const streaks = Array.from({ length: 26 }, () => ({ a: rand() * TAU, far: 0.35 + rand() * 0.6, long: 0.1 + rand() * 0.25, at: rand() }))

/** Row after row of gates, each in one blade's color, with the sun of the picked blade behind them. */
const drawRoad = (ctx: Ctx, w: number, h: number, t: number, accent: string, motion: Motion) => {
  const k = clamp(t / CUT)
  const sky = mixColor(accent, '#0c0c10', 0.08)
  const [cx, eye] = [w / 2, h * 0.6]
  const size = Math.min(h * 1.1, w * 1.7) / 100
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

  // Slow at first, then a rush
  const walked = PASSED[motion] * (0.3 * k + 0.7 * k ** 3)
  const first = Math.floor(walked)
  const shown = clamp(t / 0.35)
  const ground = (z: number) => eye + (34 * size) / z
  for (let n = first + AHEAD; n >= first; n--) {
    const z = n + 1.15 - walked
    if (z < NEAREST) continue
    const scale = size / z
    const color = colors[n % colors.length]!
    const near = clamp((AHEAD - z) / 6)
    // A slab of the path in front of every gate
    ctx.globalAlpha = near * shown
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
    ctx.lineJoin = 'round'
    ctx.lineWidth = 1.6
    ctx.strokeStyle = INK
    for (const [path, fill] of [[new Path2D(POSTS), mixColor(color, INK, 0.62)], [new Path2D(BEAMS), mixColor(color, INK, 0.82)], [new Path2D(FEET), '#16161b']] as const) {
      ctx.fillStyle = fill
      ctx.fill(path)
      ctx.stroke(path)
    }
    ctx.restore()
  }
  ctx.globalAlpha = 1

  if (motion !== 'full') return
  const rush = clamp((k - 0.35) / 0.65)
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

/** An endless road of gates, cut in two to uncover the page. Plays once per visit. */
export function Opening({ blade, motion, onDone }: { blade: Blade; motion: Motion; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  }, [onDone])

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx || motion === 'none') {
      done.current()
      return
    }
    prepare(['unsheathe', 'slash-3'])
    const { accent } = palettes[blade]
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
    let drawn = false
    let swung = false
    /** The road as it was when the cut landed. */
    let whole: HTMLCanvasElement | null = null
    const skip = () => done.current()
    const tick = (now: number) => {
      // A slow first frame doesn't eat the start
      t += Math.min(0.05, (now - last) / 1000)
      last = now
      if (t >= LASTS) return skip()
      const { clientWidth: w, clientHeight: h } = canvas
      if (!drawn && t > CUT - 0.65) {
        drawn = true
        play('unsheathe')
      }
      if (!swung && t > CUT - 0.12) {
        swung = true
        playFile('slash-3', CUT - t)
      }
      ctx.setTransform(k, 0, 0, k, 0, 0)
      if (t < CUT) drawRoad(ctx, w, h, t, accent, motion)
      else {
        if (!whole) {
          drawRoad(ctx, w, h, CUT, accent, motion)
          whole = document.createElement('canvas')
          whole.width = canvas.width
          whole.height = canvas.height
          whole.getContext('2d')!.drawImage(canvas, 0, 0)
        }
        const after = t - CUT
        const across = clamp(after / CROSSES)
        const part = clamp((after - CROSSES) / (LASTS - CUT - CROSSES))
        const apart = part ** 1.8
        // The cut climbs from the lower left to the upper right, through the middle
        const angle = -0.42
        const reach = Math.hypot(w, h)
        const [along, away] = [Math.cos(angle), Math.sin(angle)]
        ctx.clearRect(0, 0, w, h)
        if (part === 0) ctx.drawImage(whole, 0, 0, w, h)
        else for (const side of [-1, 1]) {
          ctx.save()
          // Each half slides along the cut a little as it falls away from it
          ctx.translate((-away * side * h * 0.95 + along * side * w * 0.12) * apart, (along * side * h * 0.95 + away * side * w * 0.12) * apart)
          ctx.beginPath()
          ctx.moveTo(w / 2 - along * reach, h / 2 - away * reach)
          ctx.lineTo(w / 2 + along * reach, h / 2 + away * reach)
          ctx.lineTo(w / 2 + along * reach - away * side * reach, h / 2 + away * reach + along * side * reach)
          ctx.lineTo(w / 2 - along * reach - away * side * reach, h / 2 - away * reach + along * side * reach)
          ctx.closePath()
          ctx.save()
          ctx.clip()
          ctx.drawImage(whole, 0, 0, w, h)
          ctx.restore()
          ctx.beginPath()
          ctx.moveTo(w / 2 - along * reach, h / 2 - away * reach)
          ctx.lineTo(w / 2 + along * reach, h / 2 + away * reach)
          ctx.strokeStyle = mixColor(accent, PAPER, 0.35)
          ctx.lineWidth = 3
          ctx.stroke()
          ctx.restore()
        }
        // The blade's path: thin at both ends, gone soon after it has crossed
        const fade = 1 - ease(part * 2.4)
        if (fade > 0.01) {
          ctx.save()
          ctx.translate(w / 2, h / 2)
          ctx.rotate(angle)
          const [from, to] = [-reach * 0.56, -reach * 0.56 + reach * 1.12 * ease(across)]
          for (const [wide, color] of [[16, accent], [7, '#ffffff']] as const) {
            ctx.fillStyle = color
            ctx.beginPath()
            ctx.moveTo(from, 0)
            ctx.quadraticCurveTo((from + to) / 2, -wide * fade, to, 0)
            ctx.quadraticCurveTo((from + to) / 2, wide * fade, from, 0)
            ctx.fill()
          }
          ctx.restore()
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    const skips = watchSkips({
      skip: () => {
        silence('unsheathe')
        silence('slash-3')
        skip()
      },
    })
    skips.ready(true)
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && skip()
    window.addEventListener('keydown', escape)
    window.addEventListener('resize', fit)
    return () => {
      cancelAnimationFrame(frame)
      skips.stop()
      window.removeEventListener('keydown', escape)
      window.removeEventListener('resize', fit)
    }
  }, [blade, motion])

  return <canvas ref={ref} className="trial-opening" aria-hidden="true" />
}
