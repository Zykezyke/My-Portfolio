import type { Blade } from '../../../content/sections'
import { INK, paint, shape, type Ctx } from '../../../powers/kit'

/* The player's six swords, small enough to be told apart in a fight by outline, metal and guard.
   They follow the ones drawn for the site. Each points along +x from the hand that holds it. */

interface Sword {
  /** From the hand to the point. */
  long: number
  steel: string
  /** The cutting edge, or whatever catches the light. */
  edge: string
  metal: string
  cord: string
  wrap: string
  draw: (ctx: Ctx, own: Sword) => void
}

const RIM = 'rgba(235,231,223,.6)'

const grip = (ctx: Ctx, { cord, wrap, metal }: Sword, long = 17, diamonds = false) => {
  paint(ctx, new Path2D(`M${-long} -2.7 H5 V2.7 H${-long}z`), cord, 'rgba(235,231,223,.4)', 0.8)
  for (let x = -long + 3; x < 3; x += 4.4) paint(ctx, new Path2D(diamonds ? `M${x} 0 l1.7 -1.9 l1.7 1.9 l-1.7 1.9z` : `M${x} 2.6 l2 -5.2`), diamonds ? wrap : undefined, diamonds ? undefined : wrap, 1)
  paint(ctx, new Path2D(`M${-long - 2.4} -3 h3.4 v6 h-3.4z`), metal, INK, 0.8)
}

const swords: Record<Blade, Sword> = {
  // A plain, well-made sword: silver steel with a wave along its edge, and a round gold guard
  enten: {
    long: 71, steel: '#c9ccd3', edge: '#f7f8fa', metal: '#d3aa52', cord: '#15151a', wrap: '#d3aa52',
    draw: (ctx, own) => {
      paint(ctx, shape('M6 -3 C34 -5.4 56 -6 71 -10.5 C65 -2 38 2.8 6 3z'), own.steel, INK, 1.4)
      paint(ctx, shape('M8 1.4 Q14 -1 20 0.8 T32 0.2 T44 -0.8 T56 -2.6 L67 -7 C60 -1.4 36 2.2 8 2.3z'), own.edge)
      grip(ctx, own, 17, true)
      paint(ctx, shape('M5.4 -8.6 C9.6 -8 9.6 8 5.4 8.6 C1.6 8 1.6 -8 5.4 -8.6z'), own.metal, INK, 1.1)
      paint(ctx, shape('M4 -4 q2 1.6 3.4 0 M3.6 1 q2 1.6 4 0 M4 5 q1.6 1.2 3 0'), undefined, '#7c5b20', 0.8)
    },
  },
  // Long, slim and nearly straight, silvery white, with a ring of rolled clouds
  kuregumo: {
    long: 79, steel: '#eef2f6', edge: '#ffffff', metal: '#ced4db', cord: '#6d737e', wrap: '#eef2f6',
    draw: (ctx, own) => {
      paint(ctx, shape('M7 -2.4 L70 -4.4 L79 -4.8 L71 -0.6 L7 2.2z'), own.steel, INK, 1.4)
      paint(ctx, shape('M10 -0.6 L69 -2.8'), undefined, '#20242c', 1.3)
      paint(ctx, shape('M10 1.2 L70 -1.2'), undefined, '#8fc3ee', 1.1)
      grip(ctx, own)
      for (const s of [-1, 1]) {
        ctx.save()
        ctx.scale(1, s)
        paint(ctx, shape('M4 -2 C0 -5 1 -10 6 -9.6 C11 -9.4 11 -4 7.6 -3.8 C5.4 -3.8 5.4 -6.8 7.4 -6.6'), undefined, INK, 3.2)
        paint(ctx, shape('M4 -2 C0 -5 1 -10 6 -9.6 C11 -9.4 11 -4 7.6 -3.8 C5.4 -3.8 5.4 -6.8 7.4 -6.6'), undefined, own.metal, 1.7)
        ctx.restore()
      }
    },
  },
  // Black from pommel to point, broad towards the end, its back notched like a flight feather
  tobimune: {
    long: 70, steel: '#17161c', edge: '#8b8794', metal: '#2a2931', cord: '#101015', wrap: '#6a6872',
    draw: (ctx, own) => {
      const steel = shape('M6 -2.8 L22 -4 L25 -7.4 L31 -4.8 L39 -5.6 L43 -9.6 L49 -6.8 L56 -8.2 L70 -13 C65 -1.6 40 4.6 6 3z')
      paint(ctx, steel, undefined, RIM, 3)
      paint(ctx, steel, own.steel, INK, 1)
      paint(ctx, shape('M9 1.8 C36 2.6 57 -1.4 67 -10'), undefined, own.edge, 1.3)
      paint(ctx, shape('M24 -4 L31 -0.6 M42 -5.8 L49 -2.6'), undefined, 'rgba(235,231,223,.35)', 0.9)
      grip(ctx, own)
      for (const s of [-1, 1]) paint(ctx, s < 0 ? shape('M4 -1 C-1 -5 0 -11 8 -12 C6 -8 9 -5 7 -1z') : shape('M4 1 C-1 5 0 11 8 12 C6 8 9 5 7 1z'), own.metal, RIM, 1)
    },
  },
  // The heaviest: a wide, strongly curved blade behind a hoop of gold beads
  magatsumi: {
    long: 76, steel: '#bfc1cc', edge: '#f2effa', metal: '#d3aa52', cord: '#15151a', wrap: '#d3aa52',
    draw: (ctx, own) => {
      paint(ctx, shape('M6 -4.2 C32 -5.4 56 -9 76 -20 C73 -5 46 5.6 6 4.4z'), own.steel, INK, 1.6)
      paint(ctx, shape('M9 2.8 C44 3.6 66 -4 74 -16 C70 -3 44 5 9 3.8z'), own.edge)
      paint(ctx, shape('M12 -2 C34 -2.8 52 -6 66 -12'), undefined, '#8f78c4', 1.7)
      grip(ctx, own, 19, true)
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2
        const bead = new Path2D()
        bead.arc(5.6 + Math.cos(a) * 3.7, Math.sin(a) * 9.6, 2.1, 0, Math.PI * 2)
        paint(ctx, bead, own.metal, INK, 0.8)
      }
      paint(ctx, shape('M3.6 -5 h4 v10 h-4z'), own.metal, INK, 0.9)
    },
  },
  // Little more than a long knife. Its guard is a lopsided gold wing
  koyoi: {
    long: 42, steel: '#d6d8de', edge: '#ffffff', metal: '#dcbb68', cord: '#15151a', wrap: '#8f7a4c',
    draw: (ctx, own) => {
      paint(ctx, shape('M6 -3 C20 -4 32 -4.4 42 -8 C38 -0.6 24 3 6 3z'), own.steel, INK, 1.4)
      paint(ctx, shape('M9 1.6 C20 1.4 31 -0.6 39 -5.6 C34 -0.4 22 2.4 9 2.4z'), own.edge)
      grip(ctx, own, 15)
      paint(ctx, shape('M4 -2 C3 -7 7 -10 11 -9.4 C9.6 -7 9.4 -4 8.4 -1 C8.6 5 5 9 -4 15.6 C-5.6 13 -3.6 11.6 -3 9 C-0.6 7 2 3 4 -2z'), own.metal, INK, 1.1)
      paint(ctx, shape('M6.8 -6.6 C5 -1 3.6 5 -2.6 11.6'), undefined, '#7c5b20', 0.8)
    },
  },
  // Dressed for a banquet: stepped guard of aged gold, red cord and tassels, a groove of color down the steel
  kumeyuri: {
    long: 69, steel: '#cfd0d4', edge: '#fdf6ea', metal: '#a8854a', cord: '#8d2f36', wrap: '#e9c46a',
    draw: (ctx, own) => {
      paint(ctx, shape('M6 -3.4 C32 -5 50 -5.6 60 -7.4 L69 -13 C67 -3 40 3.4 6 3.4z'), own.steel, INK, 1.4)
      paint(ctx, shape('M9 2 C38 2 58 -2 66 -9 C60 -1 38 3 9 2.8z'), own.edge)
      paint(ctx, shape('M12 -1.6 C28 -2 42 -2.8 54 -4.6'), undefined, '#ee7f74', 1.6)
      paint(ctx, shape('M-17 1 C-23 5 -18 11 -24 17 M-17 1 C-19 7 -14 12 -18 20'), undefined, INK, 3)
      paint(ctx, shape('M-17 1 C-23 5 -18 11 -24 17 M-17 1 C-19 7 -14 12 -18 20'), undefined, '#e2574c', 1.7)
      grip(ctx, own)
      paint(ctx, shape('M3 -9 H7 V-6.6 H9 V6.6 H7 V9 H3 V6.6 H1.4 V-6.6 H3z'), own.metal, INK, 1)
      paint(ctx, shape('M4 -4 h2.6 v3 h-2.6z M4 1 h2.6 v3 h-2.6z'), '#57401d')
    },
  },
}

export const swordLength = (blade: Blade) => swords[blade].long
export const drawSword = (ctx: Ctx, blade: Blade) => swords[blade].draw(ctx, swords[blade])
