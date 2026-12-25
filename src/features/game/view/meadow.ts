import type { GameObjects, Scene } from 'phaser'
import { at, blob, clamp, INK, lerp, paint, PAPER, seeded, sprite, TAU, type Ctx } from '../../../powers/kit'
import { canvasOf, mixColor } from './art'
import { drawFigure, type Look, type Pose } from './figure'
import { foeLooks } from './looks'
import { stand } from './poses'

/* The empty level before The Peerless One: a field of flowers with butterflies and bees, where
   those who came before lie overgrown. His own level goes on in the same field, which dries up as he arrives. */

/** In front of the fighters. */
const FRONT = 12.6
const TILE = { w: 1024, h: 130 } as const
/** The strip in front goes on this far down, so its foot is never in view, whatever shape the screen has. */
const FOOT = 260
const petals = ['#efe9dc', '#e58f8a', '#d9a7dc', '#f0c667', '#a9c4ec'] as const

const flower = (ctx: Ctx, x: number, tall: number, bend: number, kind: number, color: string, stem: string, size: number) => {
  const [tx, ty] = [x + bend, TILE.h - tall]
  paint(ctx, new Path2D(`M${x} ${TILE.h + 4} Q${x + bend * 0.2} ${TILE.h - tall * 0.6} ${tx} ${ty}`), undefined, INK, 4)
  paint(ctx, new Path2D(`M${x} ${TILE.h + 4} Q${x + bend * 0.2} ${TILE.h - tall * 0.6} ${tx} ${ty}`), undefined, stem, 2)
  if (tall > 46) paint(ctx, new Path2D(`M${x + bend * 0.3} ${TILE.h - tall * 0.45} q12 -14 20 -10 q-6 12 -20 10z`), stem, INK, 1.2)
  at(ctx, tx, ty, bend * 0.02, size, () => {
    if (kind === 0) {
      // Open, with round petals
      for (let i = 0; i < 6; i++) at(ctx, 0, 0, (i / 6) * TAU, 1, () => paint(ctx, new Path2D('M0 0 C-7 -6 -6 -16 0 -17 C6 -16 7 -6 0 0z'), color, INK, 1.4))
      paint(ctx, blob([[-5, 0], [0, -5], [5, 0], [0, 5]]), '#e0b04a', INK, 1.2)
    } else if (kind === 1) {
      // A closed cup
      paint(ctx, new Path2D('M-10 -4 C-12 -18 -6 -22 -5 -14 C-3 -24 3 -24 5 -14 C6 -22 12 -18 10 -4 C6 4 -6 4 -10 -4z'), color, INK, 1.6)
      paint(ctx, new Path2D('M-4 0 C-5 -8 -4 -12 -3 -14 M4 0 C5 -8 4 -12 3 -14'), undefined, 'rgba(8,8,11,.4)', 1.2)
    } else {
      // Thin petals curling back, like flame
      for (let i = 0; i < 7; i++) paint(ctx, new Path2D(`M0 0 Q${(i - 3) * 5} -16 ${(i - 3) * 8} ${-12 + Math.abs(i - 3) * 3}`), undefined, INK, 4.4)
      for (let i = 0; i < 7; i++) paint(ctx, new Path2D(`M0 0 Q${(i - 3) * 5} -16 ${(i - 3) * 8} ${-12 + Math.abs(i - 3) * 3}`), undefined, color, 2.6)
    }
  })
}

/** A strip of flowers and grass that repeats sideways. Dried up, it has lost its color and hangs its heads. */
const blooms = (dry: boolean, near: boolean) =>
  canvasOf(TILE.w, TILE.h + (near ? FOOT : 0), (ctx) => {
    const rand = seeded(near ? 31 : 14)
    const stem = dry ? '#4a4450' : '#5f7a52'
    const draw = (x: number, make: () => void) => {
      for (const lap of [-TILE.w, 0, TILE.w]) if (x + lap > -60 && x + lap < TILE.w + 60) at(ctx, lap, 0, 0, 1, make)
    }
    for (let i = 0; i < (near ? 70 : 120); i++) {
      const [x, tall, bend] = [rand() * TILE.w, (near ? 14 : 20) + rand() * 34, (rand() - 0.5) * 24]
      draw(x, () => paint(ctx, new Path2D(`M${x - 3} ${TILE.h} Q${x} ${TILE.h - tall * 0.6} ${x + bend} ${TILE.h - tall} Q${x + 4} ${TILE.h - tall * 0.5} ${x + 4} ${TILE.h}z`), i % 3 ? stem : mixColor(stem, '#141519', 0.6), 'rgba(8,8,11,.6)', 1))
    }
    for (let i = 0; i < (near ? 20 : 44); i++) {
      const x = ((i + rand() * 0.8) / (near ? 20 : 44)) * TILE.w
      const [tall, bend, kind, tone, size] = [(near ? 22 : 34) + rand() * (near ? 26 : 62), (rand() - 0.5) * 30, Math.floor(rand() * 3), Math.floor(rand() * petals.length), 0.75 + rand() * 0.5]
      const color = dry ? mixColor(petals[tone]!, '#2a2630', 0.22) : near ? mixColor(petals[tone]!, INK, 0.72) : petals[tone]!
      draw(x, () => flower(ctx, x, dry ? tall * 0.72 : tall, dry ? bend * 2.2 : bend, kind, color, stem, dry ? size * 0.75 : size))
    }
    if (!near) return
    // Row after row of grass closer to the eye, each darker than the last, with a few flowers in it
    for (let row = 0; row < 7; row++) {
      const foot = TILE.h + 6 + row * 34
      const shade = mixColor(stem, '#0e0f12', 0.62 - row * 0.075)
      ctx.fillStyle = shade
      ctx.fillRect(0, foot - 4, TILE.w, FOOT)
      for (let i = 0; i < 64; i++) {
        const [x, tall, bend] = [((i + rand()) / 64) * TILE.w, 16 + rand() * 26, (rand() - 0.5) * 26]
        draw(x, () => paint(ctx, new Path2D(`M${x - 9} ${foot} Q${x - 1} ${foot - tall * 0.6} ${x + bend} ${foot - tall} Q${x + 5} ${foot - tall * 0.5} ${x + 9} ${foot}z`), shade, 'rgba(8,8,11,.55)', 1))
      }
      for (let i = 0; i < 9; i++) {
        const x = ((i + rand() * 0.9) / 9) * TILE.w
        const [tall, bend, kind, tone, size] = [24 + rand() * 20, (rand() - 0.5) * 26, Math.floor(rand() * 3), Math.floor(rand() * petals.length), 0.8 + rand() * 0.45]
        const color = mixColor(dry ? mixColor(petals[tone]!, '#2a2630', 0.22) : petals[tone]!, INK, 0.62 - row * 0.05)
        draw(x, () => at(ctx, 0, foot - TILE.h, 0, 1, () => flower(ctx, x, dry ? tall * 0.72 : tall, dry ? bend * 2.2 : bend, kind, color, shade, dry ? size * 0.75 : size)))
      }
    }
  }, 1.5)

/** Seen from the side with both wings up; squeezing the picture beats them. */
const flutter = (color: string) => (ctx: Ctx) => {
  for (const s of [-1, 1]) {
    ctx.save()
    ctx.scale(s, 1)
    paint(ctx, new Path2D('M1 -1 C4 -16 18 -20 22 -14 C24 -6 12 1 2 2z M1 3 C10 3 16 8 14 13 C9 17 3 11 1 5z'), color, INK, 1.6)
    paint(ctx, new Path2D('M5 -4 L17 -13 M6 -1 L18 -7 M5 5 L11 11'), undefined, 'rgba(8,8,11,.55)', 1)
    ctx.restore()
  }
  paint(ctx, new Path2D('M0 -6 V9 M0 -6 l-4 -7 M0 -6 l4 -7'), undefined, INK, 2)
}
const bee = (ctx: Ctx) => {
  paint(ctx, new Path2D('M-1 -5 C-10 -18 2 -20 3 -6z M2 -5 C2 -18 13 -16 6 -5z'), 'rgba(235,231,223,.75)', INK, 1.1)
  paint(ctx, new Path2D('M-12 0 C-10 -8 8 -9 12 0 C8 8 -10 8 -12 0z'), '#e2b13f', INK, 1.6)
  paint(ctx, new Path2D('M-5 -5.4 V5.4 M1 -6 V6'), undefined, INK, 3)
  paint(ctx, new Path2D('M11 -2 l4 -5'), undefined, INK, 1.4)
}
/** Someone who fell here long ago: lying still, with grass and flowers growing over and out of them. */
const FALLEN = { w: 330, h: 176 }
const fallen = (look: Look, seed: number) =>
  canvasOf(FALLEN.w, FALLEN.h, (ctx) => {
    const rand = seeded(seed)
    const stem = '#5f7a52'
    const sprout = (x: number, foot: number, tall: number, size: number) => {
      const [bend, kind, color] = [(rand() - 0.5) * 22, Math.floor(rand() * 3), petals[Math.floor(rand() * petals.length)]!]
      // `flower` grows from the bottom of a strip
      at(ctx, 0, foot - TILE.h, 0, 1, () => flower(ctx, x, tall, bend, kind, color, stem, size))
    }
    // On a low mound, so it shows above the flowers in front
    const ground = 146
    paint(ctx, new Path2D(`M14 ${ground + 24} Q60 ${ground - 16} 160 ${ground - 14} T316 ${ground + 24}z`), '#34462f', 'rgba(8,8,11,.6)', 1.4)
    for (let i = 0; i < 5; i++) sprout(70 + i * 42 + rand() * 12, ground, 44 + rand() * 26, 0.72)
    at(ctx, 176, ground - 8, -Math.PI / 2, 1, () => drawFigure(ctx, look, resting))
    // Moss and leaves over whatever has lain longest
    for (let i = 0; i < 9; i++) paint(ctx, new Path2D(`M${74 + i * 22} ${ground - 2 + (i % 3) * 4} q8 ${-12 - rand() * 9} 20 -2 q-8 9 -20 2z`), i % 2 ? stem : '#48603f', 'rgba(8,8,11,.6)', 1.1)
    for (let i = 0; i < 5; i++) sprout(92 + i * 32 + rand() * 10, ground - 12 - rand() * 10, 24 + rand() * 26, 0.6 + rand() * 0.26)
  })
const resting: Pose = { ...stand, hip: 40, air: 1, lean: 4, front: [10, 2], back: [-12, -4], arm: [34, 58], off: [-30, -12], blade: 60, wind: 0 }
const rested = (['blade', 'spear', 'shield', 'bow', 'brute'] as const).map((id) => {
  const { look } = foeLooks[id]
  const faded = (color: string) => mixColor(color, '#6d7a66', 0.3)
  return { ...look, robe: faded(look.robe), under: faded(look.under), trim: faded(look.trim), skin: '#a7a48f', steel: '#a9ada6' }
})

export const drawMeadow = (): Record<string, HTMLCanvasElement> => ({
  'md-back': blooms(false, false),
  'md-front': blooms(false, true),
  'md-back-dry': blooms(true, false),
  'md-front-dry': blooms(true, true),
  'md-flutter0': sprite(56, flutter('#e9a24e')),
  'md-flutter1': sprite(56, flutter('#9fbfe8')),
  'md-flutter2': sprite(56, flutter(PAPER)),
  'md-bee': sprite(44, bee),
  ...Object.fromEntries(rested.map((look, i) => [`md-fallen${i}`, fallen(look, 60 + i * 7)])),
})
export const meadowDetail = (key: string) => (/md-(back|front)/.test(key) ? 1.5 : 2)

interface Creature {
  image: GameObjects.Image
  kind: 'flutter' | 'bee'
  /** Where it belongs, and a number of its own that sets it apart from the others. */
  home: number
  high: number
  own: number
  /** Startled by the player: how far it has got away, 0 to 1. */
  away: number
}

/** The field as it is shown. `alive` puts the animals in it. */
export const createMeadow = (scene: Scene, wide: number, alive: boolean) => {
  const strip = (key: string, depth: number) => scene.add.tileSprite(0, 6, 100, TILE.h, key).setOrigin(0.5, 1).setDepth(depth).setTileScale(1 / 1.5)
  const strips = [strip('md-back', 3.4), strip('md-back-dry', 3.41).setAlpha(0), strip('md-front', FRONT), strip('md-front-dry', FRONT + 0.01).setAlpha(0)]
  for (const near of strips.slice(2)) near.setY(34 + FOOT)
  const creatures: Creature[] = []
  // None where the player starts
  const bodies = Array.from({ length: Math.floor((wide - 620) / 300) }, (_, i) =>
    scene.add.image(620 + i * 300 + ((i * 53) % 90), 6 + (i % 3) * 3, `md-fallen${(i * 2) % rested.length}`).setOrigin(0.5, 0.94).setDepth(5.5).setScale(((i % 2 ? -1 : 1) * (1.2 + (i % 3) * 0.07)) / 2, (1.2 + (i % 3) * 0.07) / 2),
  )
  const add = (kind: Creature['kind'], count: number) => {
    for (let i = 0; i < count; i++) {
      const own = ((i * 37 + kind.length * 11) % 101) / 101
      const key = kind === 'flutter' ? `md-flutter${i % 3}` : `md-${kind}`
      const image = scene.add.image(0, 0, key).setDepth(i % 2 ? 12.2 : 8)
      creatures.push({ image, kind, home: ((i + 0.3 + own * 0.5) / count) * wide, high: 50 + own * 130, own, away: 0 })
    }
  }
  if (alive) {
    add('flutter', 18)
    add('bee', 12)
  }
  return {
    /** `dry` is how far the flowers have withered, 0 to 1. */
    update: (clock: number, dt: number, view: { x: number; w: number }, playerX: number, dry: number, still: boolean) => {
      for (const [i, tile] of strips.entries()) {
        // The strip in front passes a little faster than the ground
        const speed = i < 2 ? 1 : 1.12
        tile.setPosition(view.x, tile.y).setSize(view.w + 8, TILE.h + (i < 2 ? 0 : FOOT)).setTilePosition((view.x * speed - view.w / 2) * 1.5, 0)
        tile.setAlpha(i % 2 ? dry : 1 - dry).setVisible(i % 2 ? dry > 0 : dry < 1)
      }
      const time = still ? 0 : clock
      for (const body of bodies) body.setTint(dry > 0.5 ? 0x9a92a4 : 0xffffff)
      for (const c of creatures) {
        const t = time + c.own * 40
        const near = Math.abs(c.home - playerX) < 130
        c.away = clamp(c.away + (near ? dt * 1.4 : -dt * 0.12))
        const seen = Math.abs(c.home - view.x) < view.w / 2 + 420
        c.image.setVisible(seen)
        if (!seen) continue
        if (c.kind === 'flutter') {
          const x = c.home + Math.sin(t * 0.7) * 70 + Math.sin(t * 1.9) * 24 + (c.own - 0.5) * 500 * c.away
          const y = -c.high - Math.sin(t * 2.3) * 22 - c.away * 210
          const beat = still ? 1 : 0.25 + 0.75 * Math.abs(Math.sin(t * lerp(9, 17, c.away)))
          c.image.setPosition(x, y).setScale(0.5 * beat * (0.8 + c.own * 0.5), 0.5 * (0.8 + c.own * 0.5)).setRotation(Math.sin(t * 1.3) * 0.4)
        } else {
          // From flower to flower: a while at one, then a quick line to the next
          const leg = Math.floor(t / 1.6)
          const spot = (n: number) => c.home + (((n * 61 + c.own * 97) % 100) / 100 - 0.5) * 240
          const k = clamp(((t / 1.6) % 1) * 3 - 1.6)
          const x = lerp(spot(leg), spot(leg + 1), k * k * (3 - 2 * k))
          c.image.setPosition(x + Math.sin(t * 17) * 2, -34 - c.own * 44 - Math.sin(k * Math.PI) * 34 + Math.sin(t * 23) * 1.6).setScale(0.34).setFlipX(spot(leg + 1) < spot(leg))
        }
      }
    },
    destroy: () => {
      for (const tile of strips) tile.destroy()
      for (const image of [...bodies, ...creatures.map((c) => c.image)]) image.destroy()
    },
  }
}
export type Meadow = ReturnType<typeof createMeadow>
