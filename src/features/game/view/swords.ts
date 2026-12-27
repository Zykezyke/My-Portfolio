import type { Blade } from '../../../content/sections'
import { INK, paint, shape, type Ctx } from '../../../powers/kit'

/* The player's six swords. They are the ones drawn for the site: the same slim katana for all, told apart by
   its steel, its guard and its grip, and Koyoi's by its length. Each points along +x from the hand. */

interface Steel {
  /** From the hand to the point, and how far the point rises above a straight line. */
  long: number
  curve: number
  /** Half the width of the blade where it leaves the guard. */
  half?: number
  steel: string
  /** The hardened edge, lighter than the rest. */
  edge: string
  /** A groove along the back, on some. */
  groove?: string
  rim?: string
  metal: string
}

interface Sword extends Steel {
  cord: string
  wrap: string
  /** Ray skin showing through the cord. */
  diamonds?: boolean
  guard: (ctx: Ctx, metal: string) => void
}

const RIM = 'rgba(235,231,223,.6)'
/** Where the blade leaves the guard. */
const BASE = 6

/** Where a blade runs: how far it has risen at a place along it, and half its width there. */
const run = ({ long, curve, half = 2 }: Pick<Steel, 'long' | 'curve' | 'half'>) => ({
  rise: (x: number) => -curve * (Math.max(0, x - BASE) / (long - BASE)) ** 1.7,
  wide: (x: number) => half * (1 - 0.2 * ((x - BASE) / (long - BASE))),
  /** Where the edge turns up to the point. */
  cut: long - half * 3.4,
})

/** A katana's blade: slim, evenly curved, with a waving temper line and a point cut at an angle. */
export const paintBlade = (ctx: Ctx, { long, curve, half = 2, steel, edge, groove, rim = INK, metal }: Steel) => {
  const { rise, wide, cut } = run({ long, curve, half })
  const line = (path: Path2D, off: (x: number) => number, from: number, to: number) => {
    for (let i = 0; i <= 14; i++) {
      const x = from + ((to - from) * i) / 14
      path.lineTo(x, rise(x) + off(x))
    }
  }
  const back = (x: number) => -wide(x)
  const body = new Path2D()
  line(body, back, BASE, long)
  body.quadraticCurveTo(cut + half * 2, rise(cut) + wide(cut) * 0.9, cut, rise(cut) + wide(cut))
  line(body, wide, cut, BASE)
  body.closePath()
  paint(ctx, body, steel, rim, 1.3)
  // The hardened edge meets the darker steel in slow waves
  const temper = new Path2D()
  line(temper, (x) => wide(x) * (0.08 + 0.26 * Math.sin(x * 0.85)), BASE, cut)
  temper.lineTo(long - 0.6, rise(long) - wide(long) * 0.9)
  temper.quadraticCurveTo(cut + half * 1.8, rise(cut) + wide(cut) * 0.75, cut, rise(cut) + wide(cut) * 0.86)
  line(temper, (x) => wide(x) * 0.86, cut, BASE)
  temper.closePath()
  paint(ctx, temper, edge)
  if (groove) {
    const path = new Path2D()
    line(path, (x) => back(x) * 0.5, BASE + 4, long * 0.72)
    paint(ctx, path, undefined, groove, 0.8)
  }
  // The collar that holds it in the scabbard
  paint(ctx, new Path2D(`M${BASE - 1} ${-half - 0.3} h5 v${half * 2 + 0.6} h-5z`), metal, INK, 0.6)
}

/** Long enough for two hands, wrapped in cord, with a metal cap at either end. */
export const paintGrip = (ctx: Ctx, { cord, wrap, metal, diamonds = false }: { cord: string; wrap: string; metal: string; diamonds?: boolean }, long = 22) => {
  paint(ctx, new Path2D(`M${-long} -2.3 Q${-long / 2} -1.9 4 -2.3 V2.3 Q${-long / 2} 1.9 ${-long} 2.3z`), cord, 'rgba(235,231,223,.4)', 0.7)
  for (let x = -long + 2.4; x < 1.5; x += 3.7) paint(ctx, new Path2D(diamonds ? `M${x} 0 l1.4 -1.4 l1.4 1.4 l-1.4 1.4z` : `M${x} 2.1 l1.7 -4.2`), diamonds ? wrap : undefined, diamonds ? undefined : wrap, 0.8)
  paint(ctx, new Path2D(`M${-long - 1.6} -1.6 q0 -1 1 -1 h2 v5.2 h-2 q-1 0 -1 -1z`), metal, INK, 0.6)
  paint(ctx, new Path2D('M1.8 -2.5 h2 v5 h-2z'), metal, INK, 0.5)
}

const gold = '#d3aa52'
const goldDark = '#7c5b20'
const silver = { steel: '#c3c6cd', edge: '#fbfbfc' }

const swords: Record<Blade, Sword> = {
  // A solid gold oval, engraved with running water
  enten: {
    ...silver, long: 71, curve: 6, metal: gold, cord: '#15151a', wrap: gold, diamonds: true,
    guard: (ctx, metal) => {
      paint(ctx, shape('M4.8 -7.4 C8.2 -7 8.2 7 4.8 7.4 C1.4 7 1.4 -7 4.8 -7.4z'), metal, INK, 0.9)
      paint(ctx, shape('M3.2 -3.6 q1.6 1.4 3.2 0 M2.8 0.4 q2 1.4 4 0 M3.2 4.2 q1.6 1.2 3 0'), undefined, goldDark, 0.6)
    },
  },
  // Silvery white with black highlights, behind a ring of rolled clouds
  kuregumo: {
    long: 74, curve: 5, steel: '#dfe4ea', edge: '#ffffff', groove: '#3a404b', metal: '#ced4db', cord: '#6d737e', wrap: '#eef2f6',
    guard: (ctx, metal) => {
      const cloud = shape('M4 -2 C1 -4.4 1.6 -8 5.4 -7.8 C8.8 -7.6 8.8 -3.6 6.4 -3.4 C4.8 -3.4 4.8 -5.6 6.2 -5.6')
      for (const s of [-1, 1]) {
        ctx.save()
        ctx.scale(1, s)
        paint(ctx, cloud, undefined, INK, 2.6)
        paint(ctx, cloud, undefined, metal, 1.4)
        ctx.restore()
      }
    },
  },
  // Black from pommel to point. Only its edge catches the light
  tobimune: {
    long: 71, curve: 6, steel: '#1a1a20', edge: '#7d7a87', rim: RIM, metal: '#2a2931', cord: '#15151a', wrap: '#6a6872',
    guard: (ctx, metal) => {
      const wing = shape('M4 -1.4 C0.6 -3.4 0.8 -8 4 -8.2 C5.2 -8.2 5 -6 5 -5 C5.2 -6.4 6 -8.2 7.4 -7.6 C9.2 -6.4 8 -3 5.8 -1.4z')
      for (const s of [-1, 1]) {
        ctx.save()
        ctx.scale(1, s)
        paint(ctx, wing, metal, '#a5a1ab', 0.8)
        ctx.restore()
      }
    },
  },
  // A hoop of gold beads
  magatsumi: {
    ...silver, long: 73, curve: 8, metal: gold, cord: '#15151a', wrap: gold, diamonds: true,
    guard: (ctx, metal) => {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2
        const bead = new Path2D()
        bead.ellipse(4.8 + Math.cos(a) * 2.9, Math.sin(a) * 7.4, 1.2, 1.5, 0, 0, Math.PI * 2)
        paint(ctx, bead, metal, INK, 0.6)
      }
      paint(ctx, shape('M3.6 -3.4 h2.6 v6.8 h-2.6z'), metal, INK, 0.6)
    },
  },
  // A wakizashi, about half as long. Its guard is a lopsided gold wing
  koyoi: {
    ...silver, long: 42, curve: 3, half: 1.9, metal: gold, cord: '#15151a', wrap: '#8f7a4c',
    guard: (ctx, metal) => {
      paint(ctx, shape('M3.6 -1.6 C2.8 -5.4 5.8 -8 9 -7.6 C8 -5.6 7.8 -3.2 7 -0.8 C7.2 4 4.2 7.4 -3 12.6 C-4.4 10.4 -2.8 9.4 -2.2 7.2 C-0.4 5.6 1.8 2.4 3.6 -1.6z'), metal, INK, 0.9)
      paint(ctx, shape('M5.8 -5.4 C4.4 -0.8 3 4 -2 9.4'), undefined, goldDark, 0.6)
    },
  },
  // Aged gold, cut in steps, and a little color in its groove
  kumeyuri: {
    ...silver, long: 71, curve: 6, groove: '#ee7f74', metal: '#a8854a', cord: '#15151a', wrap: '#a8854a',
    guard: (ctx, metal) => {
      paint(ctx, shape('M3.4 -7.4 H6 V-5.6 H7.6 V5.6 H6 V7.4 H3.2 V5.6 H1.8 V-5.6 H3.4z'), metal, INK, 0.8)
      paint(ctx, shape('M3.8 -3.6 h1.8 v2.6 h-1.8z M3.8 1 h1.8 v2.6 h-1.8z'), '#57401d')
    },
  },
}

export const swordLength = (blade: Blade) => swords[blade].long
/** The outline of a sword's steel, from the guard at 0 to its point at 1: the middle of it, along +x from the hand, and half its width. */
export const outlineOf = (blade: Blade, ink = 0) => {
  const own = { ...swords[blade], ...inked[ink] }
  const { rise, wide, cut } = run(own)
  return (k: number) => {
    const x = BASE + (own.long - BASE) * k
    // From the cut on, only its back goes on to the point
    const tip = Math.min(1, Math.max(0, (x - cut) / (own.long - cut)))
    const half = wide(x) * (1 - tip ** 1.6)
    return { x, y: rise(x) - wide(x) + half, half }
  }
}
/** What ink does to a blade, stage by stage, until it is black all over with only a pale rim to tell it by. */
const inked: readonly Partial<Steel>[] = [{}, { steel: '#77718a', edge: '#cbc4dc' }, { steel: '#37303f', edge: '#7d709a', half: 2.2, rim: 'rgba(196,178,240,.45)' }, { steel: '#060508', edge: '#0d0a13', half: 2.7, rim: 'rgba(196,178,240,.5)' }]
export const drawSword = (ctx: Ctx, blade: Blade, ink = 0) => {
  const own = { ...swords[blade], ...inked[ink] }
  paintBlade(ctx, own)
  // It runs along the edge and hangs from it in drops
  for (let i = 0; i < ink + 1 && ink > 0; i++) {
    const x = own.long * (0.26 + ((i * 0.37) % 0.66))
    const y = -own.curve * ((x - BASE) / (own.long - BASE)) ** 1.7 + 1
    const [wide, long] = [1.3 + (i % 3) * 0.35, 2 + ((i * 7) % 4)]
    paint(ctx, shape(`M${x - wide * 2} ${y - 1} Q${x - wide} ${y} ${x - wide * 0.7} ${y + long * 0.6} A${wide} ${wide} 0 0 0 ${x + wide * 0.7} ${y + long * 0.6} Q${x + wide} ${y} ${x + wide * 2} ${y - 1}z`), '#060508')
  }
  paintGrip(ctx, own, blade === 'koyoi' ? 17 : 22)
  own.guard(ctx, own.metal)
}

/** A soft light all along its blade, as curved as that is. To go under it. */
export const drawGlow = (ctx: Ctx, blade: Blade, color: string, wide: number) => {
  const { long, curve } = swords[blade]
  const line = new Path2D()
  for (let i = 0; i <= 12; i++) {
    const k = (i / 12) * 0.96
    line.lineTo(BASE + k * (long - BASE), -curve * k ** 1.7)
  }
  paint(ctx, line, undefined, color, wide)
}

/** Its scabbard, from the mouth along +x: lacquer the color of the grip, with metal at the mouth and the tip. */
export const drawSheath = (ctx: Ctx, blade: Blade, cord?: string) => {
  const { long, curve, metal, wrap } = swords[blade]
  const rise = (x: number) => -curve * (x / long) ** 1.7
  const body = new Path2D()
  for (let i = 0; i <= 12; i++) body.lineTo((i / 12) * long, rise((i / 12) * long) - 3.6)
  body.quadraticCurveTo(long + 4, rise(long), long, rise(long) + 3.4)
  for (let i = 12; i >= 0; i--) body.lineTo((i / 12) * long, rise((i / 12) * long) + 3.6)
  body.closePath()
  paint(ctx, body, '#1d1a24', RIM, 1.5)
  const shine = new Path2D()
  for (let i = 1; i <= 11; i++) shine.lineTo((i / 12) * long, rise((i / 12) * long) - 1.6)
  paint(ctx, shine, undefined, 'rgba(235,231,223,.34)', 1)
  paint(ctx, new Path2D('M-1 -4.2 h5 v8.4 h-5z'), metal, INK, 0.8)
  paint(ctx, new Path2D(`M${long * 0.2} ${rise(long * 0.2) - 4} l2 8 M${long * 0.2 + 5} ${rise(long * 0.2 + 5) - 4} l2 8`), undefined, wrap, 2)
  if (cord) paint(ctx, new Path2D('M27 2 C23 11 31 15 26 24 M30 2 C30 10 36 14 34 22'), undefined, cord, 1.6)
}

/** The kind anyone can carry. */
export const drawPlain = (ctx: Ctx, long: number, steel: string, metal: string) => {
  paintBlade(ctx, { long, curve: long * 0.09, half: 1.9, steel, edge: '#ffffff', metal })
  paintGrip(ctx, { cord: INK, wrap: 'rgba(235,231,223,.45)', metal }, long > 45 ? 19 : 13)
  paint(ctx, shape('M4.8 -6.2 C7.4 -5.8 7.4 5.8 4.8 6.2 C2.2 5.8 2.2 -5.8 4.8 -6.2z'), metal, INK, 0.8)
}
