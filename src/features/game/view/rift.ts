import type { GameObjects, Scene, Textures } from 'phaser'
import { clamp, lerp } from '../../../powers/kit'
import { band, dice, type Joint } from './bolts'
import type { Effects } from './effects'

/* The cut that goes through the picture itself. First there is only its line, while the sword is put away. Then what was on the screen comes apart along one long line, and
   its two halves slide against each other before they close again. */

/** How steeply the line rises to the right, and how high in the view it crosses the middle, from the top, with nobody to go through. */
const TILT = 0.115
const HIGH = 0.6
/** World units the halves are moved against each other, along the line and away from it. */
const SLIP = 20
const GAP = 5
/** Seconds the halves stay apart, and take to close. The line and what drips off it stay a little longer. */
const APART = 0.52
const CLOSES = 0.24
const LINGERS = 1.15
/** Seconds after the line at which the picture gives way, so that the stroke that cut it is on it. */
const GIVES = 0.05
/** The widest picture that is worth cutting. */
const FINEST = 1600

export interface View {
  x: number
  y: number
  width: number
  height: number
}

/** Where the line runs across the view: from its left side to its right. `high` is where it crosses the middle, as a share from the top. */
export const riftLine = ({ x, y, width, height }: View, high: number = HIGH): readonly [number, number, number, number] => {
  const rise = Math.tan(TILT) * (width / 2 + 40)
  return [x - 40, y + height * high + rise, x + width + 40, y + height * high - rise]
}
/** How high the line has to cross the middle of the view to go through a point. */
export const riftThrough = ({ x, y, width, height }: View, at: { x: number; y: number }) => (at.y + (at.x - x - width / 2) * Math.tan(TILT) - y) / height

export const createRift = (scene: Scene, fx: Effects, motion: 'none' | 'reduced' | 'full') => {
  const g = scene.add.graphics().setDepth(19.4)
  const paper = scene.add.rectangle(0, 0, 10, 10, 0xe9e4da).setDepth(8.1).setAlpha(0)
  const halves: { image: GameObjects.Image; texture: Textures.CanvasTexture }[] = []
  let age = Infinity
  let light = 0
  let torn = false
  let high: number = HIGH

  /** Seconds since the line was drawn, while the picture still holds, and since the sword clicked home. */
  let marked = Infinity
  let gleams = Infinity
  /** Whether the line is new, and nothing has come off it yet. */
  let struck = false

  /** Copies what is on the screen, once above the line and once below it. */
  const tear = () => {
    const { canvas } = scene.game
    const scale = Math.min(1, FINEST / canvas.width)
    const [w, h] = [Math.max(2, Math.round(canvas.width * scale)), Math.max(2, Math.round(canvas.height * scale))]
    for (const below of [0, 1]) {
      const half = (halves[below] ??= (() => {
        const texture = scene.textures.createCanvas(`rift-${below}`, w, h)!
        return { texture, image: scene.add.image(0, 0, `rift-${below}`).setDepth(19 + below * 0.1).setVisible(false) }
      })())
      if (half.texture.width !== w || half.texture.height !== h) {
        half.texture.setSize(w, h)
        half.image.setTexture(`rift-${below}`)
      }
      const { context } = half.texture
      const [, left, , right] = riftLine({ x: 0, y: 0, width: w, height: h }, high)
      context.save()
      context.clearRect(0, 0, w, h)
      context.beginPath()
      context.moveTo(-40, left)
      context.lineTo(w + 40, right)
      context.lineTo(w + 40, below ? h : 0)
      context.lineTo(-40, below ? h : 0)
      context.clip()
      context.drawImage(canvas, 0, 0, w, h)
      context.restore()
      half.texture.refresh()
    }
    torn = true
  }

  /** Ink is thrown off along the whole of the line. */
  const throwInk = (fromX: number, fromY: number, ux: number, uy: number, long: number, density: number) => {
    const count = Math.round(8 + 22 * density)
    for (let i = 0; i < count; i++) {
      const k = (i + dice(i, 5)) / count
      const up = i % 2 ? 1 : -1
      fx.add({ key: 'px-drop', x: fromX + ux * long * k, y: fromY + uy * long * k, life: 0.7 + dice(i, 2) * 0.5, delay: 0.02 + k * 0.05, from: 0.3 + dice(i, 6) * 0.5, to: 0.06, vx: 90 + dice(i, 7) * 240, vy: up * (50 + dice(i, 8) * 190), gravity: 420, spin: 4 * up, rotate: i, fade: 0.55, depth: 19.3 })
    }
  }

  /** The line across a picture that still holds: a hair, that a light runs along once the sword is home. */
  const drawMark = (view: View) => {
    const [fromX, fromY, toX, toY] = riftLine(view, high)
    const long = Math.hypot(toX - fromX, toY - fromY)
    const [ux, uy] = [(toX - fromX) / long, (toY - fromY) / long]
    const drawn = motion === 'none' ? 1 : clamp(marked / 0.05)
    // Wide as it is struck, and then hardly there
    const wide = 0.7 + 13 * Math.exp(-marked * 13)
    const at = clamp(gleams / 0.15) * 1.3 - 0.15
    const joints = (more: number): Joint[] =>
      Array.from({ length: 48 }, (_, i) => {
        const k = (drawn * i) / 47
        const lit = gleams < Infinity && motion !== 'none' ? Math.max(0, 1 - Math.abs(k - at) / 0.13) ** 2 * 5 : 0
        return { x: fromX + ux * long * k, y: fromY + uy * long * k, w: (wide * (0.35 + 0.65 * Math.sin(Math.PI * k)) + lit + more) * (drawn < 1 ? Math.min(1, (47 - i) / 14) : 1), lit: 0 }
      })
    band(() => g, joints(1.5), ({ w }) => w, 0x08080b, 1)
    band(() => g, joints(0), ({ w }) => w, 0xffffff, 1)
  }

  return {
    /** Lays the line through whoever is being cut. Once the picture has come apart, it stays where it is. */
    aim: (view: View, at: { x: number; y: number } | null) => {
      if (age > LINGERS) high = at ? riftThrough(view, at) : HIGH
    },
    line: (view: View) => riftLine(view, high),
    /** The cut is made, but nothing shows for it yet except its line. */
    mark: () => {
      marked = 0
      struck = true
      gleams = Infinity
    },
    /** The sword is home: a light runs along the line. */
    gleam: () => {
      gleams = 0
    },
    /** The screen gives way along it now. */
    cut: () => {
      age = 0
      torn = false
    },
    /** `wash` is how far the place turns to blank paper behind the fighters, 0 to 1. `hushed` while everything waits for the cut to take effect. */
    update: (dt: number, view: View, wash: number, hushed: boolean, density: number) => {
      light += (wash - light) * (motion === 'none' ? 1 : 1 - Math.exp(-dt * (wash > light ? 9 : 5)))
      paper.setVisible(light > 0.01).setPosition(view.x + view.width / 2, view.y + view.height / 2).setSize(view.width + 60, view.height + 60).setAlpha(light * (motion === 'none' ? 0.5 : 0.93))
      g.clear()
      marked += dt
      gleams += dt
      // Gone without having taken effect
      if (!hushed && age > GIVES && marked > 0.1) marked = Infinity
      if (marked < Infinity) {
        drawMark(view)
        if (struck && motion !== 'none') {
          const [fromX, fromY, toX, toY] = riftLine(view, high)
          const long = Math.hypot(toX - fromX, toY - fromY)
          throwInk(fromX, fromY, (toX - fromX) / long, (toY - fromY) / long, long, density * 0.6)
        }
        struck = false
      }
      if (age > LINGERS) {
        for (const { image } of halves) image.setVisible(false)
        return
      }
      const before = age
      age += dt
      if (motion !== 'none' && before < GIVES && age >= GIVES) scene.game.events.once('postrender', tear)
      const [fromX, fromY, toX, toY] = riftLine(view, high)
      const long = Math.hypot(toX - fromX, toY - fromY)
      const [ux, uy] = [(toX - fromX) / long, (toY - fromY) / long]

      // Apart at once, and then slowly at first back together
      const back = clamp((age - APART) / CLOSES)
      const off = clamp((age - GIVES) / 0.05) * (1 - back * back * (3 - 2 * back))
      for (const [i, { image }] of halves.entries()) {
        const way = i ? -1 : 1
        const [slip, gap] = [SLIP * off * way, GAP * off * way]
        image.setVisible(torn && back < 1)
          .setPosition(view.x + view.width / 2 + ux * slip + uy * gap, view.y + view.height / 2 + uy * slip - ux * gap)
          .setDisplaySize(view.width * (1 + 0.05 * off), view.height * (1 + 0.05 * off))
      }

      // One thin line, there within a few frames, that thins out from its ends
      if (age < GIVES) return
      const drawn = motion === 'none' ? 1 : clamp((before - GIVES) / 0.06)
      if (before < GIVES && motion !== 'none') throwInk(fromX, fromY, ux, uy, long, density)
      if (drawn <= 0) return
      const thin = clamp((age - APART) / (LINGERS - APART))
      const along = (more: number, from = 0): Joint[] =>
        Array.from({ length: 30 }, (_, i) => {
          const k = lerp(from + thin * 0.42, drawn * (1 - thin * 0.42), i / 29)
          const jag = (dice(i, 3) - 0.5) * 0.7
          return { x: fromX + ux * long * k - uy * jag, y: fromY + uy * long * k + ux * jag, w: Math.max(0, (1 - thin) * (1.7 + 2.3 * Math.sin(Math.PI * clamp(k)) ** 2) * (0.75 + dice(i, 9) * 0.4) + more * (1 - thin)), lit: 0 }
        })
      band(() => g, along(2.8), ({ w }) => w, 0x08080b, 1)
      band(() => g, along(0), ({ w }) => w, 0xffffff, 1)

      if (motion === 'none') return
      // Splinters of the picture fall out as it closes
      const since = age - APART
      if (since > 0)
        for (let i = 0; i < Math.round(14 * density); i++) {
          const k = (i + 0.5) / (14 * density)
          const size = (5 + dice(i, 1) * 9) * clamp(1.2 - since / 0.55)
          const [x, y, a] = [fromX + ux * long * k + (dice(i, 3) - 0.5) * 120 * since, fromY + uy * long * k + (20 + dice(i, 5) * 60) * since + 300 * since ** 2, i + (dice(i, 6) - 0.5) * 12 * since]
          const corner = (turn: number, far: number) => [x + Math.cos(a + turn) * far, y + Math.sin(a + turn) * far] as const
          for (const [more, color] of [[2.2, 0x08080b], [0, 0xf3ede2]] as const) if (size > 0) g.fillStyle(color, 1).fillTriangle(...corner(0, size + more * 1.8), ...corner(2.3, size * 0.7 + more * 1.5), ...corner(3.7, size * 0.8 + more * 1.5))
        }
    },
    clear: () => {
      age = marked = gleams = Infinity
      light = 0
      high = HIGH
      g.clear()
      paper.setVisible(false)
      for (const { image } of halves) image.setVisible(false)
    },
  }
}
