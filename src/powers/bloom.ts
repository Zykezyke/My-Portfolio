import { at, clamp, ease, mod, paint, seeded, sprite, stamp, TAU, type Cover, type Ctx, type Frame, type Power } from './kit'

/* Koyoi: one giant white lily opening, petals on the wind, and pink mimosa whose
   leaves fold shut. It opens with a pink mimosa that swells, pops, and clears as smoke. */

const lilyPetal = (ctx: Ctx, length: number, width: number, curl: number, shade: string, light: string) => {
  const p = new Path2D()
  p.moveTo(0, 0)
  p.bezierCurveTo(-width * 0.9, -length * 0.22, -width * 1.15, -length * 0.66, -width * 0.32, -length * 0.93)
  p.quadraticCurveTo(-width * 0.1 + curl * 0.5, -length * 0.99, curl, -length * 1.05)
  p.quadraticCurveTo(width * 0.24, -length * 0.98, width * 0.36, -length * 0.9)
  p.bezierCurveTo(width * 1.15, -length * 0.62, width * 0.9, -length * 0.22, 0, 0)
  const g = ctx.createLinearGradient(0, 0, 0, -length)
  g.addColorStop(0, '#a9b27c')
  g.addColorStop(0.22, shade)
  g.addColorStop(0.7, light)
  g.addColorStop(1, light)
  ctx.fillStyle = g
  ctx.fill(p)
  ctx.strokeStyle = 'rgba(120,110,125,.55)'
  ctx.lineWidth = 1.5
  ctx.stroke(p)
  ctx.strokeStyle = 'rgba(150,140,150,.4)'
  ctx.lineWidth = 1.3
  for (const s of [-0.55, -0.28, 0, 0.28, 0.55]) {
    ctx.beginPath()
    ctx.moveTo(s * width * 0.2, -length * 0.12)
    ctx.bezierCurveTo(s * width * 1.1, -length * 0.35, s * width * 1.1, -length * 0.65, s * width * 0.3 + curl * 0.4, -length * (0.93 - Math.abs(s) * 0.12))
    ctx.stroke()
  }
}

const giantLily = (ctx: Ctx, r: number, open: number, t: number) => {
  for (const back of [true, false])
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + (back ? Math.PI / 3 : 0)
      const breathe = 1 + 0.03 * Math.sin(t * 1.1 + i + (back ? 2 : 0))
      at(ctx, 0, 0, a * (0.35 + 0.65 * open), 1, () =>
        lilyPetal(ctx, r * (0.5 + 0.5 * open) * breathe * (0.98 - 0.17 * Math.cos(a)), r * (back ? 0.27 : 0.33) * (0.35 + 0.65 * open), r * 0.12 * Math.sin(t * 0.8 + i), back ? '#cfcac8' : '#e6e1de', back ? '#e2dedb' : '#f8f5f1'),
      )
    }
  for (let i = 0; i < 6; i++) {
    at(ctx, 0, 0, (i / 6) * TAU + 0.52 + Math.sin(t + i) * 0.04, open, () => {
      paint(ctx, new Path2D(`M0 0 Q${r * 0.07} ${-r * 0.24} ${r * 0.02} ${-r * 0.44}`), undefined, '#c5cc92', r * 0.014)
      at(ctx, r * 0.02, -r * 0.45, 0.3, r / 100, () => paint(ctx, new Path2D('M-7 -2 C-3 -5 4 -4 7 0 C4 4 -4 4 -7 -2z'), '#c8772a', '#8a4a14', 0.6))
    })
  }
}

/** A mimosa branch from the origin, growing along +x, with puffballs and folding leaves. */
const mimosa = (ctx: Ctx, puff: HTMLCanvasElement, length: number, t: number, grown: number, seed: number) => {
  const rand = seeded(seed)
  const along = (k: number) => [k * length, -Math.sin(k * 2.2) * length * 0.2 + Math.sin(t * 0.8 + k * 3 + seed) * 9 * k] as const
  ctx.strokeStyle = '#4d5b45'
  ctx.lineWidth = 4
  ctx.beginPath()
  for (let i = 0; i <= 20; i++) ctx.lineTo(...along((i / 20) * grown))
  ctx.stroke()
  for (let i = 0; i < 9; i++) {
    const k = 0.14 + i * 0.1
    if (k > grown) break
    const [x, y] = along(k)
    const s = i % 2 ? 1 : -1
    // Each leaf folds in turn, like touched mimosa
    const fold = clamp(Math.sin(t * 0.9 - i * 0.55 + seed) * 2.2, 0, 1)
    at(ctx, x, y, s * (0.95 - k * 0.3), 1, () => {
      const leaf = 78 * (1.1 - k * 0.45)
      paint(ctx, new Path2D(`M0 0 H${leaf}`), undefined, '#5d7053', 2)
      for (let j = 1; j <= 9; j++)
        for (const side of [-1, 1])
          at(ctx, (j / 9.5) * leaf, 0, side * (1.25 - fold * 1.12), 1, () => {
            ctx.fillStyle = j % 2 ? '#6f8a62' : '#7f9b70'
            ctx.beginPath()
            ctx.ellipse(10, 0, 11, 3.6, 0, 0, TAU)
            ctx.fill()
          })
    })
    const px = x + (rand() - 0.5) * 26
    const py = y - s * (24 + rand() * 32)
    paint(ctx, new Path2D(`M${x} ${y} Q${x} ${(y + py) / 2} ${px} ${py}`), undefined, '#5d7053', 2)
    stamp(ctx, puff, px, py, (48 + rand() * 30) * ease((grown - k) * 5) * (1 + 0.05 * Math.sin(t * 1.7 + i)), t * 0.12 + i)
  }
}

/** A mimosa flower: threads tipped with pollen. */
const drawPuff = (ctx: Ctx) => {
  const rand = seeded(5)
  for (let i = 0; i < 130; i++) {
    const a = rand() * TAU
    const r = 34 + rand() * 20
    ctx.strokeStyle = ['#f3a6c5', '#e57fab', '#fbd0e0'][i % 3]!
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    ctx.stroke()
    ctx.fillStyle = '#fff0c4'
    ctx.beginPath()
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 1.7, 0, TAU)
    ctx.fill()
  }
  ctx.fillStyle = '#d9689a'
  ctx.beginPath()
  ctx.arc(0, 0, 13, 0, TAU)
  ctx.fill()
}

const POP = 0.75

export const createBloom = (): Power => {
  const puff = sprite(120, drawPuff)
  const bigPuff = sprite(120, drawPuff, 7)
  const smoke = ['247,198,218', '253,238,244', '240,163,194'].map((color, n) =>
    sprite(200, (ctx) => {
      const rand = seeded(n + 40)
      for (let i = 0; i < 12; i++) {
        const [x, y, r] = [(rand() - 0.5) * 95, (rand() - 0.5) * 80, 26 + rand() * 24]
        const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, 0, x, y, r)
        g.addColorStop(0, `rgba(${color},.85)`)
        g.addColorStop(0.55, `rgba(${color},.5)`)
        g.addColorStop(1, `rgba(${color},0)`)
        ctx.fillStyle = g
        ctx.fillRect(x - r, y - r, r * 2, r * 2)
      }
    }),
  )

  const opening = ({ ctx, t, age, w, h, top, bottom, cx, cy }: Cover) => {
    const far = Math.hypot(w, h) / 2
    const burst = Math.max(0, age - POP)
    const clear = ease(burst / 1.1) * far * 1.7
    const night = ctx.createRadialGradient(cx, cy, 0, cx, cy, far)
    night.addColorStop(0, '#7c3557')
    night.addColorStop(1, '#2a1522')
    ctx.fillStyle = night
    ctx.fillRect(0, 0, w, h)
    if (burst > 0) {
      const hole = ctx.createRadialGradient(cx, cy, clear * 0.45, cx, cy, clear)
      hole.addColorStop(0, '#000')
      hole.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = hole
      ctx.fillRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'source-over'
    }
    const size = Math.min(w, bottom - top) * 0.92
    if (burst === 0) {
      // Swells with a tremble just before it goes
      const swell = 0.3 + 0.7 * ease(age / POP) + Math.sin(age * 46) * 0.018 * clamp(age / POP)
      stamp(ctx, bigPuff, cx, cy, size * swell, t * 0.2)
      return
    }
    const rand = seeded(83)
    for (let i = 0; i < 64; i++) {
      const a = rand() * TAU
      const reach = size * 0.12 + ease(burst / 1.4) * far * (0.15 + rand() * 1.05)
      const grow = size * (0.4 + rand() * 0.45) * (0.5 + burst * 0.9)
      const fade = clamp((1.45 - burst) / (0.6 + rand() * 0.7))
      stamp(ctx, smoke[i % 3]!, cx + Math.cos(a) * reach, cy + Math.sin(a) * reach * 0.8 - burst ** 2 * 50, grow, burst * (rand() - 0.5), fade * 0.92, 0.85)
    }
    // The flower's threads fly out like a firework
    for (let i = 0; i < 130; i++) {
      const a = rand() * TAU
      const reach = size * 0.3 + ease(burst / 1.1) * far * (0.25 + rand() * 0.9)
      const tail = 60 * clamp(1 - burst)
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const drop = burst ** 2 * 90
      ctx.globalAlpha = clamp((1.3 - burst) * 1.6)
      ctx.strokeStyle = ['#ff9cc6', '#e57fab', '#fbd0e0'][i % 3]!
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(cx + c * (reach - tail), cy + s * (reach - tail) + drop * 0.8)
      ctx.lineTo(cx + c * reach, cy + s * reach + drop)
      ctx.stroke()
      ctx.fillStyle = '#fff0c4'
      ctx.beginPath()
      ctx.arc(cx + c * reach, cy + s * reach + drop, 3, 0, TAU)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  const scene = ({ ctx, t, box, grown, age, h, density, anchor }: Frame) => {
    const small = clamp(box.w / 1200, 0.55, 1)
    const bed = anchor('lily')
    if (bed) {
      // Hangs from the top of the section, face tipped down over the page
      const r = Math.min(470, box.w * 0.46)
      const open = ease((age - POP) / 2)
      const nod = 0.88 + 0.05 * Math.sin(t * 0.5)
      ctx.save()
      ctx.translate(bed.x + bed.w * 0.52, bed.y + bed.h * 0.4)
      ctx.rotate(-0.12 + Math.sin(t * 0.35) * 0.07)
      ctx.scale(1, nod)
      giantLily(ctx, r, open, t)
      ctx.restore()
    }

    // Branches reach in from both edges of the timeline
    ctx.save()
    ctx.translate(box.w + 12, box.y + box.h * 0.62)
    ctx.scale(-small, small)
    mimosa(ctx, puff, 400, t, grown, 3)
    ctx.restore()
    at(ctx, -14, box.y + box.h * 0.9, -0.5, small, () => mimosa(ctx, puff, 330, t, grown, 8))
    ctx.save()
    ctx.translate(box.w + 12, box.y + box.h * 0.9)
    ctx.scale(-small, small)
    ctx.rotate(-0.35)
    mimosa(ctx, puff, 340, t, grown, 14)
    ctx.restore()

    const rand = seeded(61)
    for (let i = 0; i < 18 * density; i++) {
      const y = box.y + mod(rand() * box.h + t * (30 + rand() * 44), box.h)
      const x = mod(rand() * box.w - t * (44 + rand() * 70) + Math.sin(t + i) * 34, box.w + 80) - 40
      const size = 0.55 + rand() * 0.95
      if (y < -40 || y > h + 40) continue
      at(ctx, x, y, t * 0.9 + i, size, () => {
        ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(t * 1.3 + i)))
        paint(ctx, new Path2D('M0 15 C-13 4 -11 -12 0 -20 C11 -12 13 4 0 15z'), i % 5 ? '#f3f0ea' : '#f3a6c5', 'rgba(120,110,125,.5)', 1)
      })
    }
  }
  return { scene, opening, lasts: 2.3 }
}
