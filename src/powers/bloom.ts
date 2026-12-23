import { at, clamp, crescent, ease, mod, paint, seeded, sprite, stamp, TAU, type Ctx, type Frame, type Scene } from './kit'

/* Koyoi: one giant white lily opening, petals on the wind, and pink mimosa whose
   leaves fold shut. It opens with a slash that bursts into the flower. */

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
        lilyPetal(ctx, r * (0.5 + 0.5 * open) * breathe, r * (back ? 0.27 : 0.33) * (0.35 + 0.65 * open), r * 0.12 * Math.sin(t * 0.8 + i), back ? '#cfcac8' : '#e6e1de', back ? '#e2dedb' : '#f8f5f1'),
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

export const createBloom = (): Scene => {
  const puff = sprite(120, (ctx) => {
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
  })

  return ({ ctx, t, box, grown, age, h, anchor }: Frame) => {
    const small = clamp(box.w / 1200, 0.55, 1)
    const bed = anchor('lily')
    if (bed) {
      const r = Math.min(330, bed.w * 0.82, bed.h * 0.82)
      const open = ease((age - 0.35) / 1.9)
      at(ctx, bed.x + bed.w * 0.55, bed.y + bed.h * 0.5, -0.12 + Math.sin(t * 0.35) * 0.09, 1, () => giantLily(ctx, r, open, t))
    }

    if (bed && age > 0 && age < 1.9) {
      const [cx, cy] = [bed.x + bed.w * 0.55, bed.y + bed.h * 0.5]
      const cut = clamp(age / 0.35)
      const fade = clamp((1.1 - age) / 0.75)
      ctx.globalAlpha = fade
      at(ctx, cx, cy, -0.5, 1, () => paint(ctx, crescent(box.w * 1.7 * ease(cut), 26 * fade, -46), '#fffaf4', '#f3a6c5', 2))
      ctx.globalAlpha = 1
      const r = seeded(19)
      for (let i = 0; i < 80; i++) {
        const a = r() * TAU
        const reach = (120 + r() * 1000) * ease((age - 0.25) / 1.6)
        if (age < 0.25) break
        ctx.globalAlpha = clamp((1.9 - age) * 1.6)
        at(ctx, cx + Math.cos(a) * reach, cy + Math.sin(a) * reach * 0.8, a + age * 3, 0.8 + r(), () =>
          paint(ctx, new Path2D('M0 15 C-13 4 -11 -12 0 -20 C11 -12 13 4 0 15z'), i % 4 ? '#f3f0ea' : '#f3a6c5'),
        )
      }
      ctx.globalAlpha = 1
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
    for (let i = 0; i < 46; i++) {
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
}
