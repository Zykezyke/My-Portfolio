import { shape, AWAY, at, clamp, crescent, ease, INK, lerp, mod, paint, PAPER, seeded, TAU, bloomOut, type Cover, type Ctx, type Frame, type Power, type Spot } from './kit'

/* Kumeyuri: a colourful banquet. Two faceless oiran drift through pouring sake,
   everything sways as if tipsy, and a pagoda comes apart and back together at a whim.
   It opens on Uruha's hat, which is sliced in two. The room behind it swims, then steadies. */

const GOLD = '#e0b04c'

const oiran = (ctx: Ctx, t: number, robe: readonly [string, string, string], phase: number) => {
  const w = Math.sin(t * 1.3 + phase)
  // Trailing robe, layer over layer
  for (const [i, color] of [robe[2], robe[1], robe[0]].entries()) {
    const spread = (2 - i) * 20
    const p = new Path2D()
    p.moveTo(8, 20)
    p.bezierCurveTo(60, 56 + spread * 0.3, 44 + spread, 128, 8 + spread, 176 + spread)
    p.bezierCurveTo(-30, 226 + spread + w * 10, -110, 206 + spread, -196 - spread, 250 + w * 24 + spread * 0.5)
    p.bezierCurveTo(-150, 196 + w * 10, -104, 170, -78, 120)
    p.bezierCurveTo(-64, 84, -48, 40, -16, 20)
    p.closePath()
    paint(ctx, p, color, 'rgba(8,8,11,.7)', 2)
  }
  // Chrysanthemums on the robe
  for (const [x, y, r] of [
    [-24, 92, 17],
    [-74, 178, 20],
    [-10, 160, 13],
    [-132, 214, 14],
  ] as const) {
    ctx.strokeStyle = GOLD
    ctx.lineWidth = 3
    ctx.beginPath()
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU
      ctx.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3)
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
    }
    ctx.stroke()
  }
  // Wide sash
  paint(ctx, shape('M-46 62 C-20 76 22 78 44 66 L46 104 C20 118 -30 114 -60 100z'), robe[1], GOLD, 2.5)
  paint(ctx, shape('M-40 78 C-14 90 20 92 45 82 M-52 92 C-18 104 20 106 46 96'), undefined, GOLD, 1.6)
  // Sleeve and pouring arm
  paint(ctx, new Path2D(`M20 32 C56 30 88 40 112 50 L108 66 C98 74 96 96 ${88 + w * 5} 142 C68 146 44 138 34 124 C36 100 34 82 16 68z`), robe[0], 'rgba(8,8,11,.7)', 2)
  paint(ctx, new Path2D(`M44 122 C54 134 72 136 ${88 + w * 5} 132`), undefined, GOLD, 3)
  paint(ctx, shape('M108 50 C120 48 130 52 134 57 C128 64 116 66 107 64z'), PAPER)
  at(ctx, 134, 54, 0.75 + w * 0.1, 1, () => {
    paint(ctx, shape('M-8 -26 C-4 -22 -4 -12 -13 -4 C-18 6 -14 20 0 20 C14 20 18 6 13 -4 C4 -12 4 -22 8 -26z'), '#dfe6ea', '#4c6a8f', 2)
    paint(ctx, shape('M-14 4 C-6 0 6 8 14 4 M-13 10 C-6 6 6 14 13 10'), undefined, '#4c6a8f', 1.6)
  })
  // Collar, neck, blank face
  paint(ctx, shape('M-12 6 H12 L18 28 C4 36 -10 34 -20 24z'), PAPER)
  paint(ctx, shape('M-24 20 C-8 30 0 44 4 60 L14 60 C12 42 18 30 28 22 C20 26 8 34 2 34 C-6 30 -16 24 -24 20z'), '#f7efe0', robe[1], 2)
  paint(ctx, shape('M0 -32 C20 -32 25 -8 18 8 C12 20 2 22 -6 18 C-20 10 -24 -8 -18 -22 C-14 -30 -8 -32 0 -32z'), '#f4ece2')
  // Hair, combs, and a fan of long pins
  ctx.strokeStyle = GOLD
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1
    const a = -Math.PI / 2 + side * (0.62 + (i % 4) * 0.27)
    const [x, y] = [Math.cos(a) * 88 - 4, -36 + Math.sin(a) * 74]
    ctx.lineWidth = 3.4
    ctx.beginPath()
    ctx.moveTo(-4, -34)
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.fillStyle = i % 4 === 1 ? '#d8412f' : GOLD
    ctx.beginPath()
    ctx.arc(x, y, 6, 0, TAU)
    ctx.fill()
  }
  paint(ctx, shape('M-2 -26 C22 -28 28 -14 30 0 C44 -10 44 -40 28 -52 C24 -78 -30 -80 -36 -52 C-54 -42 -48 -8 -28 6 C-28 -14 -22 -26 -2 -26z'), INK, 'rgba(235,231,223,.35)', 1.4)
  paint(ctx, shape('M-34 -50 C-26 -72 20 -72 27 -50 C10 -60 -18 -60 -34 -50z'), GOLD, '#8d6420', 1.4)
  // Red tassels
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = s * (30 + i * 5) - 2
      paint(ctx, new Path2D(`M${x} -8 Q${x + w * 4} 14 ${x + w * 7} 36`), undefined, '#e2503a', 2.6)
    }
}

const lantern = (ctx: Ctx, color: string, sway: number) => {
  ctx.rotate(sway)
  paint(ctx, shape('M0 -30 V0'), undefined, 'rgba(235,231,223,.5)', 1.5)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(0, 30, 25, 29, 0, 0, TAU)
  ctx.fill()
  paint(ctx, shape('M-13 9 C-22 20 -22 40 -13 51 C-3 44 -3 16 -13 9z'), 'rgba(255,240,205,.75)')
  ctx.strokeStyle = 'rgba(8,8,11,.5)'
  ctx.lineWidth = 1.4
  for (const x of [8, 17]) {
    ctx.beginPath()
    ctx.ellipse(0, 30, x, 29, 0, 0, TAU)
    ctx.stroke()
  }
  paint(ctx, shape('M-12 0 H12 V6 H-12z M-12 54 H12 V60 H-12z'), INK)
  paint(ctx, shape('M-3 60 V80 M0 60 V84 M3 60 V80'), undefined, GOLD, 1.6)
}

const fan = (ctx: Ctx, color: string) => {
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI + 0.32 + (i / 8) * (Math.PI - 0.64)
    const b = a + 0.32
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18)
    ctx.lineTo(Math.cos(a) * 64, Math.sin(a) * 64)
    ctx.lineTo(Math.cos(b) * 64, Math.sin(b) * 64)
    ctx.lineTo(Math.cos(b) * 18, Math.sin(b) * 18)
    ctx.closePath()
    ctx.fillStyle = i % 2 ? color : GOLD
    ctx.fill()
  }
  paint(ctx, shape('M0 2 L-18 -6 M0 2 L18 -6 M0 2 V-18'), undefined, '#7a5220', 3)
}

/** Uruha's hat: a round, frayed brim with a black square crown and buckled straps. */
const hat = (ctx: Ctx, t: number) => {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.25
    const kick = Math.sin(t * 6 + i * 2) * 9
    at(ctx, Math.cos(a) * 58, Math.sin(a) * 58, a, 1, () => {
      const strap = new Path2D(`M-4 -6 L22 ${-12 + kick} L46 ${kick * 1.4 - 2} L64 ${kick - 8} L66 ${kick + 4} L46 ${kick * 1.4 + 11} L22 ${kick} L-4 7z`)
      paint(ctx, strap, INK, 'rgba(235,231,223,.55)', 1.3)
      if (i % 2) paint(ctx, new Path2D(`M62 ${kick - 11} h13 v18 h-13z`), undefined, PAPER, 3)
    })
  }
  ctx.fillStyle = PAPER
  ctx.strokeStyle = INK
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, 0, 64, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU
    ctx.moveTo(Math.cos(a) * 63, Math.sin(a) * 63)
    ctx.lineTo(Math.cos(a + 0.05) * (54 - (i % 3) * 4), Math.sin(a + 0.05) * (54 - (i % 3) * 4))
  }
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.rotate(-0.4)
  ctx.fillStyle = INK
  ctx.fillRect(-32, -32, 64, 64)
  paint(ctx, shape('M-26 -20 L10 -26 M-26 -10 L24 -18 M-26 0 L26 -8 M-26 10 L26 2 M-20 20 L26 12'), undefined, 'rgba(235,231,223,.22)', 1.2)
}

/** Something the pointer can shove aside. It drifts back once left alone. */
interface Loose {
  x: number
  y: number
  vx: number
  vy: number
}
const loose = (): Loose => ({ x: 0, y: 0, vx: 0, vy: 0 })

/** Pushes a piece resting at `x`, `y` away from the pointer, within `reach` of it. */
const shove = (piece: Loose, x: number, y: number, reach: number, pointer: Spot, dt: number) => {
  const [dx, dy] = [x + piece.x - pointer.x, y + piece.y - pointer.y]
  const d = Math.hypot(dx, dy) || 1
  const force = clamp(1 - d / reach) * 5200
  piece.vx += ((dx / d) * force - piece.x * 16) * dt
  piece.vy += ((dy / d) * force - piece.y * 16) * dt
  const drag = Math.exp(-4.2 * dt)
  piece.vx *= drag
  piece.vy *= drag
  piece.x += piece.vx * dt
  piece.y += piece.vy * dt
}

/** Kumeyuri's "Play" moves whatever is around it: a pagoda pulled apart and put back, or scattered by the pointer. */
const pagoda = ({ ctx, t, dt, still, pointerIn }: Frame, floors: Loose[], tiles: Loose[]) => {
  const pull = still ? 0.55 : ease(clamp(Math.sin(t * 0.55) * 1.6))
  const pointer = pointerIn(ctx)
  for (let i = 0; i < 5; i++) {
    const half = 128 - i * 19
    const side = i % 2 ? 1 : -1
    const piece = floors[i]!
    const [x, y] = [side * pull * (18 + i * 9) + Math.sin(t * 0.9 + i) * 3, -i * 62 - pull * (i * 20)]
    shove(piece, x, y - 32, 210, pointer, dt)
    at(ctx, x + piece.x, y + piece.y, side * pull * (0.1 + i * 0.035) + clamp(piece.x / 260, -0.7, 0.7), 1, () => {
      paint(ctx, new Path2D(`M${-half * 0.62} 0 V-34 H${half * 0.62} V0z`), '#5b2a22', '#8f5a34', 1.6)
      for (let j = -2; j <= 2; j++) paint(ctx, new Path2D(`M${j * half * 0.24 - 6} -4 v-20 h12 v20z`), j % 2 ? '#e9b45c' : '#a9682e')
      paint(ctx, new Path2D(`M${-half} -28 Q${-half * 0.7} -36 ${-half * 0.5} -62 H${half * 0.5} Q${half * 0.7} -36 ${half} -28 Q${half * 0.6} -32 0 -30 Q${-half * 0.6} -32 ${-half} -28z`), '#27504d', '#5f8f86', 1.8)
      for (let j = -3; j <= 3; j++) paint(ctx, new Path2D(`M${j * half * 0.14} -60 L${j * half * 0.24} -32`), undefined, 'rgba(120,170,158,.5)', 1.4)
    })
  }
  const spire = floors[5]!
  const top = -5 * 62 - pull * 120
  shove(spire, 0, top - 26, 170, pointer, dt)
  at(ctx, spire.x, top + spire.y, pull * 0.3 + clamp(spire.x / 200, -1, 1), 1, () => paint(ctx, shape('M0 2 V-54 M-9 -8 H9 M-7 -20 H7 M-5 -32 H5'), undefined, GOLD, 4))
  const rand = seeded(44)
  for (const [i, tile] of tiles.entries()) {
    const a = rand() * TAU
    const reach = (90 + rand() * 170) * pull
    const [x, y] = [Math.cos(a) * reach, -40 - rand() * 270 + Math.sin(a) * reach * 0.5]
    const spin = rand() - 0.5
    shove(tile, x, y, 150, pointer, dt)
    // Tucked away inside the walls until something pulls them out
    ctx.globalAlpha = Math.max(pull, clamp(Math.hypot(tile.x, tile.y) / 40))
    if (ctx.globalAlpha > 0.01) at(ctx, x + tile.x, y + tile.y, t * spin * 2 + i + tile.x * 0.02, 1, () => paint(ctx, shape('M-10 -6 H10 V6 H-10z'), i % 3 ? '#27504d' : '#a9682e', '#5f8f86', 1))
  }
  ctx.globalAlpha = 1
}

const shamisen = (ctx: Ctx) => {
  paint(ctx, shape('M-3 -20 H3 V-118 H-3z'), '#7a4a24', INK, 1)
  paint(ctx, shape('M-22 -22 Q0 -28 22 -22 Q27 0 22 22 Q0 28 -22 22 Q-27 0 -22 -22z'), PAPER, '#7a2a1e', 5)
  paint(ctx, shape('M-1.5 18 V-116 M1.5 18 V-116 M-9 10 H9 M-12 -104 H-3 M3 -110 H12 M-12 -114 H-3'), undefined, INK, 1.4)
}

const CUT = 0.75
/** How long the room keeps swimming after the cut. */
const DAZE = 1.7

/** 1 at the cut, sinking gently to 0 as the eyes find their focus. */
const daze = (after: number) => {
  const k = clamp(after / DAZE)
  return 1 - k * k * (3 - 2 * k)
}
const slosh = (after: number) => Math.cos(after * 2.6)

const tipsyText = () => document.querySelector<HTMLElement>('[data-tipsy]')

/** Leaves the text exactly as the page had it. */
const sober = () => {
  const text = tipsyText()
  if (text?.style.opacity) text.style.opacity = ''
}

interface Word {
  text: string
  font: string
  spacing: string
  color: string
  /** From the top left of the text block. */
  x: number
  y: number
}

/** Every visible word in the block with its font and place, so the haze can draw a copy. */
const readWords = (block: HTMLElement) => {
  const words: Word[] = []
  const origin = block.getBoundingClientRect()
  const range = document.createRange()
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    // Text for screen readers has a place on the page, but isn't meant to be seen
    if (node.parentElement!.closest('.sr-only')) continue
    const { fontWeight, fontSize, fontFamily, letterSpacing, color } = getComputedStyle(node.parentElement!)
    for (const match of (node.textContent ?? '').matchAll(/\S+/g)) {
      range.setStart(node, match.index)
      range.setEnd(node, match.index + match[0].length)
      const { left, top } = range.getBoundingClientRect()
      words.push({ text: match[0], font: `${fontWeight} ${fontSize} ${fontFamily}`, spacing: letterSpacing === 'normal' ? '0px' : letterSpacing, color, x: left - origin.left, y: top - origin.top })
    }
  }
  return words
}

/** The room drifts slightly, seen double, and the two copies slide together as it steadies. */
const seeDouble = (ctx: Ctx, after: number, cx: number, cy: number, draw: () => void) => {
  const sway = daze(after) ** 1.6
  ctx.imageSmoothingQuality = 'high'
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1
    ctx.save()
    ctx.globalAlpha = 1 / (i + 1)
    ctx.translate(cx + side * 7 * sway, cy + Math.sin(after * 2.2) * 4 * sway)
    ctx.transform(1 + 0.02 * sway, 0, slosh(after) * 0.03 * sway, 1 + 0.02 * sway, 0, 0)
    draw()
    ctx.restore()
  }
}

/**
 * Draws the scene and a copy of the section's text, soft and swaying. Drawing them small and
 * stretching the result is a cheap blur, where a CSS filter on the text would cost far more.
 * The real text fades back in as the room steadies.
 */
const createHaze = (party: (frame: Frame) => void) => {
  const tiny = document.createElement('canvas')
  let words: Word[] = []
  let last = Infinity
  return (frame: Frame, after: number) => {
    const { ctx, box, w, h, view } = frame
    const strength = daze(after)
    const [from, to] = [Math.max(view.top, Math.floor(box.y - w * 0.04)), Math.min(view.bottom, Math.ceil(box.y + box.h))]
    if (to <= from) return
    const small = 1 / (1 + strength * 4)
    // One picture of a fixed size, of which less is used the softer it gets
    const full = Math.min(1, 1100 / w)
    const [room, tall] = [Math.ceil(w * full), Math.ceil((view.bottom - view.top) * full)]
    if (tiny.width !== room || tiny.height !== tall) [tiny.width, tiny.height] = [room, tall]
    const lens = tiny.getContext('2d')!
    const scale = small * full
    lens.setTransform(1, 0, 0, 1, 0, 0)
    lens.clearRect(0, 0, room, tall)
    lens.scale(scale, scale)
    lens.translate(0, -from)
    party({ ...frame, ctx: lens, pointerIn: () => AWAY })
    const block = tipsyText()
    if (block) {
      // Read once per opening, not for every frame
      if (after < last) words = readWords(block)
      const { left, top } = block.getBoundingClientRect()
      for (const { text, font, spacing, color, x, y } of words) {
        lens.font = font
        lens.letterSpacing = spacing
        lens.fillStyle = color
        lens.fillText(text, left + x, top + y + lens.measureText(text).fontBoundingBoxAscent)
      }
      block.style.opacity = (1 - clamp((strength - 0.04) / 0.2)).toFixed(3)
    }
    last = after
    const [cx, cy] = [w / 2, box.y + h / 2]
    seeDouble(ctx, after, cx, cy, () => ctx.drawImage(tiny, 0, 0, w * scale, (to - from) * scale, -cx, from - cy, w, to - from))
  }
}

/** The same for a picture that is already drawn, as large as the window it fills. */
const createDaze = () => {
  const tiny = document.createElement('canvas')
  return ({ ctx, age, w, h }: Cover, picture: HTMLCanvasElement) => {
    const after = age - CUT
    const strength = daze(after)
    if (after <= 0 || strength <= 0.02) return
    const full = Math.min(1, 1100 / w)
    const [room, tall] = [Math.ceil(w * full), Math.ceil(h * full)]
    if (tiny.width !== room || tiny.height !== tall) [tiny.width, tiny.height] = [room, tall]
    const scale = full / (1 + strength * 4)
    const lens = tiny.getContext('2d')!
    lens.imageSmoothingQuality = 'high'
    lens.drawImage(picture, 0, 0, w * scale, h * scale)
    seeDouble(ctx, after, w / 2, h / 2, () => ctx.drawImage(tiny, 0, 0, w * scale, h * scale, -w / 2, -h / 2, w, h))
  }
}

/** Straps and all, the hat fits between the sword above and the foot of the window. */
const fit = ({ w, top, bottom, cx, cy, start }: Cover) => {
  const room = Math.min(w * 0.94, (bottom - top) * 0.8)
  return { room, cy: Math.max(cy, start(cx) + room * 0.53 + 40) }
}

export const createBanquet = (): Power => {
  const colors = ['#d8412f', '#2f9c94', '#e08a2e', '#8a5bc0', '#d65a86', '#3d78b8']

  const opening = (cover: Cover) => {
    const { ctx, t, age, w, h, cx, view } = cover
    const tilt = -0.14
    const after = Math.max(0, age - CUT)
    const spin = ease(age / 0.6)
    const { room, cy } = fit(cover)
    const size = (room / 262) * (0.55 * ease(age / 0.2) + 0.45 * spin)
    const slide = 10 * clamp(after * 12) + Math.max(0, after - 0.12) ** 2 * h * 2.2
    for (const s of [-1, 1]) {
      // Whole until it is cut, so nothing gives the line away
      if (after === 0 && s > 0) break
      if (slide > Math.max(h * 1.6, view.bottom - view.top)) break
      at(ctx, cx, cy, tilt, 1, () => {
        ctx.translate(s * slide * 0.25, s * slide)
        ctx.rotate(s * after * 0.16)
        const far = w + h * 2
        ctx.beginPath()
        ctx.rect(-far, s > 0 ? 0 : -far, far * 2, far)
        if (after > 0) ctx.clip()
        ctx.fillStyle = '#8e231b'
        ctx.fillRect(-far, -far, far * 2, far * 2)
        // Stage-curtain rays behind the hat
        ctx.fillStyle = '#a8301f'
        ctx.beginPath()
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU + t * 0.08
          ctx.moveTo(0, 0)
          ctx.lineTo(Math.cos(a) * far * 2, Math.sin(a) * far * 2)
          ctx.lineTo(Math.cos(a + 0.2) * far * 2, Math.sin(a + 0.2) * far * 2)
        }
        ctx.globalAlpha = clamp(age / 0.2)
        ctx.fill()
        ctx.globalAlpha = 1
        at(ctx, 0, 0, (1 - spin) * -4, size, () => hat(ctx, t))
      })
    }
    const flash = clamp((age - CUT + 0.12) / 0.12) * clamp((CUT + 0.4 - age) / 0.4)
    if (flash > 0) at(ctx, cx, cy, tilt, 1, () => paint(ctx, crescent((w + h) * 1.3, 15 * flash, 0), '#fffdf5'))
  }

  const floors = Array.from({ length: 6 }, loose)
  const tiles = Array.from({ length: 16 }, loose)

  const party = (frame: Frame) => {
    const { ctx, t, box, grown, density, view, anchor } = frame
    const small = clamp(box.w / 1200, 0.55, 1)
    const rand = seeded(34)

    // A string of lanterns
    if (box.y + 220 > view.top) {
    const rope = (k: number) => [k * box.w, box.y + 36 + Math.sin(k * Math.PI) * 58 * small] as const
    ctx.strokeStyle = 'rgba(235,231,223,.45)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    for (let i = 0; i <= 30; i++) ctx.lineTo(...rope(i / 30))
    ctx.stroke()
    const count = Math.round(box.w / 175) + 1
    for (let i = 0; i < count; i++) {
      const [x, y] = rope((i + 0.5) / count)
      at(ctx, x, y + 28 * small, 0, small * ease(grown * 2 - i / count), () => lantern(ctx, colors[i % colors.length]!, Math.sin(t * 1.2 + i * 0.9) * 0.17))
    }

    }

    // Maple leaves and blossom, falling
    for (let i = 0; i < 10 * density; i++) {
      const y = box.y + mod(rand() * box.h + t * (28 + rand() * 50), box.h)
      const x = mod(rand() * box.w + Math.sin(t * 0.9 + i) * 60, box.w)
      const [spin, size] = [rand() - 0.5, (0.7 + rand() * 0.8) * small]
      if (y < view.top - 30 || y > view.bottom + 30) continue
      at(ctx, x, y, t * spin * 3 + i, size, () => {
        ctx.scale(1, 0.4 + 0.6 * Math.abs(Math.sin(t * 1.6 + i)))
        const color = colors[i % colors.length]!
        if (i % 3 === 0) paint(ctx, shape('M0 -14 L4 -5 L13 -8 L8 1 L12 9 L3 7 L0 15 L-3 7 L-12 9 L-8 1 L-13 -8 L-4 -5z'), color)
        else for (let p = 0; p < 5; p++) at(ctx, 0, 0, (p / 5) * TAU, 1, () => paint(ctx, shape('M0 0 C-7 -5 -5 -12 0 -10 C5 -12 7 -5 0 0z'), color))
      })
    }

    const stage = anchor('stage')
    if (!stage || stage.w === 0 || stage.y - 160 > view.bottom || stage.y + stage.h + 160 < view.top) return
    const cx = stage.x + stage.w / 2
    const cy = stage.y + stage.h / 2
    const size = clamp(stage.w / 800, 0.42, 1.05)

    at(ctx, cx, cy + stage.h * 0.16, 0, size * 0.96 * ease(grown * 1.4), () => pagoda(frame, floors, tiles))
    at(ctx, cx - stage.w * 0.4 + Math.sin(t * 0.6) * 18, cy + stage.h * 0.3 + Math.sin(t * 1.1) * 14, 0.5 + Math.sin(t * 0.8) * 0.2, size, () => shamisen(ctx))

    for (const [i, fold] of ['#2f9c94', '#d65a86'].entries()) {
      const a = t * 0.35 + i * 2.1
      at(ctx, cx + Math.cos(a) * stage.w * 0.42, cy + Math.sin(a * 1.4) * stage.h * 0.36, Math.sin(t + i) * 0.8, size * 0.95, () => fan(ctx, fold))
    }

    // The two dancers circle the cup
    const dancers = [
      { robe: ['#c3352c', '#1f2f3a', '#e08a2e'] as const, side: -1, phase: 0 },
      { robe: ['#20242e', '#c4476f', '#2f9c94'] as const, side: 1, phase: 2.4 },
    ]
    const cup = [cx, cy + 150 * size] as const
    for (const { robe, side, phase } of dancers) {
      const x = cx + side * (212 + 22 * Math.sin(t * 0.7 + phase)) * size
      const y = cy + (-70 + 26 * Math.sin(t * 0.9 + phase)) * size
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(-side * size, size)
      ctx.rotate(0.05 * Math.sin(t * 0.8 + phase))
      ctx.globalAlpha = clamp(grown * 2)
      oiran(ctx, t, robe, phase)
      ctx.restore()
      // Sake stream from flask to cup
      const from = [x - side * 152 * size, y + 70 * size] as const
      ctx.strokeStyle = 'rgba(214,236,244,.85)'
      ctx.lineWidth = 3 * size
      ctx.beginPath()
      ctx.moveTo(...from)
      ctx.quadraticCurveTo(lerp(from[0], cup[0], 0.8), from[1] + 6, cup[0] + side * 12 * size, cup[1])
      ctx.stroke()
    }
    at(ctx, cup[0], cup[1], Math.sin(t * 1.4) * 0.05, size, () => {
      paint(ctx, shape('M-64 0 C-58 30 -26 42 -18 44 L-22 56 H22 L18 44 C26 42 58 30 64 0z'), '#b5281f', GOLD, 2.5)
      ctx.fillStyle = '#dceaf0'
      ctx.strokeStyle = GOLD
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.ellipse(0, 0, 64, 15, 0, 0, TAU)
      ctx.fill()
      ctx.stroke()
      for (let i = 0; i < 3; i++) {
        const k = mod(t * 0.6 + i / 3, 1)
        ctx.strokeStyle = `rgba(76,120,160,${(1 - k) * 0.8})`
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.ellipse(0, 0, 58 * k, 13 * k, 0, 0, TAU)
        ctx.stroke()
      }
    })
  }
  const haze = createHaze(party)
  const scene = (frame: Frame) => {
    const after = frame.age - CUT
    if (after > 0 && daze(after) > 0.02) haze(frame, after)
    else {
      sober()
      party(frame)
    }
  }
  return { scene, opening, daze: createDaze(), gather: (cover, k) => bloomOut(cover, k, fit(cover).cy), rest: sober, lasts: CUT + DAZE, solid: CUT }
}
