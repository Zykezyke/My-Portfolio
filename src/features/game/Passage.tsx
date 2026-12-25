import { useEffect, useRef } from 'react'
import type { Blade } from '../../content/sections'
import { clamp, INK, lerp, type Ctx } from '../../powers/kit'
import type { Motion } from '../../powers/motion'
import { isBossLevel } from './rules/levels'
import { drawSun } from './view/art'
import { createBody } from './view/body'
import { blend, drawFigure } from './view/figure'
import { palettes, playerLook } from './view/looks'
import { sprinting, stride } from './view/poses'

/* From one level to the next: a broad stroke of ink sweeps across, the fighter runs on over it, and the
   far side of the stroke uncovers the next place. */

/** Seconds for closing, for running on with everything covered, and for opening. */
const SHUT = 0.5
const COVERED = 0.95
const OPEN = 0.55
/** The fight moves again this long before it can be seen, so its first frames cause no hitch. */
const EARLY = 0.12

interface Props {
  level: number
  /** Said instead of the level, and what is said under it. */
  title?: string
  note?: string
  blade: Blade
  motion: Motion
  /** Nothing of the old level shows any more. */
  onCovered: () => void
  onOpening: () => void
  onDone: () => void
}

const rough = (i: number) => (((i * 7919 + 29) % 97) / 97)
const ease = (k: number) => k * k * (3 - 2 * k)

/** Where one side of the stroke is at this height: it leans, and wavers like a hand's. */
const side = (at: number, y: number, h: number, seed: number) => at + (0.5 - y / h) * h * 0.34 + Math.sin(y * 0.009 + seed) * h * 0.035 + Math.sin(y * 0.031 + seed * 2) * h * 0.012

export function Passage({ level, title, note = isBossLevel(level) ? 'A boss is waiting' : undefined, blade, motion, onCovered, onOpening, onDone }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const calls = useRef({ onCovered, onOpening, onDone })
  useEffect(() => {
    calls.current = { onCovered, onOpening, onDone }
  })

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    const { clientWidth: w, clientHeight: h } = canvas
    const k = Math.min(window.devicePixelRatio || 1, motion === 'full' ? 1.5 : 1)
    canvas.width = Math.round(w * k)
    canvas.height = Math.round(h * k)
    const { accent } = palettes[blade]
    const look = playerLook(blade)
    const body = createBody(look)
    const size = Math.min(h / 270, w / 420)

    /** Everything between the far and the near side of the stroke. Its ends run dry in streaks, the longer the faster it goes. */
    const stroke = (from: number, to: number, seed: number, long: number) => {
      const path = new Path2D()
      for (let y = -4; y <= h + 12; y += 8) path.lineTo(side(to, y, h, seed), y)
      for (let y = h + 12; y >= -4; y -= 8) path.lineTo(side(from, y, h, seed + 4), y)
      path.closePath()
      for (let i = 0; i < 46; i++) {
        const y = ((i + rough(i + seed)) / 46) * h
        const [thick, far] = [h * (0.004 + rough(i * 3 + seed) * 0.013), long * (0.15 + rough(i * 11 + seed) ** 2)]
        for (const x of [side(to, y, h, seed), side(from, y, h, seed + 4)]) {
          // Both ends trail back along the way it came, so the near one is a comb of points
          path.moveTo(x - 12, y - thick)
          path.quadraticCurveTo(x + far * 0.5, y - thick, x + far, y)
          path.quadraticCurveTo(x + far * 0.5, y + thick, x - 12, y + thick)
          path.closePath()
        }
      }
      return path
    }
    const sun = ctx && drawSun(blade)
    const draw = (c: Ctx, t: number, dt: number) => {
      c.setTransform(k, 0, 0, k, 0, 0)
      c.clearRect(0, 0, w, h)
      const [far, reach] = [-0.3 * w - h * 0.2, 1.3 * w + h * 0.2]
      const near = lerp(far, reach, ease(clamp(t / SHUT)))
      const tail = lerp(far, reach, ease(clamp((t - SHUT - COVERED) / OPEN)))
      const long = w * 0.2
      c.fillStyle = accent
      c.fill(stroke(tail - w * 0.05, near + w * 0.05, 3, long))
      const ink = stroke(tail, near, 11, long)
      c.fillStyle = '#121217'
      c.fill(ink)
      c.save()
      c.clip(ink)
      const floor = h * 0.84
      const disc = Math.min(h * 0.92, w * 0.6)
      c.globalAlpha = 0.6
      if (sun) c.drawImage(sun, w / 2 - disc / 2, floor - disc * 0.94, disc, disc)
      c.globalAlpha = 1
      c.fillStyle = INK
      c.fillRect(0, floor, w, h - floor)
      // Dry strokes rushing past, faster the closer they are
      const run = t * w
      for (let i = 0; i < 16; i++) {
        const close = rough(i * 5)
        const streak = w * (0.08 + close * 0.22)
        const x = (((rough(i) * 2 * w - run * (0.5 + close * 1.4)) % (w + streak)) + w + streak) % (w + streak) - streak
        c.fillStyle = i % 5 === 0 ? accent : '#ebe7df'
        c.globalAlpha = 0.07 + close * 0.12
        c.fillRect(x, i % 3 ? floor + 8 + rough(i + 9) * h * 0.14 : h * (0.05 + rough(i + 3) * 0.7), streak, 1.5 + close * 2.5)
      }
      c.globalAlpha = 1
      c.fillStyle = accent
      c.fillRect(0, floor, w, 3)
      // The fighter, all the way across
      const along = clamp(t / (SHUT + COVERED + OPEN))
      const at = (t * 13) % 8
      const step = blend(stride[Math.floor(at)]!, stride[(Math.floor(at) + 1) % 8]!, at % 1)
      const pose = body.follow({ ...step, ...sprinting }, 'run', 0, dt)
      c.translate(lerp(-0.12, 1.12, along) * w, floor + 2)
      c.scale(size, size)
      drawFigure(c, look, pose, body.dress(pose, dt, [-520, 0]))
      c.restore()
    }

    let last = performance.now()
    let [t, frame] = [0, 0]
    let [covered, opening] = [false, false]
    const tick = (now: number) => {
      // The first frame can be stamped earlier than now
      const dt = clamp((now - last) / 1000, 0, 0.05)
      last = now
      t += dt
      if (ctx) draw(ctx, t, dt)
      // The picture is on the screen before the work of the next level holds it up
      if (!covered && t > SHUT + 0.06) {
        covered = true
        calls.current.onCovered()
      }
      if (!opening && t > SHUT + COVERED - EARLY) {
        opening = true
        calls.current.onOpening()
      }
      if (t >= SHUT + COVERED + OPEN) return calls.current.onDone()
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [blade, motion])

  return (
    <div className="trial-passage">
      <canvas ref={ref} aria-hidden="true" />
      <p role="status" style={{ '--shut': `${SHUT * 700}ms`, '--open': `${(SHUT + COVERED) * 1000}ms` } as React.CSSProperties}>
        {title ?? `Level ${level}`}
        {note && <span>{note}</span>}
      </p>
    </div>
  )
}
