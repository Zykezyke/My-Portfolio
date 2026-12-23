import { shape, at, clamp, ease, mod, paint, seeded, sprite, stamp, TAU, bloomOut, type Cover, type Ctx, type Frame, type Power } from './kit'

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

/** The lily's two kinds of petal at full size, pointing up from the middle of the picture. */
const petalSprites = () =>
  [true, false].map((back) => sprite(1040, (ctx) => lilyPetal(ctx, 480, 480 * (back ? 0.27 : 0.33), back ? 20 : -20, back ? '#cfcac8' : '#e6e1de', back ? '#e2dedb' : '#f8f5f1'), 1))

const giantLily = (ctx: Ctx, petals: HTMLCanvasElement[], r: number, open: number, t: number) => {
  for (const [layer, petal] of petals.entries())
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + (layer ? 0 : Math.PI / 3)
      const breathe = 1 + 0.03 * Math.sin(t * 1.1 + i + (layer ? 0 : 2))
      const long = (r / 480) * (0.5 + 0.5 * open) * breathe * (0.98 - 0.17 * Math.cos(a))
      ctx.save()
      ctx.rotate(a * (0.35 + 0.65 * open) + 0.025 * Math.sin(t * 0.8 + i))
      ctx.scale((r / 480) * (0.35 + 0.65 * open), long)
      // Only the strip with the petal on it: the rest of the picture is empty, but would still cost
      ctx.drawImage(petal, 320, 0, 400, 530, -200, -520, 400, 530)
      ctx.restore()
    }
  for (let i = 0; i < 6; i++) {
    at(ctx, 0, 0, (i / 6) * TAU + 0.52 + Math.sin(t + i) * 0.04, open, () => {
      paint(ctx, new Path2D(`M0 0 Q${r * 0.07} ${-r * 0.24} ${r * 0.02} ${-r * 0.44}`), undefined, '#c5cc92', r * 0.014)
      at(ctx, r * 0.02, -r * 0.45, 0.3, r / 100, () => paint(ctx, shape('M-7 -2 C-3 -5 4 -4 7 0 C4 4 -4 4 -7 -2z'), '#c8772a', '#8a4a14', 0.6))
    })
  }
}

/** How many pictures a leaf has between open and shut. */
const FOLDS = 10
const LEAF = 78

/** One leaf, from wide open to folded shut, drawn once each. */
const leafSprites = () =>
  Array.from({ length: FOLDS + 1 }, (_, step) =>
    sprite(200, (ctx) => {
      const fold = step / FOLDS
      paint(ctx, new Path2D(`M0 0 H${LEAF}`), undefined, '#5d7053', 2)
      for (let j = 1; j <= 9; j++)
        for (const side of [-1, 1])
          at(ctx, (j / 9.5) * LEAF, 0, side * (1.25 - fold * 1.12), 1, () => {
            ctx.fillStyle = j % 2 ? '#6f8a62' : '#7f9b70'
            ctx.beginPath()
            ctx.ellipse(10, 0, 11, 3.6, 0, 0, TAU)
            ctx.fill()
          })
    }),
  )

/**
 * A mimosa branch from the origin, growing along +x, with puffballs. Its leaves shut when the
 * pointer comes near and open again slowly, as `shut` remembers for each of them.
 */
const mimosa = ({ ctx, t, dt, grown, pointerIn }: Frame, puff: HTMLCanvasElement, leaves: HTMLCanvasElement[], shut: number[], length: number, seed: number) => {
  const touch = pointerIn(ctx)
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
    const size = 1.1 - k * 0.45
    const turn = s * (0.95 - k * 0.3)
    const middle = [x + Math.cos(turn) * LEAF * size * 0.5, y + Math.sin(turn) * LEAF * size * 0.5] as const
    const near = Math.hypot(touch.x - middle[0], touch.y - middle[1]) < 120
    shut[i] = clamp((shut[i] ?? 0) + dt * (near ? 5 : -0.7))
    const fold = clamp(ease(shut[i]!) + 0.06 * Math.sin(t * 0.9 + i))
    // The leaf lies in one small strip of its picture
    at(ctx, x, y, turn, size, () => ctx.drawImage(leaves[Math.round(fold * FOLDS)]!, 190, 144, 210, 112, -5, -28, 105, 56))
    const px = x + (rand() - 0.5) * 26
    const py = y - s * (24 + rand() * 32)
    paint(ctx, new Path2D(`M${x} ${y} Q${x} ${(y + py) / 2} ${px} ${py}`), undefined, '#5d7053', 2)
    stamp(ctx, puff, px, py, (48 + rand() * 30) * ease((grown - k) * 5) * (1 + 0.05 * Math.sin(t * 1.7 + i)), t * 0.12 + i)
  }
}

/** A mimosa flower: threads tipped with pollen. */
export const drawPuff = (ctx: Ctx) => {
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

/** The whole flower fits between the sword above and the foot of the window. */
const fit = ({ w, top, bottom, cx, cy, start }: Cover) => {
  const size = Math.min(w * 0.92, (bottom - top) * 0.78)
  return { size, cy: Math.max(cy, start(cx) + size * 0.5 + 40) }
}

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
    }, 0.6),
  )

  // Smoke has no hard edges, so it is painted small and stretched: the same look for a fraction of the work
  const soft = document.createElement('canvas')
  const SMALL = 1 / 6
  /** The furthest corner the clearing has had to reach, so it only ever grows. */
  let furthest = 0

  const opening = (cover: Cover) => {
    const { ctx, t, age, w, h, cx, view, start, end, density } = cover
    const far = Math.hypot(w, h) / 2
    const burst = Math.max(0, age - POP)
    const { size, cy } = fit(cover)
    // Starts on a whole pixel of the small picture, so scrolling doesn't make it crawl
    const from = Math.floor(view.top * SMALL) / SMALL
    const [sw, sh] = [Math.ceil(w * SMALL), Math.ceil((view.bottom - from) * SMALL)]
    if (soft.width !== sw || soft.height < sh) [soft.width, soft.height] = [sw, sh]
    furthest = Math.max(age < POP ? far : furthest, Math.hypot(w / 2, Math.max(cy - view.top, view.bottom - cy)))
    // So small that the processor alone draws it faster than the graphics card can be asked to
    const haze = soft.getContext('2d', { willReadFrequently: true })!
    haze.setTransform(1, 0, 0, 1, 0, 0)
    haze.clearRect(0, 0, sw, sh)
    haze.scale(SMALL, SMALL)
    haze.translate(0, -from)
    // Dark at first, then lit up from where the flower grows
    const lit = ease(age / 0.3)
    const night = haze.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, far * lit))
    night.addColorStop(0, lit > 0 ? '#7c3557' : '#2a1522')
    night.addColorStop(1, '#2a1522')
    haze.fillStyle = night
    haze.fillRect(0, from, w + 6, sh / SMALL)
    const rand = seeded(83)
    if (burst > 0) {
      const clear = ease(burst / 1.1) * furthest * 2.3
      const hole = haze.createRadialGradient(cx, cy, clear * 0.45, cx, cy, clear)
      hole.addColorStop(0, '#000')
      hole.addColorStop(1, 'rgba(0,0,0,0)')
      haze.globalCompositeOperation = 'destination-out'
      haze.fillStyle = hole
      haze.fillRect(0, from, w + 6, sh / SMALL)
      haze.globalCompositeOperation = 'source-over'
      for (let i = 0; i < 18 + 8 * density; i++) {
        const a = rand() * TAU
        const reach = size * 0.12 + ease(burst / 1.4) * far * (0.15 + rand() * 1.05)
        const grow = size * (0.5 + rand() * 0.5) * (0.5 + burst * 0.9)
        const fade = clamp((1.45 - burst) / (0.6 + rand() * 0.7))
        const x = cx + Math.cos(a) * reach
        // It rolls along the borders rather than being cut off by them
        const [high, low] = [start(x) + grow * 0.4, end(x) - grow * 0.4]
        const y = Math.max(high, Math.min(low, cy + Math.sin(a) * reach * 0.8 - burst ** 2 * 50))
        stamp(haze, smoke[i % 3]!, x, y, grow, burst * (rand() - 0.5), fade * 0.92, 0.85)
      }
    }
    ctx.drawImage(soft, 0, 0, sw, sh, 0, from, sw / SMALL, sh / SMALL)
    if (burst === 0) {
      // Swells with a tremble just before it goes
      const swell = 0.3 * ease(age / 0.2) + 0.7 * ease(age / POP) + Math.sin(age * 46) * 0.018 * clamp(age / POP)
      stamp(ctx, bigPuff, cx, cy, size * swell, t * 0.2)
      return
    }
    // The flower's threads fly out like a firework
    ctx.globalAlpha = clamp((1.3 - burst) * 1.6)
    const [threads, tips] = [[new Path2D(), new Path2D(), new Path2D()], new Path2D()]
    for (let i = 0; i < 24 + 24 * density; i++) {
      const a = rand() * TAU
      const reach = size * 0.3 + ease(burst / 1.1) * far * (0.25 + rand() * 0.9)
      const tail = 60 * clamp(1 - burst)
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const drop = burst ** 2 * 90
      const tip = [cx + c * reach, cy + s * reach + drop] as const
      if (tip[1] < start(tip[0]) + 24 || tip[1] > end(tip[0]) - 24) continue
      threads[i % 3]!.moveTo(cx + c * (reach - tail), cy + s * (reach - tail) + drop * 0.8)
      threads[i % 3]!.lineTo(cx + c * reach, cy + s * reach + drop)
      tips.moveTo(cx + c * reach + 3, cy + s * reach + drop)
      tips.arc(cx + c * reach, cy + s * reach + drop, 3, 0, TAU)
    }
    threads.forEach((path, i) => paint(ctx, path, undefined, ['#ff9cc6', '#e57fab', '#fbd0e0'][i]!, 2))
    paint(ctx, tips, '#fff0c4')
    ctx.globalAlpha = 1
  }

  const leaves = leafSprites()
  const petals = petalSprites()
  // Once open, the lily is kept as one picture that sways, instead of being put together for every frame
  const FULL = 530
  let flower: HTMLCanvasElement | null = null
  const shut: number[][] = [[], [], []]

  const scene = (frame: Frame) => {
    const { ctx, t, box, age, density, view, anchor } = frame
    const small = clamp(box.w / 1200, 0.55, 1)
    const bed = anchor('lily')
    if (bed && bed.y + bed.h * 0.4 > view.top - 520 && bed.y < view.bottom + 520) {
      // Hangs from the top of the section, face tipped down over the page
      const r = Math.min(470, box.w * 0.46)
      const open = ease((age - POP) / 2)
      const nod = 0.88 + 0.05 * Math.sin(t * 0.5)
      ctx.save()
      ctx.translate(bed.x + bed.w * 0.52, bed.y + bed.h * 0.4)
      ctx.rotate(-0.12 + Math.sin(t * 0.35) * 0.07)
      ctx.scale(1, nod)
      if (open < 1) giantLily(ctx, petals, r, open, 0)
      else {
        flower ??= sprite(FULL * 2, (once) => giantLily(once, petals, 480, 1, 0), 1)
        const breathe = (r / 480) * (1 + 0.012 * Math.sin(t * 1.1))
        ctx.scale(breathe, breathe)
        ctx.drawImage(flower, -FULL, -FULL)
      }
      ctx.restore()
    }

    // Branches reach in from both edges of the timeline
    const branch = (n: number, side: number, down: number, turn: number, length: number, seed: number) => {
      const y = box.y + box.h * down
      if (y < view.top - 420 * small || y > view.bottom + 420 * small) return
      ctx.save()
      ctx.translate(side > 0 ? box.w + 12 : -14, y)
      ctx.scale(-side * small, small)
      ctx.rotate(turn)
      mimosa(frame, puff, leaves, shut[n]!, length, seed)
      ctx.restore()
    }
    branch(0, 1, 0.62, 0, 400, 3)
    branch(1, -1, 0.9, -0.5, 330, 8)
    branch(2, 1, 0.9, -0.35, 340, 14)

    const rand = seeded(61)
    for (let i = 0; i < 12 * density; i++) {
      const y = box.y + mod(rand() * box.h + t * (30 + rand() * 44), box.h)
      const x = mod(rand() * box.w - t * (44 + rand() * 70) + Math.sin(t + i) * 34, box.w + 80) - 40
      const size = 0.55 + rand() * 0.95
      if (y < view.top - 40 || y > view.bottom + 40) continue
      at(ctx, x, y, t * 0.9 + i, size, () => {
        ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(t * 1.3 + i)))
        paint(ctx, shape('M0 15 C-13 4 -11 -12 0 -20 C11 -12 13 4 0 15z'), i % 5 ? '#f3f0ea' : '#f3a6c5', 'rgba(120,110,125,.5)', 1)
      })
    }
  }
  return { scene, opening, gather: (cover, k) => bloomOut(cover, k, fit(cover).cy), lasts: 2.3, solid: POP }
}
