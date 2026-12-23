import { at, clamp, curlCloud, ease, lerp, mod, paint, seeded, sprite, stamp, TAU, type Box, type Ctx, type Cover, type Frame, type Power } from './kit'

/* Kuregumo: a cloud dragon, white smoke, blue lightning and frosty ice.
   It opens under a storm cloud. One huge strike splits it, and sparks, rain and cloud stay. */

const dragonJaw = 'M-34 12 C-14 22 8 22 40 11 L46 16 C34 27 4 34 -30 26z'
const dragonHead =
  'M-38 -14 C-22 -36 6 -36 20 -24 C32 -26 40 -23 45 -17 C54 -17 63 -12 65 -5 C61 2 50 5 38 4 L30 10 L24 4 L16 10 L10 5 C-2 10 -18 14 -38 14z'
const horns = 'M-14 -26 C-28 -48 -50 -54 -76 -50 C-56 -44 -44 -34 -30 -18z M-4 -30 C-14 -52 -32 -64 -52 -66 C-36 -56 -26 -44 -20 -26z'

const bolt = (ctx: Ctx, seed: number, from: [number, number], to: [number, number], depth: number, width: number) => {
  const rand = seeded(seed)
  const count = 13
  const line = new Path2D()
  line.moveTo(...from)
  for (let i = 1; i <= count; i++) {
    const k = i / count
    const x = lerp(from[0], to[0], k) + (i < count ? (rand() - 0.5) * 74 * (depth + 1) * 0.5 : 0)
    const y = lerp(from[1], to[1], k)
    line.lineTo(x, y)
    if (depth > 0 && i > 1 && rand() > (depth > 1 ? 0.5 : 0.74))
      bolt(ctx, seed * 31 + i, [x, y], [x + (rand() - 0.5) * 260, y + 60 + rand() * 120], depth - 1, width * 0.5)
  }
  ctx.lineJoin = 'miter'
  paint(ctx, line, undefined, 'rgba(76,150,232,.22)', width * 7)
  paint(ctx, line, undefined, 'rgba(120,190,255,.75)', width * 2.4)
  paint(ctx, line, undefined, '#eef6ff', width)
}

const iceField = (ctx: Ctx, box: Box, floor: Frame['floor'], grown: number, t: number) => {
  const rand = seeded(41)
  const count = Math.round(box.w / 38)
  for (let i = 0; i < count; i++) {
    const k = i / (count - 1)
    // Tall at both edges, low in the middle
    const tall = 46 + 200 * Math.abs(k * 2 - 1) ** 1.6 + rand() * 70
    const height = tall * ease(grown * 1.6 - rand() * 0.6)
    const x = k * box.w
    const lean = (k - 0.5) * 60 + (rand() - 0.5) * 60
    const half = 16 + rand() * 20
    const notch = 0.35 + rand() * 0.3
    const base = floor(x) + 6
    const tip: [number, number] = [x + lean, base - height]
    const left = new Path2D()
    left.moveTo(x - half, base)
    left.lineTo(x - half * 0.95 + lean * notch, base - height * notch)
    left.lineTo(x - half * 0.5 + lean * notch, base - height * (notch + 0.02))
    left.lineTo(...tip)
    left.lineTo(x + half * 0.2, base)
    const right = new Path2D()
    right.moveTo(x + half * 0.2, base)
    right.lineTo(...tip)
    right.lineTo(x + half * 0.55 + lean * notch, base - height * (notch + 0.12))
    right.lineTo(x + half * 0.95 + lean * notch, base - height * notch)
    right.lineTo(x + half, base)
    paint(ctx, left, 'rgba(208,243,248,.9)', 'rgba(38,84,104,.6)', 1)
    paint(ctx, right, 'rgba(112,188,210,.9)', 'rgba(38,84,104,.6)', 1)
    if ((i + Math.floor(t * 1.4)) % 7 === 0) {
      const glint = Math.sin(mod(t * 1.4, 1) * Math.PI)
      ctx.globalAlpha = glint
      at(ctx, tip[0], tip[1] + 8, 0, 1, () => {
        const star = new Path2D('M0 -11 L2 -2 L11 0 L2 2 L0 11 L-2 2 L-11 0 L-2 -2z')
        paint(ctx, star, '#ffffff')
      })
      ctx.globalAlpha = 1
    }
  }
}

const rain = (ctx: Ctx, box: Box, t: number, strength: number) => {
  const rand = seeded(77)
  const drops = new Path2D()
  for (let i = 0; i < Math.round(box.w / 6); i++) {
    const speed = 620 + rand() * 420
    const k = mod(rand() * box.h + t * speed, box.h)
    const x = mod(rand() * box.w - k * 0.14, box.w)
    const l = 14 + rand() * 24
    drops.moveTo(x, box.y + k)
    drops.lineTo(x - l * 0.14, box.y + k + l)
  }
  paint(ctx, drops, undefined, `rgba(176,212,236,${0.6 * strength})`, 1.5)
}

/** Short arcs that crackle in place, moving on several times a second. */
const sparks = (ctx: Ctx, box: Box, t: number) => {
  const beat = Math.floor(t * 7)
  for (let i = 0; i < 9; i++) {
    const place = seeded(Math.floor(beat / 5 + i * 0.37) * 53 + i)
    const x = place() * box.w
    const y = box.y + place() * box.h
    const r = seeded(beat * 17 + i)
    if (r() < 0.45) continue
    const line = new Path2D()
    let a = r() * TAU
    let [px, py] = [x, y]
    line.moveTo(px, py)
    for (let j = 0; j < 5; j++) {
      a += (r() - 0.5) * 1.9
      px += Math.cos(a) * (9 + r() * 15)
      py += Math.sin(a) * (9 + r() * 15)
      line.lineTo(px, py)
    }
    paint(ctx, line, undefined, 'rgba(90,165,245,.35)', 6)
    paint(ctx, line, undefined, '#d3eaff', 1.6)
  }
}

/** The opening strike: a trunk of lightning, a flash that only ever fades, and a shock ring. */
const greatStrike = (ctx: Ctx, x: number, top: number, bottom: number, w: number, age: number) => {
  const life = 1.4
  if (age <= 0 || age >= life) return
  const fade = 1 - age / life
  const ground = bottom - (bottom - top) * 0.08
  ctx.fillStyle = `rgba(150,200,255,${0.4 * fade ** 3})`
  ctx.fillRect(0, top, w, bottom - top)
  ctx.globalAlpha = fade ** 0.6
  for (let i = 0; i < 3; i++) bolt(ctx, 900 + i + Math.floor(age * 3) * 3, [x + (i - 1) * 60, top - 20], [x, ground], i === 1 ? 2 : 1, i === 1 ? 9 : 4)
  ctx.strokeStyle = '#cfe8ff'
  ctx.lineWidth = 5 * fade
  ctx.beginPath()
  ctx.ellipse(x, ground, 620 * ease(age / life), 90 * ease(age / life), 0, 0, TAU)
  ctx.stroke()
  ctx.globalAlpha = 1
}

export const createStorm = (): Power => {
  const wisps = [3, 8, 21].map((seed) => sprite(200, (ctx) => curlCloud(ctx, seed, '#e9edf1', '#5d6878')))
  const thunderheads = [5, 13, 34].map((seed) => sprite(200, (ctx) => curlCloud(ctx, seed, '#2c3843', '#93a4b6')))
  const smoke = sprite(160, (ctx) => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 78)
    g.addColorStop(0, 'rgba(235,240,245,.5)')
    g.addColorStop(0.5, 'rgba(225,232,240,.2)')
    g.addColorStop(1, 'rgba(225,232,240,0)')
    ctx.fillStyle = g
    ctx.fillRect(-80, -80, 160, 160)
  })
  const puff = sprite(120, (ctx) => {
    const g = ctx.createRadialGradient(-12, -16, 6, 0, 0, 52)
    g.addColorStop(0, '#f4f5f6')
    g.addColorStop(0.75, '#c6ccd4')
    g.addColorStop(1, '#8e97a5')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(0, 0, 50, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = 'rgba(60,68,82,.55)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(4, 4, 24, 2.6, 6.6)
    ctx.quadraticCurveTo(26, 24, 8, 22)
    ctx.stroke()
  })
  const shapes = { head: new Path2D(dragonHead), jaw: new Path2D(dragonJaw), horns: new Path2D(horns) }

  const opening = ({ ctx, t, age, w, h, top, bottom }: Cover) => {
    const split = w * 0.6
    // Both banks of cloud roll away from the bolt
    const roll = Math.max(0, age - 0.55)
    const apart = roll ** 1.5 * w * 0.85
    ctx.fillStyle = '#1b242c'
    // The plain backing stays well behind the edges of the clouds
    ctx.fillRect(0, 0, split - apart * 1.7, h)
    ctx.fillRect(split + apart * 1.7, 0, w, h)
    const rand = seeded(66)
    const cell = clamp(w / 9, 90, 150)
    for (let y = -cell / 2; y < h + cell; y += cell * 0.72)
      for (let x = -cell / 2; x < w + cell; x += cell) {
        const px = x + rand() * cell * 0.6
        const side = px < split ? -1 : 1
        const speed = 0.86 + rand() * 0.3
        const image = thunderheads[Math.floor(rand() * 3)]!
        const size = cell * (1.9 + rand() * 0.9)
        stamp(ctx, image, px + side * apart * speed + Math.sin(t * 0.6 + y) * 8, y + rand() * 30, size, side * roll * 0.5, clamp(2.2 - age), 0.8)
      }
    greatStrike(ctx, split, top, bottom, w, age - 0.25)
  }

  const scene = ({ ctx, t, box, floor, grown, age }: Frame) => {
    const rand = seeded(12)
    for (let i = 0; i < 20; i++) {
      const size = 240 + rand() * 330
      const x = mod(rand() * box.w + t * (14 + rand() * 22), box.w + size) - size / 2
      const y = box.y + 90 + rand() * (box.h - 120) + Math.sin(t * 0.3 + i) * 16
      stamp(ctx, smoke, x, y, size, 0, 0.3 * grown)
    }
    // Curling cloud: a bank hanging under the border, and loose wisps lower down
    const across = Math.round(clamp(box.w / 105, 5, 16))
    for (let i = 0; i < across; i++) {
      const size = 170 + rand() * 130
      const x = mod((i / across) * (box.w + 300) + t * (7 + rand() * 7), box.w + 300) - 150
      stamp(ctx, wisps[i % 3]!, x, box.y + 40 + rand() * 60 + Math.sin(t * 0.5 + i) * 6, size, 0, 0.62 * grown, 0.72)
    }
    for (let i = 0; i < 7; i++) {
      const size = 130 + rand() * 150
      const x = mod(rand() * box.w + t * (18 + rand() * 24), box.w + size) - size / 2
      stamp(ctx, wisps[i % 3]!, x, box.y + box.h * (0.3 + rand() * 0.6) + Math.sin(t * 0.4 + i) * 18, size, 0, 0.3 * grown, 0.6)
    }

    iceField(ctx, box, floor, grown, t)
    rain(ctx, box, t, clamp(age - 0.5))
    if (age > 1) sparks(ctx, box, t)

    // A strike every few seconds, one soft flicker each
    const beat = 3.4
    const strike = Math.floor(t / beat)
    const since = t - strike * beat
    if (age > 3 && since < 0.7) {
      const r = seeded(strike * 13 + 5)
      const x = box.w * (r() > 0.5 ? 0.6 + r() * 0.36 : 0.04 + r() * 0.3)
      ctx.globalAlpha = (1 - since / 0.7) ** 0.7
      bolt(ctx, strike + 3, [x, box.y + 40], [x + (r() - 0.5) * 220, box.y + box.h - 30], 2, 2.6)
      ctx.globalAlpha = 1
    }

    // The dragon: puffs of cloud strung along the path its head has flown
    const reach = Math.min(1, box.w / 1100)
    const fly = (s: number) => {
      const lap = mod(s * 0.085, 1)
      return [lerp(-0.45, 1.45, lap) * box.w, box.y + box.h * (0.3 + 0.17 * Math.sin(s * 0.9) + 0.06 * Math.sin(s * 2.1 + 1))] as const
    }
    const step = 0.072 / reach ** 0.4
    for (let i = 46; i > 0; i--) {
      const [x, y] = fly(t - i * step)
      const [hx] = fly(t)
      if (x > hx + 40) continue
      const size = (i < 4 ? 84 : 98 * (1 - i / 50) + 12) * reach
      // Loose, uneven billows rather than a tube
      const lump = Math.sin(i * 2.4)
      stamp(ctx, puff, x, y + lump * size * 0.3, size * (0.78 + 0.3 * Math.abs(Math.sin(i * 1.7))), i * 1.3, 0.96)
      if (i % 2) stamp(ctx, puff, x, y - lump * size * 0.44, size * 0.52, -i, 0.9)
    }
    const [hx, hy] = fly(t)
    const [px, py] = fly(t - 0.06)
    at(ctx, hx, hy, clamp(Math.atan2(hy - py, hx - px), -1, 1), 1.25 * reach, () => {
      const wave = Math.sin(t * 3)
      paint(ctx, shapes.horns, '#cfd5dc', '#3a414f', 1.5)
      for (let i = 0; i < 7; i++) {
        const y = -22 + i * 7
        const lock = new Path2D()
        lock.moveTo(-26, y - 5)
        lock.quadraticCurveTo(-54, y - 9 + wave * 4, -78 + i * 4, y + (i - 3) * 6 + wave * 6)
        lock.quadraticCurveTo(-50, y + 7, -26, y + 7)
        paint(ctx, lock, '#f1f2f3', '#6d7584', 1)
      }
      at(ctx, 0, 0, 0.08 + 0.06 * wave, 1, () => paint(ctx, shapes.jaw, '#c3cad3', '#3a414f', 1.5))
      paint(ctx, shapes.head, '#f1f2f3', '#3a414f', 1.6)
      ctx.strokeStyle = '#3a414f'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(4, -21)
      ctx.lineTo(24, -13)
      ctx.moveTo(56, -11)
      ctx.lineTo(60, -9)
      ctx.stroke()
      paint(ctx, new Path2D('M8 -16 L22 -11 L12 -8z'), '#6cc4ff')
      ctx.strokeStyle = '#f1f2f3'
      ctx.lineWidth = 2.4
      for (const s of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(58, -6)
        ctx.bezierCurveTo(80, s * 22, 40, s * 40 + wave * 8, 2, s * 46 - wave * 10)
        ctx.stroke()
      }
    })
  }
  return { scene, opening, lasts: 2.2 }
}
