import { at, clamp, crescent, ease, INK, lerp, mod, paint, PAPER, seeded, sprite, stamp, TAU, type Ctx, type Frame, type Scene } from './kit'

/* Kumeyuri: a colourful banquet. Two faceless oiran drift through pouring sake,
   everything sways as if tipsy, and a strapped decoy gets sliced in two. It opens with that cut, which throws the
   party's confetti across the section. */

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
  paint(ctx, new Path2D('M-46 62 C-20 76 22 78 44 66 L46 104 C20 118 -30 114 -60 100z'), robe[1], GOLD, 2.5)
  paint(ctx, new Path2D('M-40 78 C-14 90 20 92 45 82 M-52 92 C-18 104 20 106 46 96'), undefined, GOLD, 1.6)
  // Sleeve and pouring arm
  paint(ctx, new Path2D(`M20 32 C56 30 88 40 112 50 L108 66 C98 74 96 96 ${88 + w * 5} 142 C68 146 44 138 34 124 C36 100 34 82 16 68z`), robe[0], 'rgba(8,8,11,.7)', 2)
  paint(ctx, new Path2D(`M44 122 C54 134 72 136 ${88 + w * 5} 132`), undefined, GOLD, 3)
  paint(ctx, new Path2D('M108 50 C120 48 130 52 134 57 C128 64 116 66 107 64z'), PAPER)
  at(ctx, 134, 54, 0.75 + w * 0.1, 1, () => {
    paint(ctx, new Path2D('M-8 -26 C-4 -22 -4 -12 -13 -4 C-18 6 -14 20 0 20 C14 20 18 6 13 -4 C4 -12 4 -22 8 -26z'), '#dfe6ea', '#4c6a8f', 2)
    paint(ctx, new Path2D('M-14 4 C-6 0 6 8 14 4 M-13 10 C-6 6 6 14 13 10'), undefined, '#4c6a8f', 1.6)
  })
  // Collar, neck, blank face
  paint(ctx, new Path2D('M-12 6 H12 L18 28 C4 36 -10 34 -20 24z'), PAPER)
  paint(ctx, new Path2D('M-24 20 C-8 30 0 44 4 60 L14 60 C12 42 18 30 28 22 C20 26 8 34 2 34 C-6 30 -16 24 -24 20z'), '#f7efe0', robe[1], 2)
  paint(ctx, new Path2D('M0 -32 C20 -32 25 -8 18 8 C12 20 2 22 -6 18 C-20 10 -24 -8 -18 -22 C-14 -30 -8 -32 0 -32z'), '#f4ece2')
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
  paint(ctx, new Path2D('M-2 -26 C22 -28 28 -14 30 0 C44 -10 44 -40 28 -52 C24 -78 -30 -80 -36 -52 C-54 -42 -48 -8 -28 6 C-28 -14 -22 -26 -2 -26z'), INK, 'rgba(235,231,223,.35)', 1.4)
  paint(ctx, new Path2D('M-34 -50 C-26 -72 20 -72 27 -50 C10 -60 -18 -60 -34 -50z'), GOLD, '#8d6420', 1.4)
  // Red tassels
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = s * (30 + i * 5) - 2
      paint(ctx, new Path2D(`M${x} -8 Q${x + w * 4} 14 ${x + w * 7} 36`), undefined, '#e2503a', 2.6)
    }
}

const lantern = (ctx: Ctx, color: string, sway: number) => {
  ctx.rotate(sway)
  paint(ctx, new Path2D('M0 -30 V0'), undefined, 'rgba(235,231,223,.5)', 1.5)
  const g = ctx.createRadialGradient(0, 30, 4, 0, 30, 40)
  g.addColorStop(0, '#ffe2a0')
  g.addColorStop(1, color)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(0, 30, 25, 29, 0, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = 'rgba(8,8,11,.35)'
  ctx.lineWidth = 1.4
  for (const x of [8, 17]) {
    ctx.beginPath()
    ctx.ellipse(0, 30, x, 29, 0, 0, TAU)
    ctx.stroke()
  }
  paint(ctx, new Path2D('M-12 0 H12 V6 H-12z M-12 54 H12 V60 H-12z'), INK)
  paint(ctx, new Path2D('M-3 60 V80 M0 60 V84 M3 60 V80'), undefined, GOLD, 1.6)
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
  paint(ctx, new Path2D('M0 2 L-18 -6 M0 2 L18 -6 M0 2 V-18'), undefined, '#7a5220', 3)
}

/** The decoy: a round board trailing buckled straps, before and after the cut. */
const decoy = (ctx: Ctx, t: number, split: number) => {
  const half = (s: number) => {
    ctx.save()
    ctx.translate(split * 30 * s, split * 52 * s)
    ctx.rotate(split * 0.5 * s)
    ctx.beginPath()
    ctx.rect(-200, s > 0 ? 0 : -200, 400, 200)
    ctx.clip()
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.25
      const kick = Math.sin(t * 6 + i * 2) * 9
      at(ctx, Math.cos(a) * 58, Math.sin(a) * 58, a, 1, () => {
        const strap = new Path2D(`M-4 -6 L22 ${-12 + kick} L46 ${kick * 1.4 - 2} L${64} ${kick - 8} L66 ${kick + 4} L46 ${kick * 1.4 + 11} L22 ${kick} L-4 7z`)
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
    ctx.restore()
  }
  half(-1)
  half(1)
}

export const createBanquet = (): Scene => {
  const glow = sprite(200, (ctx) => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 98)
    g.addColorStop(0, 'rgba(255,196,110,.34)')
    g.addColorStop(1, 'rgba(255,196,110,0)')
    ctx.fillStyle = g
    ctx.fillRect(-100, -100, 200, 200)
  })
  const colors = ['#d8412f', '#2f9c94', '#e08a2e', '#8a5bc0', '#d65a86', '#3d78b8']

  return ({ ctx, t, box, grown, age, anchor }: Frame) => {
    const small = clamp(box.w / 1200, 0.55, 1)
    const rand = seeded(34)

    // Two strings of lanterns, swaying out of step
    const rope = (k: number, row: number) => [k * box.w, box.y + 36 + row * 34 + Math.sin(k * Math.PI) * (58 + row * 26) * small] as const
    for (let row = 0; row < 2; row++) {
      ctx.strokeStyle = 'rgba(235,231,223,.45)'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      for (let i = 0; i <= 30; i++) ctx.lineTo(...rope(i / 30, row))
      ctx.stroke()
      const count = Math.round((box.w / 175) * (row ? 0.7 : 1)) + 1
      for (let i = 0; i < count; i++) {
        const [x, y] = rope((i + 0.5) / count, row)
        stamp(ctx, glow, x, y + 60 * small, 230 * small, 0, 0.7 + 0.3 * Math.sin(t * 1.9 + i * 2))
        at(ctx, x, y + 28 * small, 0, small * (row ? 0.72 : 1) * ease(grown * 2 - i / count), () =>
          lantern(ctx, colors[(i + row * 2) % colors.length]!, Math.sin(t * 1.2 + i * 0.9 + row) * 0.17),
        )
      }
    }

    // Maple leaves, blossom and paper, thrown and falling
    for (let i = 0; i < 54; i++) {
      const y = box.y + mod(rand() * box.h + t * (28 + rand() * 50), box.h)
      const x = mod(rand() * box.w + Math.sin(t * 0.9 + i) * 60, box.w)
      at(ctx, x, y, t * (rand() - 0.5) * 3 + i, (0.7 + rand() * 0.8) * small, () => {
        ctx.scale(1, 0.4 + 0.6 * Math.abs(Math.sin(t * 1.6 + i)))
        const color = colors[i % colors.length]!
        if (i % 3 === 0) paint(ctx, new Path2D('M0 -14 L4 -5 L13 -8 L8 1 L12 9 L3 7 L0 15 L-3 7 L-12 9 L-8 1 L-13 -8 L-4 -5z'), color)
        else if (i % 3 === 1) for (let p = 0; p < 5; p++) at(ctx, 0, 0, (p / 5) * TAU, 1, () => paint(ctx, new Path2D('M0 0 C-7 -5 -5 -12 0 -10 C5 -12 7 -5 0 0z'), color))
        else paint(ctx, new Path2D('M-5 -8 H5 V8 H-5z'), GOLD)
      })
    }

    const stage = anchor('stage')
    if (!stage || stage.w === 0) return
    const cx = stage.x + stage.w / 2
    const cy = stage.y + stage.h / 2
    const size = clamp(stage.w / 800, 0.42, 1.05)

    for (const [i, fold] of ['#2f9c94', '#8a5bc0', '#d65a86'].entries()) {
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
      const x = cx + side * (178 + 22 * Math.sin(t * 0.7 + phase)) * size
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
      paint(ctx, new Path2D('M-64 0 C-58 30 -26 42 -18 44 L-22 56 H22 L18 44 C26 42 58 30 64 0z'), '#b5281f', GOLD, 2.5)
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

    // The decoy tumbles in, is cut, and its halves drop away
    const cut = 0.9
    const beat = age > 59 ? 1.5 : mod(age, 7.5)
    if (beat < 4.2) {
      const k = clamp(beat / cut)
      const after = Math.max(0, beat - cut)
      const x = lerp(box.w + 120, cx, ease(k))
      const y = lerp(cy - 260 * size, cy - 30 * size, ease(k)) + after ** 2 * 60
      ctx.globalAlpha = clamp(4.2 - beat)
      at(ctx, x, y, (1 - ease(k)) * 5 - 0.12, size * 1.15, () => decoy(ctx, t, ease(after / 1.6) * 1.7))
      ctx.globalAlpha = 1
      if (after > 0 && after < 2.4) {
        const r = seeded(9)
        for (let i = 0; i < 90; i++) {
          const a = r() * TAU
          const reach = (80 + r() * 620) * small * ease(after / 1.3)
          ctx.globalAlpha = clamp(2.4 - after)
          at(ctx, cx + Math.cos(a) * reach, cy + Math.sin(a) * reach * 0.7 + after ** 2 * 60, a + after * 6, 0.8 + r() * 0.7, () => paint(ctx, new Path2D('M-4 -8 H4 V8 H-4z'), colors[i % colors.length]!))
        }
        ctx.globalAlpha = 1
      }
      if (after > 0 && after < 0.45) {
        const f = 1 - after / 0.45
        at(ctx, x, cy - 30 * size, -0.12, 1, () => {
          paint(ctx, crescent(box.w * 1.4, 16 * f, 0), '#fffdf5')
        })
      }
    }
  }
}
