import { at, clamp, ease, INK, lerp, mod, paint, seeded, sprite, stamp, TAU, type Box, type Ctx, type Frame, type Scene } from './kit'

/* Tobimune: crow feathers and crows, the owl's watching eyes, and Suzaku's fire.
   It opens with a burst of feathers, out of which the phoenix takes off. */

const RIM = 'rgba(214,208,200,.55)'

const crow = (ctx: Ctx, flap: number) => {
  for (const s of [-1, 1]) {
    ctx.save()
    ctx.scale(1, s * (s > 0 ? 0.72 : 1) * flap)
    paint(ctx, new Path2D('M14 0 C10 -30 -4 -58 -30 -76 L-28 -64 L-42 -70 L-36 -56 L-52 -58 L-42 -44 L-54 -40 L-38 -28 L-20 0z'), INK, RIM, 1.4)
    ctx.restore()
  }
  paint(ctx, new Path2D('M46 -1 L30 -7 C14 -13 -14 -9 -30 -3 L-62 -11 L-56 0 L-62 11 L-30 5 C-12 11 16 9 30 4z'), INK, RIM, 1.4)
}

/** One feathered fire wing, root at the origin, sweeping up and back. */
const fireWing = (ctx: Ctx, flap: number, colors: readonly string[]) => {
  colors.forEach((color, layer) => {
    const size = 1 - layer * 0.24
    for (let i = 0; i < 9; i++) {
      const k = i / 8
      const a = -Math.PI / 2 - 0.62 + k * 2.05 * (0.75 + 0.25 * flap) - (1 - flap) * 0.7
      const reach = (330 - 150 * k) * size
      const x = Math.cos(a + Math.PI * 0) * -reach * 0.82
      const y = Math.sin(a) * reach
      const plume = new Path2D()
      plume.moveTo(26 - k * 34, 0)
      plume.bezierCurveTo(x * 0.1 + 30, y * 0.5, x * 0.55 + 14, y * 0.95, x, y)
      plume.bezierCurveTo(x * 0.6 - 24, y * 0.62, x * 0.3 - 26, y * 0.3, -6 - k * 34, 6)
      paint(ctx, plume, color)
    }
  })
}

const suzaku = (ctx: Ctx, t: number, x: number, y: number, tilt: number, scale: number) =>
  at(ctx, x, y, tilt, scale, () => {
    const flap = 0.5 + 0.5 * Math.sin(t * 4.2)
    const fire = ['#b3261a', '#ec5a22', '#ffb14a'] as const
    // Tail streamers
    for (let i = 0; i < 7; i++) {
      const lane = (i - 3) * 13
      const color = fire[i % 3]!
      ctx.beginPath()
      const point = (k: number, off: number) =>
        [-40 - k * (330 - Math.abs(lane) * 2), lane * (0.5 + k * 1.6) + Math.sin(t * 5 - k * 6 + i) * 22 * k + off * (1 - k) * 9] as const
      for (let j = 0; j <= 14; j++) ctx.lineTo(...point(j / 14, -1))
      for (let j = 14; j >= 0; j--) ctx.lineTo(...point(j / 14, 1))
      ctx.fillStyle = color
      ctx.fill()
    }
    ctx.save()
    ctx.scale(0.9, 0.55)
    ctx.globalAlpha *= 0.85
    ctx.scale(1, -1)
    fireWing(ctx, flap, fire)
    ctx.restore()
    fireWing(ctx, flap, fire)
    paint(ctx, new Path2D('M104 -34 L84 -42 C74 -52 58 -50 52 -38 C44 -22 24 -20 -6 -16 C-34 -10 -52 0 -58 6 C-30 20 14 20 42 4 C58 -4 68 -16 76 -26z'), '#ec5a22')
    paint(ctx, new Path2D('M84 -36 C72 -44 62 -40 58 -30 C50 -14 26 -10 0 -8 C-16 -4 -30 2 -36 6 C-10 12 20 8 40 -4 C54 -12 62 -22 84 -30z'), '#ffb14a')
    paint(ctx, new Path2D('M66 -48 C58 -66 42 -72 30 -70 C44 -62 48 -54 52 -42z M74 -50 C72 -70 60 -82 48 -84 C58 -74 60 -62 60 -46z'), '#ffb14a')
    paint(ctx, new Path2D('M72 -38 L82 -36 L74 -32z'), INK)
  })

const owlEyes = (ctx: Ctx, box: Box, t: number, pointer: Frame['pointer'], grown: number) => {
  const r = Math.min(box.w * 0.235, box.h * 0.42)
  const cy = box.y + box.h / 2
  // Slow opening, then a blink every few seconds
  const blink = mod(t, 5.2)
  const lid = ease(grown * 1.4) * (blink < 0.32 ? Math.abs(blink / 0.16 - 1) : 1)
  for (const s of [-1, 1]) {
    const cx = box.x + box.w / 2 + s * r * 1.14
    const rand = seeded(s + 9)
    for (let ring = 2; ring >= 0; ring--) {
      const count = 26
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + ring * 0.12
        const reach = r * (1.18 + ring * 0.17 + rand() * 0.1)
        at(ctx, cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9, a, 1, () => {
          const l = reach - r * 0.9
          const f = new Path2D()
          f.moveTo(0, -r * 0.09)
          f.quadraticCurveTo(l * 0.9, -r * 0.09, l + 4, 0)
          f.quadraticCurveTo(l * 0.9, r * 0.09, 0, r * 0.09)
          paint(ctx, f, INK, 'rgba(214,208,200,.38)', 1)
        })
      }
    }
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, TAU)
    ctx.fillStyle = INK
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(cx, cy, r * 0.92, Math.max(0.5, r * 0.92 * lid), 0, 0, TAU)
    ctx.clip()
    const iris = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 0.92)
    iris.addColorStop(0, '#ffe98a')
    iris.addColorStop(0.6, '#f0c02e')
    iris.addColorStop(1, '#a86a10')
    ctx.fillStyle = iris
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
    ctx.strokeStyle = 'rgba(120,70,8,.45)'
    ctx.lineWidth = 1.4
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * r * 0.56, cy + Math.sin(a) * r * 0.56)
      ctx.lineTo(cx + Math.cos(a + 0.05) * r * 0.9, cy + Math.sin(a + 0.05) * r * 0.9)
      ctx.stroke()
    }
    const dx = pointer.x < -999 ? Math.sin(t * 0.7) * 200 : pointer.x - cx
    const dy = pointer.x < -999 ? 40 : pointer.y - cy
    const d = Math.hypot(dx, dy) || 1
    const look = Math.min(1, d / 260) * r * 0.26
    const px = cx + (dx / d) * look
    const py = cy + (dy / d) * look
    ctx.fillStyle = INK
    ctx.beginPath()
    ctx.arc(px, py, r * 0.44, 0, TAU)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,.9)'
    ctx.beginPath()
    ctx.arc(px - r * 0.15, py - r * 0.17, r * 0.09, 0, TAU)
    ctx.fill()
    ctx.restore()
  }
}

export const createBirds = (): Scene => {
  const feather = sprite(120, (ctx) => {
    paint(ctx, new Path2D('M-56 6 C-34 -14 6 -24 40 -14 L30 -10 L46 -10 C52 -6 56 -2 57 1 C44 12 12 16 -8 12 L-14 5 L-16 13 C-32 13 -46 10 -56 6z'), INK, RIM, 1.6)
    ctx.strokeStyle = RIM
    ctx.lineWidth = 1
    ctx.stroke(new Path2D('M-59 7 C-30 2 20 -4 54 0 M-20 2 L-8 -12 M0 -1 L14 -15 M-6 0 L4 10 M20 -2 L30 8'))
  })

  return ({ ctx, t, box, grown, age, h, pointer, anchor }: Frame) => {
    const owl = anchor('owl')
    if (owl && owl.w > 0) owlEyes(ctx, owl, t, pointer, grown)

    // Feathers riding the wind
    const rand = seeded(23)
    const count = Math.round(clamp(box.w / 34, 14, 40))
    for (let i = 0; i < count; i++) {
      const size = 34 + rand() * 62
      const fall = 26 + rand() * 46
      const y = box.y + mod(rand() * box.h + t * fall, box.h)
      const x = mod(rand() * box.w - t * (18 + rand() * 40) + Math.sin(t * 0.9 + i) * 46, box.w + 120) - 60
      if (y < -80 || y > h + 80) continue
      stamp(ctx, feather, x, y, size, Math.sin(t * 0.8 + i * 2) * 0.9 + i, 1, 0.45 + 0.55 * Math.abs(Math.cos(t * 1.1 + i)))
    }

    // The opening burst: feathers thrown out from the owl's gaze
    if (owl && age > 0 && age < 2.6) {
      const r = seeded(4)
      const [cx, cy] = owl.w > 0 ? [owl.x + owl.w / 2, owl.y + owl.h / 2] : [box.w * 0.7, box.y + 200]
      for (let i = 0; i < 70; i++) {
        const a = r() * TAU
        const reach = (160 + r() * 900) * ease(age / 2.2)
        stamp(ctx, feather, cx + Math.cos(a) * reach, cy + Math.sin(a) * reach * 0.75 + age ** 2 * 26, 46 + r() * 70, a + age * (r() - 0.5) * 5, clamp((2.6 - age) * 1.3))
      }
    }

    // A murder of crows crosses every so often
    const flight = mod(t, 9) / 6.2
    if (flight < 1) {
      for (let i = 0; i < 7; i++) {
        const lag = flight * 1.35 - i * 0.045
        const x = lerp(-160, box.w + 160, lag)
        const lane = [0, -46, 40, -96, 84, -18, 132][i]!
        const y = box.y + box.h * lerp(0.52, 0.1, clamp(lag)) + lane + Math.sin(t * 2 + i) * 10
        at(ctx, x, y, -0.35, 0.62 + (i % 3) * 0.14, () => crow(ctx, 0.35 + 0.65 * Math.sin(t * 9 + i * 1.7)))
      }
    }

    // Suzaku sweeps up across whatever part of the section is on screen, trailing embers
    const cycle = 12
    const lap = (age > 59 ? 3 : mod(age - 0.7, cycle)) / 7.5
    const path = (k: number) =>
      [lerp(box.w + 420, -520, k), clamp(h * lerp(0.86, 0.2, k), box.y + 190, box.y + box.h - 120) + Math.sin(k * 9) * 26] as const
    const scale = clamp(box.w / 1250, 0.5, 1.05)
    for (let i = 0; i < 90; i++) {
      const born = rand() * 0.95
      const life = (lap - born) * 7.5
      if (life < 0 || life > 2.6) continue
      const [x, y] = path(born)
      const fade = 1 - life / 2.6
      ctx.fillStyle = ['#ffcf6b', '#ff8a34', '#e2401f'][i % 3]!
      ctx.globalAlpha = fade
      ctx.beginPath()
      ctx.arc(x + (rand() - 0.5) * 130 + life * 24, y + (rand() - 0.5) * 120 - life * 46 + Math.sin(life * 5 + i) * 8, (1.5 + rand() * 4) * fade, 0, TAU)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    if (lap < 1) {
      const [x, y] = path(lap)
      const [nx, ny] = path(lap + 0.01)
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(-1, 1)
      suzaku(ctx, t, 0, 0, clamp(Math.atan2(ny - y, x - nx), -0.6, 0.6), scale)
      ctx.restore()
    }
  }
}
